import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRID } from './city.js';
import { createSignTexture } from './textures.js';

/* ------------------------------------------------------------------ */
/* Radars de vitesse Nova                                              */
/* ------------------------------------------------------------------ */

// Chaque site est au milieu d'un tronçon droit : une coordonnée est sur une
// route (GRID.ROADS), l'autre sur un centre de bloc (GRID.CENTERS).
// axis = direction de circulation contrôlée par le portique.
export const RADAR_SITES = [
  { x: -114, z: -76, axis: 'x' },
  { x: 114, z: 76, axis: 'x' },
  { x: 190, z: -152, axis: 'x' },
  { x: -76, z: -38, axis: 'z' },
  { x: 76, z: 114, axis: 'z' },
  { x: 228, z: -190, axis: 'z' },
];

const RADAR_LIMIT_KMH = 86;
const RADAR_COOLDOWN = 14;
const RADAR_HALF_LENGTH = 4.6;
const RADAR_HALF_WIDTH = 10.5;
const POST_HALF_SPAN = 10.4;
const BEAM_Y = 6.6;
const LED_BASE = new THREE.Color(0xffb347);
const LED_FLASH = new THREE.Color().setRGB(2.2, 1.9, 1.3);
const _tmpColor = new THREE.Color();

function boxGeo(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function makeSignMaterial() {
  // En Node (tests), document n'existe pas : on garde un panneau sombre simple.
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: 0x20160a, side: THREE.DoubleSide });
  }
  try {
    const tex = createSignTexture('RADAR NOVA', '#ffb347', '#0b0d12', 'VITESSE CONTRÔLÉE');
    tex.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
  } catch (e) {
    return new THREE.MeshBasicMaterial({ color: 0x20160a, side: THREE.DoubleSide });
  }
}

export class SpeedRadarSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.radars = [];
    this.lastHit = null;
    this._time = 0;

    // Matériaux partagés par tous les portiques (hors LED et flash, par radar).
    this.frameMat = new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.48, metalness: 0.72 });
    this.signMat = makeSignMaterial();

    // Géométrie commune : poteaux, socles, traverse, caissons, panneau, armoire.
    const dark = [];
    for (const sz of [-1, 1]) {
      dark.push(boxGeo(0.34, BEAM_Y, 0.34, 0, BEAM_Y / 2, sz * POST_HALF_SPAN));
      dark.push(boxGeo(0.78, 0.24, 0.78, 0, 0.12, sz * POST_HALF_SPAN));
      dark.push(boxGeo(0.5, 0.5, 0.5, 0, 0.42, sz * POST_HALF_SPAN));
    }
    dark.push(boxGeo(0.42, 0.42, POST_HALF_SPAN * 2 + 0.5, 0, BEAM_Y, 0));
    // supports du panneau
    for (const sz of [-1, 1]) dark.push(boxGeo(0.16, 1.15, 0.14, 0, BEAM_Y + 0.55, sz * 0.9));
    // caisson du panneau (derrière les deux faces texte)
    dark.push(boxGeo(0.13, 1.36, 4.0, 0, 7.72, 0));
    // caissons de capteurs sous la traverse (un par voie + un central)
    for (const lz of [-3.2, 0, 3.2]) {
      dark.push(boxGeo(0.58, 0.32, 0.4, 0, BEAM_Y - 0.4, lz));
      dark.push(boxGeo(0.3, 0.1, 0.16, 0, BEAM_Y - 0.62, lz));
    }
    // armoire électrique au pied d'un poteau
    dark.push(boxGeo(0.52, 1.35, 0.62, 0.42, 0.85, POST_HALF_SPAN + 0.55));
    this.frameGeo = mergeGeometries(dark, false);
    for (const g of dark) g.dispose();

    // Géométrie commune des LED : bandeaux de la traverse + objectifs des capteurs.
    const leds = [];
    for (const sx of [-1, 1]) {
      leds.push(boxGeo(0.06, 0.12, POST_HALF_SPAN * 2 - 1.0, sx * 0.225, BEAM_Y + 0.02, 0));
      for (const lz of [-3.2, 0, 3.2]) leds.push(boxGeo(0.05, 0.12, 0.24, sx * 0.3, BEAM_Y - 0.4, lz));
    }
    // bandeaux verticaux sur les faces intérieures des poteaux
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) leds.push(boxGeo(0.06, 4.4, 0.08, sx * 0.19, 3.5, sz * (POST_HALF_SPAN - 0.2)));
    }
    this.ledGeo = mergeGeometries(leds, false);
    for (const g of leds) g.dispose();

    // Panneaux texte lisibles des deux côtés (recto / verso).
    const signs = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.PlaneGeometry(3.72, 1.16);
      g.rotateY(sx * Math.PI / 2);
      g.translate(sx * 0.075, 7.72, 0);
      signs.push(g);
    }
    this.signGeo = mergeGeometries(signs, false);
    for (const g of signs) g.dispose();

    this.flashGeo = new THREE.SphereGeometry(0.46, 8, 6);

    for (const site of RADAR_SITES) {
      // Vérification défensive : le portique doit rester sur une route.
      const onRoad = GRID.ROADS.includes(site.x) || GRID.ROADS.includes(site.z);
      if (!onRoad) continue;
      const group = new THREE.Group();
      group.position.set(site.x, 0, site.z);
      // axe local +X = axe de circulation contrôlé
      group.rotation.y = site.axis === 'x' ? 0 : -Math.PI / 2;

      const frame = new THREE.Mesh(this.frameGeo, this.frameMat);
      frame.matrixAutoUpdate = false;
      frame.updateMatrix();
      const ledMat = new THREE.MeshBasicMaterial({ color: LED_BASE.clone(), toneMapped: false });
      const leds = new THREE.Mesh(this.ledGeo, ledMat);
      leds.matrixAutoUpdate = false;
      leds.updateMatrix();
      const sign = new THREE.Mesh(this.signGeo, this.signMat);
      sign.matrixAutoUpdate = false;
      sign.updateMatrix();
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, toneMapped: false,
      });
      const flash = new THREE.Mesh(this.flashGeo, flashMat);
      flash.position.set(0, BEAM_Y - 0.35, 0);
      flash.visible = false;
      group.add(frame, leds, sign, flash);
      group.updateMatrixWorld(true);
      scene.add(group);

      this.radars.push({
        x: site.x, z: site.z, axis: site.axis, group,
        ledMat, flashMat, flash, flashT: 0, cooldown: 0, triggers: 0,
      });
    }
  }

  /** Déclenche le flash visuel d'un portique. */
  _flash(radar) {
    radar.flashT = 0.45;
    radar.flash.visible = true;
    radar.ledMat.color.copy(LED_FLASH);
    radar.flashMat.opacity = 1;
    radar.flash.scale.setScalar(1);
  }

  /**
   * Met à jour les cooldowns et les flashs, puis teste la voiture du joueur.
   * @returns {null | { radar: object, speedKmh: number, x: number, z: number }}
   */
  update(dt, car, gameClock) {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    this._time = Number.isFinite(gameClock) ? gameClock : this._time + step;

    // flashs et LED (léger : 6 portiques)
    for (const r of this.radars) {
      if (r.flashT > 0) {
        r.flashT = Math.max(0, r.flashT - step);
        const k = r.flashT / 0.45; // 1 → 0
        const bright = k > 0.55 ? 1 : k / 0.55;
        r.ledMat.color.copy(LED_BASE).lerp(LED_FLASH, bright);
        r.flashMat.opacity = k;
        r.flash.scale.setScalar(1 + (1 - k) * 2.6);
        if (r.flashT <= 0) {
          r.flash.visible = false;
          r.flashMat.opacity = 0;
          r.ledMat.color.copy(LED_BASE);
        }
      }
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - step);
    }

    if (!car || car.wrecked || !car.pos) return null;
    const kmh = Math.abs(Number(car.speed) || 0) * 3.6;
    if (kmh <= RADAR_LIMIT_KMH) return null;

    for (const r of this.radars) {
      if (r.cooldown > 0) continue;
      const along = r.axis === 'x' ? car.pos.x - r.x : car.pos.z - r.z;
      const lateral = r.axis === 'x' ? car.pos.z - r.z : car.pos.x - r.x;
      if (Math.abs(along) >= RADAR_HALF_LENGTH || Math.abs(lateral) >= RADAR_HALF_WIDTH) continue;
      r.cooldown = RADAR_COOLDOWN;
      r.triggers++;
      this._flash(r);
      const hit = { radar: r, speedKmh: Math.round(kmh), x: r.x, z: r.z };
      this.lastHit = hit;
      return hit;
    }
    return null;
  }

  reset() {
    for (const r of this.radars) {
      r.cooldown = 0;
      r.flashT = 0;
      r.flash.visible = false;
      r.flashMat.opacity = 0;
      r.flash.scale.setScalar(1);
      r.ledMat.color.copy(LED_BASE);
    }
    this.lastHit = null;
  }
}
