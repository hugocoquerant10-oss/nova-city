import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Météo dynamique de NOVA CITY                                        */
/* Pluie, orage, éclairs, pluie sonore et séchage des routes.          */
/* ------------------------------------------------------------------ */

export const WEATHER_MODES = ['clear', 'cloudy', 'rain', 'storm'];

export const WEATHER_INFO = {
  clear: { label: 'Éclaircies', icon: '☀' },
  cloudy: { label: 'Nuageux', icon: '⛅' },
  rain: { label: 'Pluie', icon: '🌧' },
  storm: { label: 'Orage', icon: '⛈' },
};

// objectifs de chaque mode : cloud = couverture nuageuse ajoutée (0 = ciel de base)
const TARGETS = {
  clear: { cloud: 0.0, rain: 0.0, storm: 0.0 },
  cloudy: { cloud: 0.72, rain: 0.0, storm: 0.0 },
  rain: { cloud: 0.9, rain: 1.0, storm: 0.12 },
  storm: { cloud: 1.0, rain: 1.0, storm: 1.0 },
};

// petite chaîne logique : éclaircies → nuageux → pluie → orage → pluie → nuageux → …
const AUTO_CHAIN = ['clear', 'cloudy', 'rain', 'storm', 'rain', 'cloudy'];

const RAIN_COUNT = 1200;
const BOX_HALF = 25;       // demi-largeur du volume de pluie autour du focus
const BOX_HEIGHT = 30;     // hauteur du volume
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const approach = (cur, target, maxDelta) => {
  if (cur < target) return Math.min(target, cur + maxDelta);
  if (cur > target) return Math.max(target, cur - maxDelta);
  return cur;
};

export class WeatherSystem {
  constructor(scene, city, opts = {}) {
    this.scene = scene;
    this.city = city;
    this.opts = opts || {};
    this.audio = this.opts.audio || null;
    this.mode = 'clear';
    this.auto = true;
    this.rain = 0;
    this.wet = 0;
    this.cloud = TARGETS.clear.cloud;
    this.storm = 0;
    this.flash = 0;
    this.time = 0;
    this._autoTimer = 68 + Math.random() * 30;
    this._autoStep = 0;
    this._transition = 11;      // durée indicative d'une transition (s)
    this._lightningTimer = 5 + Math.random() * 5;
    this._secondFlash = 0;
    this._windAngle = 0.7;
    this._lastNow = 0;
    this._tmpColor = new THREE.Color();
    this._dayColor = new THREE.Color(0xcfe3f7);
    this._nightColor = new THREE.Color(0x7fa8ff);
    this._pulse = 0;

    // --- traînées de pluie (LineSegments, sans canvas 2D) ---
    this._drops = new Float32Array(RAIN_COUNT * 5); // x, y, z, vitesse, longueur
    this._positions = new Float32Array(RAIN_COUNT * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._positions, 3));
    geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    this._material = new THREE.LineBasicMaterial({
      color: 0xcfe3f7, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    });
    this.lines = new THREE.LineSegments(geo, this._material);
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    this.lines.renderOrder = 8;
    this.lines.matrixAutoUpdate = false;
    scene.add(this.lines);
    this._seedDrops();

    // état initial transmis à la ville
    this._pushCity();
  }

  _seedDrops() {
    const d = this._drops;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const o = i * 5;
      d[o] = (Math.random() * 2 - 1) * BOX_HALF;
      d[o + 1] = Math.random() * BOX_HEIGHT;
      d[o + 2] = (Math.random() * 2 - 1) * BOX_HALF;
      d[o + 3] = 23 + Math.random() * 13;
      d[o + 4] = 0.7 + Math.random() * 1.1;
    }
  }

  _info(name) {
    return WEATHER_INFO[name] || WEATHER_INFO.clear;
  }

  /** Passe dans un mode. Par défaut, désactive l'automatisme et lance une transition douce. */
  setMode(name, opts = {}) {
    const next = WEATHER_INFO[name] ? name : 'clear';
    const prev = this.mode;
    this.mode = next;
    const keepAuto = !!opts.auto;
    this.auto = keepAuto;
    const instant = !!opts.instant;
    const t = TARGETS[next];
    if (instant) {
      this.cloud = t.cloud; this.rain = t.rain; this.storm = t.storm;
      this.wet = Math.max(this.wet, t.rain);
      this.flash = 0;
    }
    this._transition = next === 'clear' ? 13 : 9.5;
    this._autoStep = Math.max(0, AUTO_CHAIN.indexOf(next));
    this._autoTimer = 72 + Math.random() * 55;
    if (this.storm > 0.2 || t.storm > 0.2) this._lightningTimer = 3.5 + Math.random() * 5;
    this._pushCity();
    if (!opts.silent && (prev !== next || opts.forceNotify)) {
      if (typeof this.opts.onChange === 'function') this.opts.onChange(next, this._info(next), this.auto);
    }
    return this._info(next);
  }

  /** Réactive ou coupe le cycle automatique. */
  setAuto(on = true) {
    const next = !!on;
    if (this.auto === next) return;
    this.auto = next;
    if (next) this._autoTimer = 70 + Math.random() * 45;
    if (typeof this.opts.onChange === 'function') this.opts.onChange(this.mode, this._info(this.mode), this.auto);
  }

  /** Mode manuel suivant / précédent. Retourne le nom du mode. */
  cycle(dir = 1) {
    const i = Math.max(0, WEATHER_MODES.indexOf(this.mode));
    const n = WEATHER_MODES.length;
    const next = WEATHER_MODES[(((i + (dir >= 0 ? 1 : -1)) % n) + n) % n];
    this.setMode(next);
    return next;
  }

  _pushCity() {
    if (this.city && typeof this.city.setWeather === 'function') {
      this.city.setWeather({ cloud: this.cloud, rain: this.rain, wet: this.wet, storm: this.storm, flash: this.flash });
    }
  }

  _strike(focus, active) {
    this.flash = 1;
    this._secondFlash = 0.11 + Math.random() * 0.12;
    if (active && this.audio && typeof this.audio.thunder === 'function') {
      this.audio.thunder(0.35 + Math.random() * 1.35);
    }
    if (typeof this.opts.onLightning === 'function') {
      const fx = (focus ? focus.x : 0) + (Math.random() * 2 - 1) * 26;
      const fz = (focus ? focus.z : 0) + (Math.random() * 2 - 1) * 26;
      this.opts.onLightning({ x: fx, z: fz, power: 0.75 + Math.random() * 0.35 });
    }
  }

  update(dt, focus, active = true) {
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.25); // sécurité après un onglet caché ; le temps réel long est géré ci-dessous
    const f = focus || { x: 0, y: 0, z: 0 };
    this.time += dt;
    this._windAngle += dt * 0.035;

    // ---- automatisme ----
    if (this.auto) {
      this._autoTimer -= dt;
      if (this._autoTimer <= 0) {
        const curIdx = AUTO_CHAIN.indexOf(this.mode);
        // avance dans la chaîne logique (orage → pluie → nuageux → éclaircies)
        let nextIdx;
        if (curIdx < 0) nextIdx = 0;
        else if (this.mode === 'rain') nextIdx = (this._autoStep === 2 ? 3 : 5); // pluie → orage, puis pluie après orage → nuageux
        else nextIdx = (curIdx + 1) % AUTO_CHAIN.length;
        this.mode = AUTO_CHAIN[nextIdx];
        this._autoStep = nextIdx;
        this._transition = 15; // transitions un peu plus lentes en auto
        this._autoTimer = 70 + Math.random() * 60;
        if (this.storm > 0.2 || TARGETS[this.mode].storm > 0.2) this._lightningTimer = 3 + Math.random() * 5;
        if (typeof this.opts.onChange === 'function') this.opts.onChange(this.mode, this._info(this.mode), true);
      }
    }

    const t = TARGETS[this.mode];
    const tr = Math.max(1, this._transition);
    this.cloud = approach(this.cloud, t.cloud, dt / tr);
    // la pluie monte vite et retombe plus lentement ; l'orage suit la pluie
    this.rain = approach(this.rain, t.rain, dt / (t.rain > this.rain ? 8.5 : 14));
    this.storm = approach(this.storm, t.storm * clamp01(this.rain * 1.15), dt / (t.storm > this.storm ? 9 : 13));
    // routes mouillées : elles se mouillent en quelques secondes et sèchent en ~28 s
    if (this.rain > 0.04) {
      this.wet = approach(this.wet, Math.min(1, this.rain * 1.08), dt / 7);
    } else {
      this.wet = approach(this.wet, 0, dt / 28);
    }

    // ---- éclairs ----
    if (this._secondFlash > 0) {
      this._secondFlash -= dt;
      if (this._secondFlash <= 0) { this._secondFlash = 0; this.flash = Math.max(this.flash, 0.62); }
    }
    if (this.storm > 0.28) {
      this._lightningTimer -= dt * (0.55 + this.storm * 0.75);
      if (this._lightningTimer <= 0) {
        this._lightningTimer = 4.5 + Math.random() * 6.5 - this.storm * 1.5;
        this._strike(f, active);
      }
    } else {
      this._lightningTimer = Math.max(this._lightningTimer, 3.5);
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * (2.8 + this.flash * 1.4));
    this._pulse += dt;

    // ---- pluie 3D ----
    const raining = this.rain > 0.02;
    if (raining) {
      const windX = (1.2 + this.rain * 2.2 + this.storm * 4.8) * Math.cos(this._windAngle);
      const windZ = (1.2 + this.rain * 2.2 + this.storm * 4.8) * Math.sin(this._windAngle);
      const floorY = f.y - 1.8;
      const topY = floorY + BOX_HEIGHT;
      const d = this._drops, pos = this._positions;
      const fall = 0.82 + this.rain * 0.35;
      const fx = f.x, fz = f.z;
      const tailX = windX * 0.052, tailZ = windZ * 0.052;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const o = i * 5, p = i * 6;
        let x = d[o], y = d[o + 1], z = d[o + 2];
        // les gouttes sont stockées relativement au focus : elles suivent le joueur sans à-coups
        y -= d[o + 3] * fall * dt;
        x += windX * dt;
        z += windZ * dt;
        if (y < 0 || x < -BOX_HALF || x > BOX_HALF || z < -BOX_HALF || z > BOX_HALF) {
          x = (Math.random() * 2 - 1) * BOX_HALF;
          z = (Math.random() * 2 - 1) * BOX_HALF;
          y = BOX_HEIGHT * (0.72 + Math.random() * 0.3);
        }
        d[o] = x; d[o + 1] = y; d[o + 2] = z;
        const wx = fx + x, wy = floorY + y, wz = fz + z;
        const len = d[o + 4] * (0.8 + this.rain * 0.55 + this.storm * 0.3);
        pos[p] = wx; pos[p + 1] = wy; pos[p + 2] = wz;
        pos[p + 3] = wx - tailX * len; pos[p + 4] = wy + len; pos[p + 5] = wz - tailZ * len;
      }
      const attr = this.lines.geometry.attributes.position;
      attr.needsUpdate = true;
      // couleur : pluie claire le jour, bleutée la nuit, blanchie par l'éclair
      const nightK = clamp01(this.city && Number.isFinite(this.city.night) ? this.city.night : 0);
      this._tmpColor.copy(this._dayColor).lerp(this._nightColor, nightK);
      if (this.flash > 0.02) this._tmpColor.lerp(WHITE, this.flash * 0.8);
      this._material.color.copy(this._tmpColor);
      this._material.opacity = Math.min(0.62, this.rain * 0.5 + (this.storm > 0.4 ? 0.06 : 0));
      this.lines.visible = true;
    } else if (this.lines.visible) {
      this.lines.visible = false;
    }

    // ---- ville + audio ----
    this._pushCity();
    if (this.audio && typeof this.audio.setWeather === 'function') {
      this.audio.setWeather(this.rain, this.storm);
    }
  }

  dispose() {
    this.scene.remove(this.lines);
    this.lines.geometry.dispose();
    this._material.dispose();
  }
}

const WHITE = new THREE.Color(0xffffff);
