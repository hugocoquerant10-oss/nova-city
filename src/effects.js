import * as THREE from 'three';
import { createGlowTexture, createSmokeTexture, createFlashTexture, createRingTexture, createMarkerIconTexture } from './textures.js';

const _v = new THREE.Vector3();

export class FXManager {
  constructor(scene) {
    this.scene = scene;
    this.glowTex = createGlowTexture();
    this.smokeTex = createSmokeTexture();
    this.flashTex = createFlashTexture();
    this.ringTex = createRingTexture();
    this.pools = { glow: [], smoke: [], spark: [], flash: [] };
    this.active = [];
    this.tracers = [];
    this.rings = [];
    this.maxParticles = 260;
    this.explosionLights = [];
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xff9a3a, 0, 60, 1.6);
      this.scene.add(l);
      this.explosionLights.push({ light: l, life: 0, max: 0.5, peak: 0 });
    }
  }

  _acquire(kind) {
    const pool = this.pools[kind];
    let s = pool.pop();
    if (!s) {
      if (this.active.length >= this.maxParticles) {
        // recycle oldest
        const oldest = this.active.shift();
        oldest.sprite.visible = false;
        this.pools[oldest.kind].push(oldest.sprite);
        s = this.pools[kind].pop();
        if (s) s.material = oldest.kind === kind ? s.material : s.material;
      }
      if (!s) {
        const mat = new THREE.SpriteMaterial({
          map: kind === 'smoke' ? this.smokeTex : kind === 'flash' ? this.flashTex : this.glowTex,
          transparent: true, depthWrite: false,
          blending: kind === 'smoke' ? THREE.NormalBlending : THREE.AdditiveBlending,
          toneMapped: false,
        });
        s = new THREE.Sprite(mat);
        s.frustumCulled = true;
        this.scene.add(s);
      }
    }
    return s;
  }

  _spawn(kind, x, y, z, vx, vy, vz, opts) {
    const s = this._acquire(kind);
    s.visible = true;
    s.position.set(x, y, z);
    const mat = s.material;
    mat.map = kind === 'smoke' ? this.smokeTex : kind === 'flash' ? this.flashTex : this.glowTex;
    mat.color.set(opts.color ?? 0xffffff);
    mat.opacity = opts.opacity ?? 1;
    mat.rotation = opts.rotation ?? Math.random() * Math.PI * 2;
    mat.blending = kind === 'smoke' ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.depthWrite = false;
    mat.needsUpdate = true;
    const size0 = opts.size ?? 1, size1 = opts.endSize ?? size0 * 1.6;
    s.scale.set(size0, size0, 1);
    const p = {
      kind, sprite: s, vx, vy, vz, life: opts.life ?? 0.6, maxLife: opts.life ?? 0.6,
      size0, size1, opacity: opts.opacity ?? 1, gravity: opts.gravity ?? 0, drag: opts.drag ?? 0,
      rotVel: opts.rotVel ?? 0, fadeIn: opts.fadeIn ?? 0, fadePow: opts.fadePow ?? 1,
    };
    this.active.push(p);
    return p;
  }

  glow(x, y, z, opts = {}) {
    return this._spawn('glow', x, y, z, opts.vx ?? 0, opts.vy ?? 0, opts.vz ?? 0, { ...opts, color: opts.color ?? 0xffc36b, blending: 'add' });
  }

  spark(x, y, z, opts = {}) {
    return this._spawn('spark', x, y, z, opts.vx ?? 0, opts.vy ?? 0, opts.vz ?? 0, {
      size: 0.12, endSize: 0.04, life: 0.35, opacity: 1, gravity: -9, drag: 1.2, color: 0xffb347, ...opts,
    });
  }

  smoke(x, y, z, opts = {}) {
    return this._spawn('smoke', x, y, z, opts.vx ?? 0, opts.vy ?? 0.8, opts.vz ?? 0, {
      size: 1.0, endSize: 2.8, life: 1.6, opacity: 0.5, gravity: 0.2, drag: 0.6, color: 0x9aa0a6, rotVel: (Math.random() - 0.5) * 1.5, ...opts,
      blending: 'normal',
      kind: 'smoke',
    });
  }

  flash(x, y, z, scale = 1, color = 0xffe0a0) {
    return this._spawn('flash', x, y, z, 0, 0, 0, { size: 3.2 * scale, endSize: 1.4 * scale, life: 0.07, opacity: 1, color, fadePow: 1.5 });
  }

  muzzle(x, y, z, dx, dz) {
    this.flash(x + dx * 0.3, y, z + dz * 0.3, 0.75, 0xffe2a8);
    for (let i = 0; i < 2; i++) {
      this.smoke(x + dx * 0.5, y + 0.05, z + dz * 0.5, {
        vx: dx * 1.8 + (Math.random() - 0.5), vy: 0.6 + Math.random() * 0.6, vz: dz * 1.8 + (Math.random() - 0.5),
        size: 0.3, endSize: 1.1, life: 0.55, opacity: 0.22, color: 0xb8b8b8, gravity: 0.075,
      });
    }
  }

  tracer(from, to, color = 0xffe3a0) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    this.scene.add(line);
    this.tracers.push({ line, mat, life: 0.075, max: 0.075 });
  }

  impact(x, y, z, nx = 0, nz = 1, kind = 'hard') {
    const n = kind === 'hard' ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 4;
      this.spark(x + nx * 0.08, y, z + nz * 0.08, {
        vx: nx * (1.5 + Math.random() * 3) + Math.cos(a) * s * 0.6, vy: 0.8 + Math.random() * 3.2, vz: nz * (1.5 + Math.random() * 3) + Math.sin(a) * s * 0.6,
        size: 0.16 + Math.random() * 0.1, endSize: 0.03, life: 0.28 + Math.random() * 0.25,
      });
    }
    this.glow(x + nx * 0.1, y, z + nz * 0.1, { size: 0.6, endSize: 0.1, life: 0.09, color: 0xffe0a0, opacity: 0.95 });
    this.smoke(x + nx * 0.1, y, z + nz * 0.1, { size: 0.5, endSize: 1.6, life: 0.8, opacity: 0.28, color: 0x8d9196, vy: 0.35 });
  }

  hitPed(x, y, z) {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spark(x, y, z, { vx: Math.cos(a) * 2.2, vy: 1.4 + Math.random() * 1.8, vz: Math.sin(a) * 2.2, color: 0xff5a4a, size: 0.12, life: 0.3 });
    }
    this.smoke(x, y, z, { size: 0.45, endSize: 1.4, life: 0.6, opacity: 0.35, color: 0x7a3a34, vy: 0.45 });
  }

  pickupBurst(x, y, z, color = 0xffd23f) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.glow(x, y + 0.5, z, {
        vx: Math.cos(a) * 2.4, vy: 1.5 + Math.random() * 1.5, vz: Math.sin(a) * 2.4, size: 0.55, endSize: 0.05, life: 0.55, opacity: 0.95, color, drag: 1.5, gravity: -2,
      });
    }
  }

  explosion(x, y, z, scale = 1) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = (2 + Math.random() * 7) * scale;
      this.glow(x, y + 0.6, z, {
        vx: Math.cos(a) * s, vy: (1.5 + Math.random() * 6) * scale, vz: Math.sin(a) * s,
        size: (1.4 + Math.random() * 2.2) * scale, endSize: 0.2, life: 0.35 + Math.random() * 0.45, opacity: 1,
        color: Math.random() > 0.45 ? 0xff8a2a : 0xffd56b, gravity: -1.5, drag: 2.2, fadePow: 1.4,
      });
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, s = (1 + Math.random() * 5) * scale;
      this.smoke(x + Math.cos(a) * 0.6, y + 0.7 + Math.random(), z + Math.sin(a) * 0.6, {
        vx: Math.cos(a) * s, vy: (2 + Math.random() * 4.5) * scale, vz: Math.sin(a) * s,
        size: (1.6 + Math.random() * 1.8) * scale, endSize: (5 + Math.random() * 3) * scale, life: 1.8 + Math.random() * 1.6,
        opacity: 0.75, color: Math.random() > 0.4 ? 0x2c2c30 : 0x5a5550, gravity: 0.55, drag: 1.4, rotVel: (Math.random() - 0.5) * 1.2,
      });
    }
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, s = (5 + Math.random() * 9) * scale;
      this.spark(x, y + 0.5, z, { vx: Math.cos(a) * s, vy: 2 + Math.random() * 8, vz: Math.sin(a) * s, size: 0.25, life: 0.6 + Math.random() * 0.5, gravity: -12 });
    }
    this.flash(x, y + 1.5, z, 4.2 * scale, 0xffc07a);
    // shockwave ring
    const mat = new THREE.MeshBasicMaterial({ map: this.ringTex, color: 0xffd9a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(8 * scale, 8 * scale), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.25, z);
    this.scene.add(ring);
    this.rings.push({ mesh: ring, mat, life: 0.5, max: 0.5, grow: 4.5 });
    const L = this.explosionLights.find((l) => l.life <= 0) || this.explosionLights[0];
    L.light.position.set(x, y + 2.0, z);
    L.life = 0.55; L.max = 0.55; L.peak = 260 * scale;
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        this.pools[p.kind].push(p.sprite);
        this.active.splice(i, 1);
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.vy += p.gravity * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const size = p.size0 + (p.size1 - p.size0) * Math.pow(t, 0.75);
      p.sprite.scale.set(size, size, 1);
      const mat = p.sprite.material;
      let op = p.opacity * Math.pow(1 - t, p.fadePow);
      if (p.fadeIn > 0 && t < p.fadeIn) op *= t / p.fadeIn;
      mat.opacity = op;
      mat.rotation += p.rotVel * dt;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      tr.mat.opacity = Math.max(0, tr.life / tr.max) * 0.9;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.mat.dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.max;
      const s = 1 + r.grow * t;
      r.mesh.scale.set(s, s, 1);
      r.mat.opacity = Math.max(0, 0.85 * (1 - t));
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.rings.splice(i, 1);
      }
    }
    for (const L of this.explosionLights) {
      if (L.life > 0) {
        L.life -= dt;
        L.light.intensity = L.peak * Math.max(0, L.life / L.max);
      } else {
        L.light.intensity = 0;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* World markers                                                       */
/* ------------------------------------------------------------------ */

export class MarkerSystem {
  constructor(scene) {
    this.scene = scene;
    this.markers = [];
    this.iconCache = new Map();
    this.beamGeo = new THREE.CylinderGeometry(0.22, 0.34, 22, 10, 1, true);
    this.beamGeo.translate(0, 11, 0);
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.ringGeo.rotateX(-Math.PI / 2);
  }

  _icon(icon, color) {
    const key = `${icon}|${color}`;
    if (!this.iconCache.has(key)) this.iconCache.set(key, createMarkerIconTexture(icon, color));
    return this.iconCache.get(key);
  }

  add(opts) {
    const color = opts.color || '#ffd23f';
    const radius = opts.radius ?? 2.6;
    const group = new THREE.Group();
    const colorObj = new THREE.Color(color);
    group.position.set(opts.x, opts.y ?? 0.2, opts.z);

    const ringMat = new THREE.MeshBasicMaterial({
      map: createRingTexture(), color: colorObj, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.scale.set(radius * 2.5, radius * 2.5, 1);
    ring.position.y = 0.07;
    ring.renderOrder = 3;
    group.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: colorObj, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const beam = new THREE.Mesh(this.beamGeo, beamMat);
    beam.scale.set(radius * 0.5, 1, radius * 0.5);
    group.add(beam);

    const innerMat = beamMat.clone();
    innerMat.opacity = 0.28;
    const inner = new THREE.Mesh(this.beamGeo, innerMat);
    inner.scale.set(radius * 0.14, 0.95, radius * 0.14);
    group.add(inner);

    const spriteMat = new THREE.SpriteMaterial({
      map: this._icon(opts.icon || 'M', color), transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const baseY = opts.floatHeight ?? 5.2;
    sprite.position.y = baseY;
    sprite.scale.set(2.0, 2.0, 1);
    sprite.renderOrder = 20;
    group.add(sprite);

    if (opts.ring === false) ring.visible = false;
    if (opts.beam === false) { beam.visible = false; inner.visible = false; }
    this.scene.add(group);
    const marker = {
      group, ring, ringMat, beam, beamMat, inner, innerMat, sprite, spriteMat, radius, baseY,
      follow: opts.follow || null, icon: opts.icon || 'M', color, id: opts.id || null, label: opts.label || '',
      yOffset: opts.yOffset ?? 0.12, pulse: Math.random() * 6, minimap: opts.minimap !== false,
    };
    this.markers.push(marker);
    return marker;
  }

  clear() {
    for (const m of this.markers) {
      this.scene.remove(m.group);
      m.ringMat.dispose(); m.beamMat.dispose(); m.innerMat.dispose(); m.spriteMat.dispose();
    }
    this.markers = [];
  }

  update(dt) {
    for (const m of this.markers) {
      m.pulse += dt;
      if (m.follow) {
        const f = m.follow;
        m.group.position.set(f.pos.x, f.pos.y + m.yOffset, f.pos.z);
      } else if (m.x !== undefined) {
        m.group.position.x = m.x; m.group.position.z = m.z;
      }
      m.sprite.position.y = m.baseY + Math.sin(m.pulse * 2.4) * 0.18;
      const sc = 2.0 + Math.sin(m.pulse * 3.1) * 0.08;
      m.sprite.scale.set(sc, sc, 1);
      if (m.ring.visible) m.ring.rotation.y += dt * 0.5;
      m.beamMat.opacity = 0.11 + Math.sin(m.pulse * 2) * 0.03;
    }
  }
}
