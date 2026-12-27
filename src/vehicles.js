import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRID } from './city.js';
import { createGlowTexture, makeRng } from './textures.js';

export const CAR_COLORS = [
  0xb63a32, 0x2f6fb5, 0xe4b12f, 0xe8e9ea, 0x2c333d, 0x2f8a5c, 0xd8742b, 0x7252a3,
  0x8d949b, 0x1d2229, 0xa83b55, 0x1d8c8c, 0xd7d3c8, 0x51617a, 0x9e2f2f, 0x3b7ea1,
];

export const CAR_TYPES = {
  sedan: {
    label: 'Berline', maxSpeed: 38, accel: 10.8, brake: 25, grip: 8.0, mass: 1.0, steerLock: 0.6,
    L: 4.5, W: 1.92, wheelbase: 2.72, wheelR: 0.35, bodyH: 0.55, cabH: 0.5, cabLen: 2.2,
    topLen: 1.34, topRatio: 0.73, cabZ: -0.14, roofShift: -0.12, hoodLen: 0.29, trunkLen: 0.2, H: 1.38,
  },
  hatch: {
    label: 'Citadine', maxSpeed: 37, accel: 11.6, brake: 26, grip: 8.3, mass: 0.85, steerLock: 0.66,
    L: 3.92, W: 1.78, wheelbase: 2.46, wheelR: 0.32, bodyH: 0.58, cabH: 0.56, cabLen: 2.15,
    topLen: 1.62, topRatio: 0.78, cabZ: -0.2, roofShift: -0.1, hoodLen: 0.23, trunkLen: 0.04, H: 1.5, hatch: true,
  },
  sports: {
    label: 'Sprint GT', maxSpeed: 50, accel: 17.0, brake: 29, grip: 8.8, mass: 0.94, steerLock: 0.56,
    L: 4.52, W: 1.98, wheelbase: 2.66, wheelR: 0.34, bodyH: 0.47, cabH: 0.42, cabLen: 1.9,
    topLen: 0.95, topRatio: 0.7, cabZ: -0.24, roofShift: -0.16, hoodLen: 0.34, trunkLen: 0.19, H: 1.22, spoiler: true,
  },
  muscle: {
    label: 'Muscle V8', maxSpeed: 50, accel: 17.8, brake: 27, grip: 7.9, mass: 1.18, steerLock: 0.54,
    L: 4.86, W: 1.98, wheelbase: 2.92, wheelR: 0.37, bodyH: 0.53, cabH: 0.44, cabLen: 1.86,
    topLen: 1.06, topRatio: 0.72, cabZ: -0.44, roofShift: -0.16, hoodLen: 0.35, trunkLen: 0.21, H: 1.3, muscle: true,
  },
  super: {
    label: 'Hypercar X', maxSpeed: 58, accel: 21.0, brake: 33, grip: 9.7, mass: 0.88, steerLock: 0.52,
    L: 4.72, W: 2.06, wheelbase: 2.72, wheelR: 0.36, bodyH: 0.4, cabH: 0.38, cabLen: 1.72,
    topLen: 0.78, topRatio: 0.66, cabZ: -0.14, roofShift: -0.22, hoodLen: 0.36, trunkLen: 0.2, H: 1.06, wedge: true,
  },
  taxi: {
    label: 'Taxi Nova', maxSpeed: 38, accel: 10.4, brake: 25, grip: 7.9, mass: 1.0, steerLock: 0.6,
    L: 4.55, W: 1.93, wheelbase: 2.74, wheelR: 0.36, bodyH: 0.56, cabH: 0.52, cabLen: 2.2,
    topLen: 1.36, topRatio: 0.74, cabZ: -0.14, roofShift: -0.12, hoodLen: 0.28, trunkLen: 0.2, H: 1.42, taxi: true,
  },
  suv: {
    label: 'SUV Urbain', maxSpeed: 36, accel: 9.6, brake: 24, grip: 7.6, mass: 1.35, steerLock: 0.58,
    L: 4.8, W: 2.04, wheelbase: 2.86, wheelR: 0.42, bodyH: 0.72, cabH: 0.62, cabLen: 2.75,
    topLen: 2.28, topRatio: 0.8, cabZ: -0.34, roofShift: -0.08, hoodLen: 0.25, trunkLen: 0.04, H: 1.86,
  },
  offroad: {
    label: '4x4 Baroudeur', maxSpeed: 35, accel: 10.6, brake: 25, grip: 7.1, mass: 1.55, steerLock: 0.6,
    L: 4.66, W: 2.1, wheelbase: 2.86, wheelR: 0.48, bodyH: 0.82, cabH: 0.64, cabLen: 2.3,
    topLen: 1.86, topRatio: 0.86, cabZ: -0.3, roofShift: -0.06, hoodLen: 0.25, trunkLen: 0.04, H: 2.08, offroad: true, spare: true,
  },
  van: {
    label: 'Fourgon', maxSpeed: 33, accel: 8.1, brake: 23, grip: 7.2, mass: 1.5, steerLock: 0.62,
    L: 5.2, W: 2.08, wheelbase: 3.1, wheelR: 0.4, bodyH: 0.92, cabH: 0.74, cabLen: 3.55,
    topLen: 3.32, topRatio: 0.92, cabZ: -0.5, roofShift: -0.04, hoodLen: 0.15, trunkLen: 0.015, H: 2.3, cargo: true,
  },
  pickup: {
    label: 'Pick-up', maxSpeed: 36, accel: 9.4, brake: 24, grip: 7.4, mass: 1.3, steerLock: 0.62,
    L: 5.0, W: 2.0, wheelbase: 3.0, wheelR: 0.42, bodyH: 0.68, cabH: 0.6, cabLen: 1.95,
    topLen: 1.56, topRatio: 0.8, cabZ: 0.28, roofShift: -0.08, hoodLen: 0.28, trunkLen: 0.3, H: 1.8, bed: true,
  },
  limo: {
    label: 'Limousine', maxSpeed: 38, accel: 10.2, brake: 24, grip: 7.3, mass: 1.7, steerLock: 0.57,
    L: 6.35, W: 2.02, wheelbase: 3.95, wheelR: 0.38, bodyH: 0.62, cabH: 0.58, cabLen: 4.05,
    topLen: 3.25, topRatio: 0.8, cabZ: -0.42, roofShift: -0.1, hoodLen: 0.19, trunkLen: 0.16, H: 1.58, limo: true,
  },
  police: {
    label: 'Police NCPD', maxSpeed: 47, accel: 14.4, brake: 28, grip: 8.5, mass: 1.15, steerLock: 0.58,
    L: 4.68, W: 1.98, wheelbase: 2.8, wheelR: 0.37, bodyH: 0.56, cabH: 0.5, cabLen: 2.22,
    topLen: 1.36, topRatio: 0.73, cabZ: -0.12, roofShift: -0.1, hoodLen: 0.28, trunkLen: 0.2, H: 1.45, police: true,
  },
  fiamma: {
    label: 'Fiamma Rossa', maxSpeed: 57, accel: 20.4, brake: 32, grip: 9.5, mass: 0.9, steerLock: 0.53,
    L: 4.62, W: 2.0, wheelbase: 2.65, wheelR: 0.35, bodyH: 0.44, cabH: 0.4, cabLen: 1.95,
    topLen: 1.0, topRatio: 0.68, cabZ: -0.2, roofShift: -0.2, hoodLen: 0.36, trunkLen: 0.16, H: 1.21,
    italia: true, paint: 0xc21f24,
  },
  toro: {
    label: 'Toro V12', maxSpeed: 59, accel: 21.5, brake: 33, grip: 9.8, mass: 0.9, steerLock: 0.52,
    L: 4.78, W: 2.06, wheelbase: 2.7, wheelR: 0.36, bodyH: 0.38, cabH: 0.36, cabLen: 1.78,
    topLen: 0.62, topRatio: 0.62, cabZ: -0.16, roofShift: -0.24, hoodLen: 0.35, trunkLen: 0.17, H: 1.08,
    wedge: true, toro: true, paint: 0xf0c419,
  },
  classeg: {
    label: 'Classe G', maxSpeed: 42, accel: 12.0, brake: 27, grip: 7.4, mass: 1.6, steerLock: 0.6,
    L: 4.66, W: 1.94, wheelbase: 2.89, wheelR: 0.43, bodyH: 0.9, cabH: 0.8, cabLen: 2.72,
    topLen: 2.66, topRatio: 0.94, cabZ: -0.42, roofShift: 0.0, hoodLen: 0.18, trunkLen: 0.03, H: 2.12,
    boxy: true, spare: true, paint: 0x3d4a57,
  },
  etoile: {
    label: 'Étoile CLS', maxSpeed: 48, accel: 15.2, brake: 29, grip: 8.6, mass: 1.2, steerLock: 0.57,
    L: 4.98, W: 1.92, wheelbase: 2.94, wheelR: 0.37, bodyH: 0.56, cabH: 0.48, cabLen: 2.45,
    topLen: 1.35, topRatio: 0.66, cabZ: -0.16, roofShift: -0.3, hoodLen: 0.32, trunkLen: 0.15, H: 1.42,
    lux: true, paint: 0xaeb6bd,
  },
  coupeM: {
    label: 'Coupé M', maxSpeed: 52, accel: 17.6, brake: 30, grip: 9.0, mass: 1.1, steerLock: 0.55,
    L: 4.8, W: 1.9, wheelbase: 2.85, wheelR: 0.36, bodyH: 0.52, cabH: 0.46, cabLen: 2.05,
    topLen: 1.18, topRatio: 0.7, cabZ: -0.24, roofShift: -0.24, hoodLen: 0.34, trunkLen: 0.17, H: 1.36,
    coupe: true, spoiler: true, paint: 0x2f6fb5,
  },
  roadster: {
    label: 'Roadster 911', maxSpeed: 54, accel: 18.6, brake: 31, grip: 9.4, mass: 0.98, steerLock: 0.55,
    L: 4.52, W: 1.9, wheelbase: 2.48, wheelR: 0.36, bodyH: 0.46, cabH: 0.44, cabLen: 2.15,
    topLen: 1.12, topRatio: 0.7, cabZ: -0.1, roofShift: -0.14, hoodLen: 0.16, trunkLen: 0.28, H: 1.28,
    roundsport: true, paint: 0xd8d9da,
  },
  grantour: {
    label: 'Gran Turismo', maxSpeed: 53, accel: 18.2, brake: 30, grip: 9.1, mass: 1.05, steerLock: 0.54,
    L: 4.74, W: 1.96, wheelbase: 2.8, wheelR: 0.36, bodyH: 0.47, cabH: 0.43, cabLen: 2.05,
    topLen: 1.02, topRatio: 0.68, cabZ: -0.32, roofShift: -0.2, hoodLen: 0.36, trunkLen: 0.14, H: 1.3,
    gt: true, paint: 0x2f8a5c,
  },
  cinq: {
    label: 'Cinquecento', maxSpeed: 28, accel: 8.2, brake: 22, grip: 8.0, mass: 0.72, steerLock: 0.68,
    L: 3.55, W: 1.63, wheelbase: 2.3, wheelR: 0.28, bodyH: 0.62, cabH: 0.66, cabLen: 2.05,
    topLen: 1.55, topRatio: 0.8, cabZ: -0.06, roofShift: -0.12, hoodLen: 0.18, trunkLen: 0.03, H: 1.49,
    hatch: true, retro: true, paint: 0x8ec9d6,
  },
  mini: {
    label: 'Mini Urbaine', maxSpeed: 34, accel: 10.4, brake: 25, grip: 8.6, mass: 0.82, steerLock: 0.66,
    L: 3.86, W: 1.75, wheelbase: 2.5, wheelR: 0.31, bodyH: 0.58, cabH: 0.58, cabLen: 2.1,
    topLen: 1.7, topRatio: 0.8, cabZ: -0.02, roofShift: -0.08, hoodLen: 0.2, trunkLen: 0.03, H: 1.48,
    hatch: true, mini: true, paint: 0xb63a32,
  },
  gti: {
    label: 'GTI Sport', maxSpeed: 46, accel: 14.8, brake: 28, grip: 8.7, mass: 0.98, steerLock: 0.6,
    L: 4.25, W: 1.8, wheelbase: 2.62, wheelR: 0.33, bodyH: 0.56, cabH: 0.54, cabLen: 2.25,
    topLen: 1.72, topRatio: 0.78, cabZ: -0.16, roofShift: -0.1, hoodLen: 0.25, trunkLen: 0.03, H: 1.46,
    hatch: true, gti: true, paint: 0xe8e9ea,
  },
  ev: {
    label: 'Volt EV', maxSpeed: 48, accel: 17.0, brake: 30, grip: 8.9, mass: 1.35, steerLock: 0.58,
    L: 4.82, W: 1.94, wheelbase: 2.95, wheelR: 0.37, bodyH: 0.55, cabH: 0.5, cabLen: 2.9,
    topLen: 1.9, topRatio: 0.72, cabZ: -0.1, roofShift: -0.2, hoodLen: 0.18, trunkLen: 0.12, H: 1.45,
    ev: true, paint: 0x8d949b,
  },
  suvcoupe: {
    label: 'SUV Coupé', maxSpeed: 46, accel: 13.8, brake: 28, grip: 7.9, mass: 1.55, steerLock: 0.58,
    L: 4.98, W: 2.0, wheelbase: 2.98, wheelR: 0.44, bodyH: 0.78, cabH: 0.6, cabLen: 2.9,
    topLen: 1.85, topRatio: 0.72, cabZ: -0.36, roofShift: -0.28, hoodLen: 0.27, trunkLen: 0.06, H: 1.72,
    hatch: true, suvcoupe: true, paint: 0x3b7ea1,
  },
  pickus: {
    label: 'Pick-up US', maxSpeed: 40, accel: 11.2, brake: 26, grip: 7.2, mass: 1.7, steerLock: 0.6,
    L: 5.6, W: 2.12, wheelbase: 3.45, wheelR: 0.46, bodyH: 0.8, cabH: 0.68, cabLen: 2.2,
    topLen: 1.9, topRatio: 0.86, cabZ: 0.42, roofShift: -0.06, hoodLen: 0.22, trunkLen: 0.3, H: 2.0,
    bed: true, pickus: true, paint: 0x9e2f2f,
  },
  luxcoupe: {
    label: 'Grand Coupé', maxSpeed: 50, accel: 15.6, brake: 29, grip: 8.4, mass: 1.45, steerLock: 0.56,
    L: 5.1, W: 1.98, wheelbase: 3.0, wheelR: 0.39, bodyH: 0.62, cabH: 0.5, cabLen: 2.6,
    topLen: 1.6, topRatio: 0.72, cabZ: -0.34, roofShift: -0.2, hoodLen: 0.33, trunkLen: 0.18, H: 1.5,
    luxcoupe: true, paint: 0x1f5559,
  },
};

const glassMaterial = new THREE.MeshStandardMaterial({
  color: 0x0a1219, roughness: 0.07, metalness: 0.92, transparent: true, opacity: 0.88, envMapIntensity: 1.7,
});
// Peinture vernie (clearcoat) : reflets profonds façon voiture de sport.
const bodyMaterial = new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 0.3, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.15,
});
const headMaterial = new THREE.MeshStandardMaterial({
  color: 0xfff8e6, emissive: 0xfff2cf, emissiveIntensity: 1.2, roughness: 0.25, metalness: 0.1, toneMapped: false,
});
const tireMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.45 });
const wheelMaterial = tireMaterial;
const interiorMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.62, metalness: 0.28 });
const shadowTex = createGlowTexture();

export function setVehicleNight(night) {
  headMaterial.emissiveIntensity = 0.5 + night * 2.8;
}

function paintGeo(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function coloredBox(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paintGeo(g, color);
}

function taperedBodyGeo(bottomW, topW, h, bottomL, topL, zShift = 0) {
  const g = new THREE.BoxGeometry(bottomW, h, bottomL);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * (topW / bottomW));
      p.setZ(i, p.getZ(i) * (topL / bottomL) + zShift);
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function createWheelGeometry(r, width = 0.26) {
  const tire = new THREE.CylinderGeometry(r, r, width, 24);
  tire.rotateZ(Math.PI / 2);
  paintGeo(tire, 0x15171b);
  const parts = [tire];
  // flancs de pneu (légers bourrelets)
  for (const sx of [-1, 1]) {
    const side = new THREE.TorusGeometry(r * 0.86, r * 0.09, 5, 20);
    side.rotateY(Math.PI / 2);
    side.translate(sx * (width / 2 - 0.012), 0, 0);
    paintGeo(side, 0x1b1e22);
    parts.push(side);
  }
  // disque de jante sombre
  const dish = new THREE.CylinderGeometry(r * 0.64, r * 0.64, width + 0.008, 20);
  dish.rotateZ(Math.PI / 2);
  paintGeo(dish, 0x23272d);
  parts.push(dish);
  // rebord de jante chromé des deux côtés
  for (const sx of [-1, 1]) {
    const lip = new THREE.TorusGeometry(r * 0.65, 0.032, 6, 22);
    lip.rotateY(Math.PI / 2);
    lip.translate(sx * (width / 2 + 0.008), 0, 0);
    paintGeo(lip, 0xc6ccd3);
    parts.push(lip);
  }
  // 5 branches d'alloy
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.BoxGeometry(width + 0.028, r * 1.18, 0.085);
    sp.rotateX((i / 5) * Math.PI * 2);
    sp.translate(0.006, 0, 0);
    paintGeo(sp, 0xd2d8de);
    parts.push(sp);
  }
  // moyeu + écrou central
  const hub = new THREE.CylinderGeometry(r * 0.2, r * 0.2, width + 0.045, 10);
  hub.rotateZ(Math.PI / 2);
  paintGeo(hub, 0x9aa2ab);
  parts.push(hub);
  const cap = new THREE.CylinderGeometry(r * 0.09, r * 0.09, width + 0.06, 8);
  cap.rotateZ(Math.PI / 2);
  paintGeo(cap, 0x1c1f24);
  parts.push(cap);
  return mergeGeometries(parts, false);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Car {
  constructor(scene, typeKey, opts = {}) {
    this.scene = scene;
    this.world = opts.world;
    this.typeKey = typeKey;
    this.type = CAR_TYPES[typeKey] || CAR_TYPES.sedan;
    this.label = this.type.label;
    this.color = opts.color ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    this.isPolice = !!this.type.police;
    this.isTaxi = !!this.type.taxi;
    this.id = opts.id ?? Math.random().toString(36).slice(2);
    this.mass = this.type.mass;
    this.length = this.type.L;
    this.width = this.type.W;
    this.radius = this.type.W * 0.52;
    this.pos = new THREE.Vector3(opts.x ?? 0, 0, opts.z ?? 0);
    this.heading = opts.heading ?? 0;
    this.vx = 0; this.vz = 0; this.speed = 0; this.vLat = 0;
    this.steerAngle = 0; this.steerInput = 0; this.throttle = 0; this.braking = false; this.handbrake = false;
    this.throttleLag = 0; this.slip = 0; this.drifting = false; this.wheelspin = 0; this.tireSmoke = 0;
    this.health = 100; this.wrecked = false; this.exploded = false;
    this.driver = opts.driver ?? null; // 'player' | 'ai' | 'cop' | null
    this.aiMode = opts.aiMode ?? null; // 'traffic' | 'chase' | 'parked' | null
    this.ai = null;
    this.passengers = 0;
    this.cruise = 9 + Math.random() * 4.5;
    this.crashCooldown = 0; this.crashEvent = null;
    this.lastAccel = 0; this.prevSpeed = 0;
    this.wheelSpin = 0;
    this.sirenPhase = Math.random() * 6;
    this.smokeTimer = 0;
    this.explosionTimer = 0;
    this.locked = false;
    this.isMission = false;
    this.aiCruise = 1;
    this._buildMesh();
    this.pos.y = this.world ? this.world.surfaceHeight(this.pos.x, this.pos.z) : 0;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    scene.add(this.group);
  }

  _buildMesh() {
    const T = this.type;
    const W = T.W, L = T.L, r = T.wheelR;
    const bodyBase = r * 0.82;
    const bodyTop = bodyBase + T.bodyH;
    const paint = this.color;
    const trim = 0x14171b;
    const chrome = 0xcfd6dd;
    const parts = [];

    // main body
    parts.push(paintGeo(taperedBodyGeo(W, W * 0.955, T.bodyH, L, L * 0.992).translate(0, bodyBase + T.bodyH / 2, 0), paint));
    // hood
    const hoodLen = L * T.hoodLen;
    const hoodCenter = L / 2 - hoodLen / 2 - 0.07;
    parts.push(paintGeo(taperedBodyGeo(W * 0.9, W * 0.86, 0.085, hoodLen, hoodLen * 0.9, -0.02).translate(0, bodyTop + 0.025, hoodCenter), paint));
    // trunk or cargo bed / van rear
    if (T.bed) {
      const bedLen = L * T.trunkLen;
      const bedCenter = -L / 2 + bedLen / 2 + 0.06;
      // bed floor + side rails
      parts.push(paintGeo(new THREE.BoxGeometry(W * 0.9, 0.06, bedLen).translate(0, bodyTop - 0.04, bedCenter), trim));
      for (const sx of [-1, 1]) {
        parts.push(paintGeo(new THREE.BoxGeometry(0.1, 0.26, bedLen).translate(sx * (W / 2 - 0.07), bodyTop + 0.1, bedCenter), paint));
      }
      parts.push(paintGeo(new THREE.BoxGeometry(W * 0.9, 0.26, 0.1).translate(0, bodyTop + 0.1, -L / 2 + 0.05), paint));
    } else if (!T.cargo && T.trunkLen > 0.03) {
      const trunkLen = L * T.trunkLen;
      parts.push(paintGeo(taperedBodyGeo(W * 0.9, W * 0.86, 0.085, trunkLen, trunkLen * 0.92, 0.02).translate(0, bodyTop + 0.025, -L / 2 + trunkLen / 2 + 0.08), paint));
    } else if (T.cargo) {
      // roof extension to the rear for vans
      parts.push(paintGeo(new THREE.BoxGeometry(W * 0.76, 0.1, 0.5).translate(0, bodyTop + T.cabH + 0.05, -L / 2 + 0.33), paint));
    }

    // cabin glass (trapezoid)
    const bottomW = W * 0.86, topW = W * T.topRatio;
    const cabH = T.cabH, cabLen = T.cabLen, topLen = T.topLen;
    const glassGeo = taperedBodyGeo(bottomW, topW, cabH, cabLen, topLen, T.roofShift);
    glassGeo.translate(0, bodyTop + cabH / 2, T.cabZ);
    const extraGlass = [];
    if (T.hatch) {
      // lunette arrière plongeante
      const hg = new THREE.BoxGeometry(topW * 0.82, 0.035, 0.62);
      hg.rotateX(0.95);
      hg.translate(0, bodyTop + cabH * 0.56, T.cabZ + T.roofShift - topLen / 2 - 0.18);
      extraGlass.push(hg);
    }
    if (T.cargo) {
      // vitres latérales de la cellule
      for (const sx of [-1, 1]) {
        const sg = new THREE.BoxGeometry(0.03, cabH * 0.42, cabLen * 0.26);
        sg.translate(sx * (bottomW * 0.87), bodyTop + cabH * 0.64, T.cabZ + cabLen * 0.2);
        extraGlass.push(sg);
      }
    }
    if (T.limo) {
      // vitres latérales de la partie allongée
      for (const sx of [-1, 1]) {
        const sg = new THREE.BoxGeometry(0.03, cabH * 0.62, cabLen * 0.62);
        sg.translate(sx * (bottomW * 0.88), bodyTop + cabH * 0.52, T.cabZ - cabLen * 0.2);
        extraGlass.push(sg);
      }
    }
    const glassMesh = new THREE.Mesh(extraGlass.length ? mergeGeometries([glassGeo, ...extraGlass], false) : glassGeo, glassMaterial);

    // roof
    const roofC = T.police ? 0x15181d : (T.retro || T.mini) ? 0xf1eee6 : T.ev ? 0x11161c : paint;
    parts.push(paintGeo(new THREE.BoxGeometry(topW * 0.95, 0.07, topLen * 0.94).translate(0, bodyTop + cabH + 0.03, T.cabZ + T.roofShift), roofC));
    // pillars
    const pillarColor = T.police ? 0x15181d : paint;
    {
      const frontBottomZ = T.cabZ + cabLen / 2;
      const frontTopZ = T.cabZ + T.roofShift + topLen / 2;
      const rearBottomZ = T.cabZ - cabLen / 2;
      const rearTopZ = T.cabZ + T.roofShift - topLen / 2;
      const dzF = frontTopZ - frontBottomZ;
      const dzR = rearTopZ - rearBottomZ;
      const lenF = Math.sqrt(dzF * dzF + cabH * cabH) + 0.06;
      const lenR = Math.sqrt(dzR * dzR + cabH * cabH) + 0.06;
      const midX = (bottomW + topW) / 4 - 0.035;
      const midY = bodyTop + cabH / 2;
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.075, lenF, 0.085, pillarColor, sx * midX, midY, (frontTopZ + frontBottomZ) / 2, Math.atan2(dzF, cabH)));
        parts.push(coloredBox(0.075, lenR, 0.085, pillarColor, sx * midX, midY, (rearTopZ + rearBottomZ) / 2, Math.atan2(dzR, cabH)));
        // B pillar
        parts.push(coloredBox(0.065, cabH, 0.08, pillarColor, sx * (bottomW * 0.47), midY, T.cabZ - cabLen * 0.04));
        // mirror
        parts.push(coloredBox(0.17, 0.09, 0.22, paint, sx * (W / 2 + 0.07), bodyTop + cabH * 0.36, T.cabZ + cabLen * 0.3));
      }
    }

    // bumpers, skirts, grille, plate
    const bumperCol = (T.retro || T.mini || T.lux || T.luxcoupe || T.pickus || T.gt) ? chrome : trim;
    for (const sz of [-1, 1]) {
      parts.push(coloredBox(W * 0.97, 0.16, 0.24, bumperCol, 0, bodyBase + 0.15, sz * (L / 2 + 0.04)));
    }
    for (const sx of [-1, 1]) {
      parts.push(coloredBox(0.06, 0.1, L * 0.56, trim, sx * (W / 2 + 0.015), bodyBase + 0.04, 0));
    }
    parts.push(coloredBox(W * 0.42, 0.13, 0.06, trim, 0, bodyBase + T.bodyH * 0.62, L / 2 + 0.045));
    parts.push(coloredBox(0.52, 0.13, 0.035, 0xd8d8d2, 0, bodyBase + 0.22, -L / 2 - 0.06));
    // exhaust
    if (!T.ev) {
      const ex = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 8);
      ex.rotateX(Math.PI / 2);
      ex.translate(-W * 0.27, bodyBase + 0.02, -L / 2 - 0.04);
      parts.push(paintGeo(ex, 0x6a7077));
    }

    // --- détails propres à chaque type de voiture ---
    // baguette chromée sous les vitres
    if (!T.offroad && !T.wedge) {
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.02, 0.028, cabLen * 0.9, chrome, sx * (W / 2 + 0.004), bodyBase + T.bodyH * 0.8, T.cabZ));
      }
    }
    if (T.wedge) {
      // lame avant, diffuseur arrière, prises d'air et extracteurs
      parts.push(coloredBox(W * 0.98, 0.05, 0.34, trim, 0, bodyBase + 0.02, L / 2 + 0.05));
      parts.push(coloredBox(W * 0.92, 0.055, 0.34, trim, 0, bodyBase + 0.03, -L / 2 - 0.06));
      for (let i = -2; i <= 2; i++) {
        parts.push(coloredBox(0.04, 0.12, 0.3, trim, i * W * 0.16, bodyBase + 0.11, -L / 2 - 0.05));
      }
      for (const sx of [-1, 1]) {
        // écope latérale
        parts.push(coloredBox(0.07, 0.22, 0.66, trim, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.55, -L * 0.24));
        parts.push(coloredBox(0.02, 0.035, 0.56, paint, sx * (W / 2 + 0.05), bodyBase + T.bodyH * 0.8, -L * 0.24));
        // extracteurs sur le capot
        parts.push(coloredBox(0.36, 0.03, 0.08, trim, sx * 0.3, bodyTop + 0.07, L * 0.31));
        // mâts de l'aileron
        parts.push(coloredBox(0.055, 0.3, 0.17, trim, sx * W * 0.34, bodyTop + cabH + 0.28, -L / 2 + 0.2));
        // double sortie d'échappement
        const ex = new THREE.CylinderGeometry(0.062, 0.062, 0.2, 10);
        ex.rotateX(Math.PI / 2);
        ex.translate(sx * W * 0.24, bodyBase + 0.09, -L / 2 - 0.08);
        parts.push(paintGeo(ex, 0x7d848c));
      }
      // aileron proéminent
      parts.push(coloredBox(W * 0.96, 0.05, 0.36, T.toro ? 0x16191e : paint, 0, bodyTop + cabH + 0.43, -L / 2 + 0.16, 0.1));
      for (const sx of [-1, 1]) parts.push(coloredBox(0.04, 0.16, 0.4, trim, sx * W * 0.47, bodyTop + cabH + 0.4, -L / 2 + 0.16));
      // entrée d'air de toit
      parts.push(coloredBox(0.26, 0.07, 0.34, trim, 0, bodyTop + cabH + 0.075, T.cabZ + T.roofShift - topLen * 0.18));
    }
    if (T.muscle) {
      // prise d'air de capot + écopes latérales
      parts.push(paintGeo(taperedBodyGeo(0.56, 0.42, 0.11, 0.72, 0.56, -0.03).translate(0, bodyTop + 0.075, L * 0.27), paint));
      parts.push(coloredBox(0.38, 0.05, 0.05, trim, 0, bodyTop + 0.09, L * 0.27 + 0.32));
      // bandes de course capot / toit / coffre
      const trunkLen2 = L * T.trunkLen;
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.2, 0.012, hoodLen * 0.86, 0x15181c, sx * 0.24, bodyTop + 0.072, hoodCenter + 0.08));
        parts.push(coloredBox(0.2, 0.012, trunkLen2 * 0.85, 0x15181c, sx * 0.24, bodyTop + 0.072, -L / 2 + trunkLen2 / 2 + 0.1));
        parts.push(coloredBox(0.2, 0.012, topLen * 0.86, 0x15181c, sx * 0.24, bodyTop + cabH + 0.068, T.cabZ + T.roofShift));
        parts.push(coloredBox(0.03, 0.16, 0.92, trim, sx * (W / 2 + 0.008), bodyBase + T.bodyH * 0.45, 0.2));
      }
      // becquet ducktail + double échappement
      parts.push(coloredBox(W * 0.88, 0.05, 0.24, paint, 0, bodyTop + 0.115, -L / 2 + 0.14, 0.26));
      for (const sx of [-1, 1]) {
        const ex = new THREE.CylinderGeometry(0.058, 0.058, 0.2, 10);
        ex.rotateX(Math.PI / 2);
        ex.translate(sx * W * 0.24, bodyBase + 0.07, -L / 2 - 0.07);
        parts.push(paintGeo(ex, 0x7d848c));
      }
    }
    if (T.hatch) {
      // becquet de toit + bas de caisse
      parts.push(coloredBox(topW * 0.9, 0.05, 0.22, (T.suvcoupe || T.gti) ? 0x15181c : paint, 0, bodyTop + cabH + 0.09, T.cabZ + T.roofShift - topLen / 2 - 0.02, 0.22));
      for (const sx of [-1, 1]) parts.push(coloredBox(0.07, 0.14, L * 0.5, trim, sx * (W / 2 + 0.012), bodyBase + 0.06, 0));
    }
    if (T.offroad) {
      // élargisseurs d'ailes, pare-buffle, sabot, galerie, reniflard
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(coloredBox(0.12, 0.17, 1.0, trim, sx * (W / 2 + 0.02), r + 0.04, sz * T.wheelbase / 2));
        }
        parts.push(coloredBox(0.09, 0.36, 0.09, 0x1b1f24, sx * 0.42, bodyBase + 0.5, L / 2 + 0.22));
        parts.push(coloredBox(0.08, 0.1, topLen * 0.9, 0x1b1f24, sx * W * 0.36, bodyTop + cabH + 0.14, T.cabZ + T.roofShift));
        parts.push(coloredBox(0.03, 0.15, 1.5, 0xd9d6cb, sx * (W / 2 + 0.03), bodyBase + T.bodyH * 0.55, -0.1));
      }
      parts.push(coloredBox(1.54, 0.07, 0.08, 0x1b1f24, 0, bodyBase + 0.36, L / 2 + 0.22));
      parts.push(coloredBox(1.54, 0.07, 0.08, 0x1b1f24, 0, bodyBase + 0.66, L / 2 + 0.22));
      parts.push(coloredBox(W * 0.84, 0.09, 0.32, 0x22262b, 0, bodyBase - 0.015, L / 2 + 0.16, -0.35));
      parts.push(coloredBox(W * 0.8, 0.06, 0.07, 0x1b1f24, 0, bodyTop + cabH + 0.19, T.cabZ + T.roofShift - topLen * 0.44));
      parts.push(coloredBox(0.1, cabH * 0.9, 0.13, 0x1b1f24, W / 2 - 0.09, bodyTop + cabH * 0.62, T.cabZ + cabLen * 0.42));
      parts.push(coloredBox(0.13, 0.13, 0.17, 0x1b1f24, W / 2 - 0.09, bodyTop + cabH * 1.07, T.cabZ + cabLen * 0.42));
    }
    if (T.limo) {
      // montants, poignées et séparation vitrée de la partie allongée
      for (const sx of [-1, 1]) {
        for (const zz of [T.cabZ - cabLen * 0.18, T.cabZ - cabLen * 0.4]) {
          parts.push(coloredBox(0.065, cabH, 0.09, 0x15181d, sx * (bottomW * 0.47), bodyTop + cabH / 2, zz));
        }
        for (const zz of [T.cabZ - cabLen * 0.12, T.cabZ - cabLen * 0.33, T.cabZ + cabLen * 0.34]) {
          parts.push(coloredBox(0.04, 0.045, 0.2, 0x2b3037, sx * (W / 2 + 0.025), bodyBase + T.bodyH * 0.74, zz));
        }
        parts.push(coloredBox(0.028, 0.04, topLen * 0.96, chrome, sx * (topW / 2 + 0.004), bodyTop + cabH + 0.02, T.cabZ + T.roofShift));
      }
      parts.push(coloredBox(W * 0.86, cabH * 0.72, 0.05, 0x12161b, 0, bodyTop + cabH * 0.55, T.cabZ - cabLen * 0.02));
    }

    // --- Nouveaux modèles : styles inspirés des grandes sportives et citadines ---
    if (T.retro || T.mini) {
      // ailes bombées, toit contrasté et détails chromés
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const arch = new THREE.SphereGeometry(r * 0.7, 12, 8);
          arch.scale(0.5, 1, 1.22);
          arch.translate(sx * (W / 2 - 0.02), r * 1.08, sz * T.wheelbase / 2);
          parts.push(paintGeo(arch, paint));
        }
        parts.push(coloredBox(0.03, 0.035, L * 0.62, chrome, sx * (W / 2 + 0.01), bodyBase + T.bodyH * 0.56, 0));
      }
      parts.push(coloredBox(W * 0.92, 0.07, 0.12, chrome, 0, bodyBase + 0.24, -L / 2 - 0.12));
      parts.push(coloredBox(topW * 0.62, 0.025, topLen * 0.5, 0x11161c, 0, bodyTop + cabH + 0.072, T.cabZ + T.roofShift));
      const badge = new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12);
      badge.rotateX(Math.PI / 2);
      badge.translate(0, bodyBase + T.bodyH * 0.66, L / 2 + 0.075);
      parts.push(paintGeo(badge, chrome));
    }
    if (T.boxy) {
      // Classe G : ailes carrées, marches-pieds, galerie, grille à lamelles, charnières
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(coloredBox(0.16, 0.16, 1.04, 0x1a1e23, sx * (W / 2 + 0.02), r * 1.2, sz * T.wheelbase / 2));
        }
        parts.push(coloredBox(0.22, 0.06, 1.5, 0x2a2f36, sx * (W / 2 + 0.1), bodyBase - 0.02, 0));
        parts.push(coloredBox(0.06, 0.07, topLen * 0.86, 0x1c2127, sx * W * 0.4, bodyTop + cabH + 0.1, T.cabZ + T.roofShift));
        parts.push(coloredBox(0.04, 0.09, 0.18, 0x11151a, sx * (W / 2 + 0.02), bodyBase + T.bodyH * 0.7, T.cabZ + cabLen * 0.3));
        parts.push(coloredBox(0.04, 0.09, 0.18, 0x11151a, sx * (W / 2 + 0.02), bodyBase + T.bodyH * 0.7, T.cabZ - cabLen * 0.34));
        parts.push(coloredBox(0.05, T.bodyH * 0.42, L * 0.8, 0x14181d, sx * (W / 2 + 0.006), bodyBase + T.bodyH * 0.36, 0));
        parts.push(coloredBox(0.14, 0.05, 0.1, 0xff9b24, sx * (W / 2 - 0.2), bodyTop + 0.1, L / 2 - 0.32));
      }
      parts.push(coloredBox(W * 0.46, 0.36, 0.05, 0x11151a, 0, bodyBase + T.bodyH * 0.62, L / 2 + 0.055));
      for (const yy of [-0.11, 0, 0.11]) {
        parts.push(coloredBox(W * 0.44, 0.03, 0.06, chrome, 0, bodyBase + T.bodyH * 0.62 + yy, L / 2 + 0.06));
      }
      const starRing = new THREE.TorusGeometry(0.105, 0.022, 6, 18);
      starRing.translate(0, bodyBase + T.bodyH * 0.62, L / 2 + 0.085);
      parts.push(paintGeo(starRing, chrome));
    }
    if (T.lux || T.luxcoupe) {
      // calandre chromée, étoile, ornement de capot et double sortie
      const gw = T.luxcoupe ? W * 0.5 : W * 0.42;
      parts.push(coloredBox(gw + 0.08, 0.26, 0.05, 0x11151a, 0, bodyBase + T.bodyH * 0.6, L / 2 + 0.055));
      parts.push(coloredBox(gw + 0.1, 0.3, 0.03, chrome, 0, bodyBase + T.bodyH * 0.6, L / 2 + 0.045));
      for (const yy of [-0.08, 0, 0.08]) {
        parts.push(coloredBox(gw, 0.025, 0.06, chrome, 0, bodyBase + T.bodyH * 0.6 + yy, L / 2 + 0.062));
      }
      const emblem = new THREE.TorusGeometry(0.095, 0.02, 6, 20);
      emblem.translate(0, bodyBase + T.bodyH * 0.6, L / 2 + 0.08);
      parts.push(paintGeo(emblem, chrome));
      parts.push(coloredBox(0.022, 0.17, 0.02, chrome, 0, bodyBase + T.bodyH * 0.6, L / 2 + 0.078));
      parts.push(coloredBox(0.17, 0.022, 0.02, chrome, 0, bodyBase + T.bodyH * 0.6, L / 2 + 0.078));
      const orn = new THREE.CylinderGeometry(0.012, 0.03, 0.05, 6);
      orn.translate(0, bodyTop + 0.09, L / 2 - 0.16);
      parts.push(paintGeo(orn, chrome));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.02, 0.03, L * 0.8, chrome, sx * (W / 2 + 0.008), bodyBase + T.bodyH * 0.5, 0));
        parts.push(coloredBox(0.025, 0.04, cabLen * 0.92, chrome, sx * ((bottomW + topW) / 4 + 0.001), bodyTop + cabH * 0.5, T.cabZ + T.roofShift * 0.5));
        const ex = new THREE.CylinderGeometry(0.052, 0.052, 0.2, 10);
        ex.rotateX(Math.PI / 2);
        ex.translate(sx * W * 0.27, bodyBase + 0.05, -L / 2 - 0.06);
        parts.push(paintGeo(ex, chrome));
      }
    }
    if (T.gt) {
      // Gran Turismo : large grille basse, ouïes latérales, becquet intégré
      parts.push(coloredBox(W * 0.62, 0.2, 0.05, 0x11151a, 0, bodyBase + T.bodyH * 0.42, L / 2 + 0.055));
      parts.push(coloredBox(W * 0.66, 0.03, 0.06, chrome, 0, bodyBase + T.bodyH * 0.42 + 0.11, L / 2 + 0.062));
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          parts.push(coloredBox(0.035, 0.03, 0.26, 0x15181c, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.58, 0.62 - i * 0.1));
        }
        const ex = new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10);
        ex.rotateX(Math.PI / 2);
        ex.translate(sx * W * 0.25, bodyBase + 0.05, -L / 2 - 0.07);
        parts.push(paintGeo(ex, chrome));
      }
      parts.push(coloredBox(W * 0.84, 0.05, 0.3, paint, 0, bodyTop + 0.12, -L / 2 + 0.14, 0.24));
    }
    if (T.roundsport) {
      // Roadster 911 : capot arrière à lamelles, aileron intégré, ouïes latérales
      for (let i = 0; i < 6; i++) {
        parts.push(coloredBox(W * 0.52, 0.02, 0.045, 0x13171c, 0, bodyTop + 0.075, -L * 0.3 - i * 0.085));
      }
      parts.push(coloredBox(W * 0.86, 0.06, 0.26, paint, 0, bodyTop + 0.12, -L / 2 + 0.12, 0.2));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.07, 0.18, 0.5, 0x14181d, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.55, -L * 0.22));
      }
    }
    if (T.italia) {
      // Fiamma Rossa : capot plongeant à écope, prises d'air latérales, diffuseur, 4 sorties
      parts.push(coloredBox(W * 0.98, 0.05, 0.36, trim, 0, bodyBase + 0.02, L / 2 + 0.06));
      parts.push(coloredBox(W * 0.6, 0.16, 0.06, 0x11151a, 0, bodyBase + T.bodyH * 0.42, L / 2 + 0.06));
      parts.push(paintGeo(taperedBodyGeo(0.6, 0.46, 0.09, 0.8, 0.6, -0.03).translate(0, bodyTop + 0.075, L * 0.24), paint));
      parts.push(coloredBox(0.36, 0.045, 0.06, 0x11151a, 0, bodyTop + 0.085, L * 0.24 + 0.34));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.07, 0.2, 0.56, 0x11151a, sx * (W / 2 + 0.014), bodyBase + T.bodyH * 0.56, -L * 0.2));
        parts.push(coloredBox(0.02, 0.035, 0.48, paint, sx * (W / 2 + 0.052), bodyBase + T.bodyH * 0.8, -L * 0.2));
        parts.push(coloredBox(0.03, 0.1, 0.085, 0xf2c21a, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.66, T.cabZ + cabLen * 0.48));
        parts.push(coloredBox(0.034, 0.045, 0.04, 0x11151a, sx * (W / 2 + 0.014), bodyBase + T.bodyH * 0.66, T.cabZ + cabLen * 0.48));
        for (const dx of [0.16, 0.25]) {
          const ex = new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10);
          ex.rotateX(Math.PI / 2);
          ex.translate(sx * W * dx, bodyBase + 0.08, -L / 2 - 0.08);
          parts.push(paintGeo(ex, chrome));
        }
      }
      parts.push(coloredBox(W * 0.86, 0.05, 0.26, paint, 0, bodyTop + 0.12, -L / 2 + 0.13, 0.26));
      parts.push(coloredBox(W * 0.9, 0.05, 0.32, trim, 0, bodyBase + 0.03, -L / 2 - 0.06));
      for (let i = -2; i <= 2; i++) {
        parts.push(coloredBox(0.04, 0.11, 0.28, trim, i * W * 0.15, bodyBase + 0.1, -L / 2 - 0.05));
      }
    }
    if (T.toro) {
      // Toro V12 : lignes anguleuses, sortie centrale hexagonale, prises d'air XXL
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.1, 0.26, 0.8, 0x11151a, sx * (W / 2 + 0.016), bodyBase + T.bodyH * 0.56, -L * 0.16));
        parts.push(coloredBox(0.03, 0.04, 0.72, paint, sx * (W / 2 + 0.062), bodyBase + T.bodyH * 0.82, -L * 0.16));
        parts.push(coloredBox(0.03, 0.02, L * 0.26, 0x15181c, sx * 0.36, bodyTop + 0.07, L * 0.3));
      }
      const centerEx = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 6);
      centerEx.rotateX(Math.PI / 2);
      centerEx.translate(0, bodyBase + 0.16, -L / 2 - 0.09);
      parts.push(paintGeo(centerEx, 0x2a2e34));
    }
    if (T.coupe) {
      // Coupé M : double calandre réniforme, toit carbone, 4 sorties
      parts.push(coloredBox(topW * 0.82, 0.02, topLen * 0.8, 0x111418, 0, bodyTop + cabH + 0.072, T.cabZ + T.roofShift));
      parts.push(coloredBox(W * 0.9, 0.05, 0.3, trim, 0, bodyBase + 0.02, L / 2 + 0.05));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(W * 0.15, 0.3, 0.06, 0x11151a, sx * W * 0.105, bodyBase + T.bodyH * 0.6, L / 2 + 0.055));
        parts.push(coloredBox(W * 0.17, 0.03, 0.03, chrome, sx * W * 0.105, bodyBase + T.bodyH * 0.6 + 0.16, L / 2 + 0.05));
        parts.push(coloredBox(0.035, 0.09, 0.3, 0x15181c, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.6, 0.5));
        parts.push(coloredBox(0.24, 0.035, L * 0.24, paint, sx * 0.3, bodyTop + 0.075, L * 0.3));
        for (const dx of [0.18, 0.27]) {
          const ex = new THREE.CylinderGeometry(0.048, 0.048, 0.2, 10);
          ex.rotateX(Math.PI / 2);
          ex.translate(sx * W * dx, bodyBase + 0.05, -L / 2 - 0.07);
          parts.push(paintGeo(ex, 0x2f333a));
        }
      }
    }
    if (T.gti) {
      // GTI : liseré rouge, grille sombre, double sortie
      parts.push(coloredBox(W * 0.5, 0.12, 0.05, 0x11151a, 0, bodyBase + T.bodyH * 0.6, L / 2 + 0.055));
      parts.push(coloredBox(W * 0.5, 0.03, 0.06, 0xd8312b, 0, bodyBase + T.bodyH * 0.6 + 0.075, L / 2 + 0.06));
      parts.push(coloredBox(topW * 0.72, 0.02, 0.08, 0xd8312b, 0, bodyTop + cabH + 0.078, T.cabZ + T.roofShift - topLen * 0.42));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.035, 0.03, L * 0.5, 0x15181c, sx * (W / 2 + 0.012), bodyBase + T.bodyH * 0.5, 0));
        const ex = new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10);
        ex.rotateX(Math.PI / 2);
        ex.translate(sx * W * 0.24, bodyBase + 0.05, -L / 2 - 0.07);
        parts.push(paintGeo(ex, chrome));
      }
    }
    if (T.ev) {
      // Volt EV : face lisse, prises d'air basses, soubassement plein
      parts.push(coloredBox(W * 0.56, 0.14, 0.05, 0x11151a, 0, bodyBase + 0.22, L / 2 + 0.055));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.03, T.bodyH * 0.5, L * 0.5, 0x18202a, sx * (W / 2 + 0.005), bodyBase + T.bodyH * 0.42, 0));
      }
    }
    if (T.suvcoupe) {
      // SUV Coupé : bouclier sport, diffuseur, quadruple sortie, passages de roue noirs
      parts.push(coloredBox(W * 0.56, 0.2, 0.06, 0x11151a, 0, bodyBase + T.bodyH * 0.56, L / 2 + 0.055));
      for (const yy of [-0.05, 0.05]) parts.push(coloredBox(W * 0.54, 0.025, 0.06, chrome, 0, bodyBase + T.bodyH * 0.56 + yy, L / 2 + 0.06));
      parts.push(coloredBox(W * 0.86, 0.05, 0.3, trim, 0, bodyBase + 0.04, -L / 2 - 0.05));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(coloredBox(0.1, 0.18, 1.02, 0x15181c, sx * (W / 2 + 0.014), r + 0.02, sz * T.wheelbase / 2));
        }
        parts.push(coloredBox(0.035, 0.1, 0.34, 0x15181c, sx * (W / 2 + 0.014), bodyBase + T.bodyH * 0.6, 0.72));
        for (const dx of [0.18, 0.27]) {
          const ex = new THREE.CylinderGeometry(0.052, 0.052, 0.2, 10);
          ex.rotateX(Math.PI / 2);
          ex.translate(sx * W * dx, bodyBase + 0.07, -L / 2 - 0.07);
          parts.push(paintGeo(ex, chrome));
        }
      }
    }
    if (T.pickus) {
      // Pick-up US : calandre massive chromée, barre de benne, marches-pieds
      parts.push(coloredBox(W * 0.66, 0.34, 0.06, 0x11151a, 0, bodyBase + T.bodyH * 0.66, L / 2 + 0.06));
      parts.push(coloredBox(W * 0.7, 0.36, 0.035, chrome, 0, bodyBase + T.bodyH * 0.66, L / 2 + 0.05));
      for (const yy of [-0.1, 0, 0.1]) parts.push(coloredBox(W * 0.66, 0.035, 0.07, chrome, 0, bodyBase + T.bodyH * 0.66 + yy, L / 2 + 0.065));
      parts.push(coloredBox(W * 0.7, 0.05, 0.07, 0x1c2127, 0, bodyTop + 0.37, T.cabZ - cabLen / 2 - 0.14));
      parts.push(coloredBox(W * 0.72, 0.06, 0.08, chrome, 0, bodyTop + 0.06, -L / 2 - 0.02));
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.18, 0.06, L * 0.36, 0x2a2f36, sx * (W / 2 + 0.07), bodyBase - 0.02, 0.15));
        parts.push(coloredBox(0.05, 0.34, 0.07, 0x1c2127, sx * W * 0.34, bodyTop + 0.2, T.cabZ - cabLen / 2 - 0.14));
      }
    }
    // lignes de portes, poignées, plaque avant, antenne
    {
      const beltY = bodyBase + T.bodyH * 0.74;
      const seams = [T.cabZ + cabLen * 0.12, T.cabZ - cabLen * 0.34];
      const handles = [T.cabZ + cabLen * 0.16, T.cabZ - cabLen * 0.3];
      for (const sx of [-1, 1]) {
        for (const sz of seams) {
          parts.push(coloredBox(0.012, T.bodyH * 0.8, 0.022, 0x101317, sx * (W / 2 + 0.006), bodyBase + T.bodyH * 0.5, sz));
        }
        for (const sz of handles) {
          parts.push(coloredBox(0.04, 0.045, 0.2, 0x2b3037, sx * (W / 2 + 0.025), beltY, sz - 0.18));
        }
      }
      parts.push(coloredBox(0.52, 0.13, 0.035, 0xd8d8d2, 0, bodyBase + 0.22, L / 2 + 0.06));
      if (!T.cargo) {
        const ant = new THREE.CylinderGeometry(0.012, 0.022, T.spoiler ? 0.3 : 0.62, 5);
        ant.rotateX(T.spoiler ? 0.95 : 0.3);
        ant.translate(0, bodyTop + cabH + 0.18, T.cabZ + T.roofShift - topLen * 0.36);
        parts.push(paintGeo(ant, 0x15181c));
      }
      // ailettes de toit (barres de galerie) sur SUV et fourgon
      if (T.cargo || T.bed) {
        for (const sx of [-1, 1]) {
          parts.push(coloredBox(0.06, 0.06, topLen * 0.82, trim, sx * W * 0.34, bodyTop + cabH + 0.11, T.cabZ + T.roofShift));
        }
      }
    }

    if (T.police) {
      // black side doors / fenders
      for (const sx of [-1, 1]) {
        parts.push(coloredBox(0.05, T.bodyH * 0.66, 1.55, 0x14171c, sx * (W / 2 + 0.02), bodyBase + T.bodyH * 0.42, -0.05));
      }
      parts.push(coloredBox(W * 0.62, 0.035, L * 0.24, 0x14171c, 0, bodyTop + 0.072, L * 0.27));
    }
    if (T.taxi) {
      parts.push(coloredBox(0.62, 0.2, 0.24, 0xffe08a, 0, bodyTop + cabH + 0.19, T.cabZ - 0.05));
    }
    if (T.spoiler) {
      parts.push(coloredBox(W * 0.82, 0.055, 0.3, T.coupe ? 0x16191e : paint, 0, bodyTop + cabH + 0.24, -L / 2 + 0.22));
      for (const sx of [-1, 1]) parts.push(coloredBox(0.06, 0.25, 0.09, trim, sx * W * 0.3, bodyTop + cabH + 0.11, -L / 2 + 0.26));
    }

    // police lightbar base
    if (T.police) {
      parts.push(coloredBox(0.95, 0.07, 0.26, trim, 0, bodyTop + cabH + 0.1, T.cabZ - 0.08));
    }

    const bodyGeoMerged = mergeGeometries(parts, false);
    const bodyMesh = new THREE.Mesh(bodyGeoMerged, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;

    // phares (forme différente selon le type)
    const headParts = [];
    for (const sx of [-1, 1]) {
      if (T.wedge || T.spoiler || T.italia || T.coupe) {
        headParts.push(new THREE.BoxGeometry(0.42, 0.065, 0.06).translate(sx * (W / 2 - 0.35), bodyBase + T.bodyH * 0.78, L / 2 + 0.042));
        headParts.push(new THREE.BoxGeometry(0.24, 0.05, 0.06).translate(sx * (W / 2 - 0.3), bodyBase + 0.16, L / 2 + 0.17));
      } else if (T.retro || T.mini || T.roundsport || T.gt || T.luxcoupe || T.boxy) {
        const lr = T.boxy ? 0.12 : T.gt ? 0.1 : 0.105;
        const lamp = new THREE.CylinderGeometry(lr, lr, 0.085, 16);
        lamp.rotateX(Math.PI / 2);
        lamp.translate(sx * (W / 2 - (T.luxcoupe || T.gt ? 0.34 : 0.31)), bodyBase + T.bodyH * 0.74, L / 2 + 0.03);
        headParts.push(lamp);
        if (T.boxy || T.luxcoupe || T.gt) headParts.push(new THREE.BoxGeometry(0.2, 0.05, 0.06).translate(sx * (W / 2 - 0.3), bodyBase + 0.18, L / 2 + 0.17));
      } else if (T.ev) {
        headParts.push(new THREE.BoxGeometry(0.3, 0.045, 0.05).translate(sx * (W / 2 - 0.3), bodyBase + 0.2, L / 2 + 0.045));
      } else if (T.offroad) {
        const lamp = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14);
        lamp.rotateX(Math.PI / 2);
        lamp.translate(sx * (W / 2 - 0.37), bodyBase + T.bodyH * 0.76, L / 2 + 0.03);
        headParts.push(lamp);
      } else {
        headParts.push(new THREE.BoxGeometry(0.33, 0.105, 0.06).translate(sx * (W / 2 - 0.34), bodyBase + T.bodyH * 0.72, L / 2 + 0.038));
        headParts.push(new THREE.BoxGeometry(0.17, 0.065, 0.06).translate(sx * (W / 2 - 0.37), bodyBase + 0.165, L / 2 + 0.17));
      }
    }
    if (T.ev) headParts.push(new THREE.BoxGeometry(W * 0.78, 0.038, 0.05).translate(0, bodyBase + T.bodyH * 0.8, L / 2 + 0.046));
    const headMesh = new THREE.Mesh(mergeGeometries(headParts, false), headMaterial);

    // tail lamps (per-car material for brake light intensity)
    this.tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2a24, emissive: 0xff1a12, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.1, toneMapped: false,
    });
    const tailParts = [];
    if (T.retro || T.mini || T.roundsport || T.italia || T.luxcoupe) {
      for (const sx of [-1, 1]) {
        const tl = new THREE.CylinderGeometry(0.1, 0.1, 0.055, 14);
        tl.rotateX(Math.PI / 2);
        tl.translate(sx * (W / 2 - 0.3), bodyBase + T.bodyH * 0.74, -L / 2 - 0.042);
        tailParts.push(tl);
      }
      if (T.italia) {
        for (const sx of [-1, 1]) {
          const tl2 = new THREE.CylinderGeometry(0.075, 0.075, 0.055, 12);
          tl2.rotateX(Math.PI / 2);
          tl2.translate(sx * (W / 2 - 0.53), bodyBase + T.bodyH * 0.74, -L / 2 - 0.042);
          tailParts.push(tl2);
        }
      }
    } else {
      for (const sx of [-1, 1]) {
        tailParts.push(new THREE.BoxGeometry(0.36, 0.1, 0.055).translate(sx * (W / 2 - 0.36), bodyBase + T.bodyH * 0.76, -L / 2 - 0.04));
      }
    }
    if (T.wedge || T.muscle) {
      // bandeau de feux arrière sur toute la largeur
      tailParts.push(new THREE.BoxGeometry(W * 0.62, 0.04, 0.055).translate(0, bodyBase + T.bodyH * 0.76, -L / 2 - 0.042));
    }
    if (T.ev) tailParts.push(new THREE.BoxGeometry(W * 0.8, 0.045, 0.055).translate(0, bodyBase + T.bodyH * 0.78, -L / 2 - 0.042));
    const tailMesh = new THREE.Mesh(mergeGeometries(tailParts, false), this.tailMat);

    this.bodyGroup = new THREE.Group();
    this.bodyGroup.add(bodyMesh, glassMesh, headMesh, tailMesh);
    if (T.offroad) {
      // rampe de phares sur le toit
      const roofLights = [];
      for (let i = 0; i < 4; i++) {
        const g = new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12);
        g.rotateX(Math.PI / 2);
        g.translate((i - 1.5) * 0.25, bodyTop + cabH + 0.2, T.cabZ + cabLen * 0.44);
        roofLights.push(g);
      }
      this.bodyGroup.add(new THREE.Mesh(mergeGeometries(roofLights, false), headMaterial));
    }
    if (T.spare) {
      // roue de secours sur la lunette arrière (centrée sur la Classe G)
      const spare = new THREE.Mesh(createWheelGeometry(T.boxy ? r * 1.18 : r * 0.98, 0.24), wheelMaterial);
      spare.rotation.y = Math.PI / 2;
      if (T.boxy) spare.position.set(0, bodyBase + T.bodyH * 0.56, -L / 2 - 0.2);
      else spare.position.set(W * 0.26, bodyBase + T.bodyH * 0.62, -L / 2 - 0.17);
      this.bodyGroup.add(spare);
    }

    // poste de conduite : volant et planche de bord visibles de l'intérieur (vue 1re personne)
    {
      const sw = new THREE.Group();
      const rimG = new THREE.TorusGeometry(0.14, 0.022, 8, 22);
      const hubG = new THREE.CylinderGeometry(0.048, 0.048, 0.045, 10);
      hubG.rotateX(Math.PI / 2);
      sw.add(new THREE.Mesh(rimG, interiorMaterial), new THREE.Mesh(hubG, interiorMaterial));
      for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.03, 0.022), interiorMaterial);
        sp.position.set(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0);
        sp.rotation.z = a;
        sw.add(sp);
      }
      sw.position.set(W * 0.3, bodyBase + T.bodyH + Math.min(0.32, T.cabH * 0.45), T.cabZ + T.cabLen * 0.3);
      sw.rotation.x = 0.36;
      this.bodyGroup.add(sw);
      const dash = new THREE.Mesh(new THREE.BoxGeometry(W * 0.76, 0.13, 0.3), interiorMaterial);
      dash.position.set(0, bodyBase + T.bodyH + Math.min(0.2, T.cabH * 0.35), T.cabZ + T.cabLen * 0.42);
      this.bodyGroup.add(dash);
    }

    // police sirens
    if (T.police) {
      this.sirenRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d, toneMapped: false });
      this.sirenBlueMat = new THREE.MeshBasicMaterial({ color: 0x2366ff, toneMapped: false });
      const barY = bodyTop + cabH + 0.2, barZ = T.cabZ - 0.08;
      const red = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.24), this.sirenRedMat);
      red.position.set(-0.245, barY, barZ);
      const blue = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.24), this.sirenBlueMat);
      blue.position.set(0.245, barY, barZ);
      this.bodyGroup.add(red, blue);
    }

    // wheels
    this.wheels = [];
    const wheelW = (T.offroad || T.boxy || T.suvcoupe || T.pickus) ? 0.32 : (T.wedge || T.muscle) ? 0.3 : T.spoiler ? 0.28 : 0.26;
    const wheelGeo = createWheelGeometry(r, wheelW);
    const zW = T.wheelbase / 2;
    const xW = W / 2 - 0.075;
    for (const [sx, isFront] of [[-1, true], [1, true], [-1, false], [1, false]]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMaterial);
      wheel.position.set(sx * xW, r, isFront ? zW : -zW);
      wheel.rotation.order = 'YXZ';
      wheel.userData.front = isFront;
      this.bodyGroup.parent; // no-op
      this.wheels.push(wheel);
    }

    this.group = new THREE.Group();
    this.group.add(this.bodyGroup);
    for (const w of this.wheels) this.group.add(w);
    // contact shadow
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex, color: 0x000000, transparent: true, opacity: 0.52, depthWrite: false, toneMapped: false,
    });
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.55, L * 1.25), shadowMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.035;
    blob.renderOrder = 1;
    this.group.add(blob);
    this.contactShadow = blob;

    this.glassMesh = glassMesh;
    this._night = 0;
  }

  get forwardX() { return Math.sin(this.heading); }
  get forwardZ() { return Math.cos(this.heading); }
  get speedKmh() { return Math.abs(this.speed) * 3.6; }

  /* ---------------- Traffic / police AI setup ---------------- */

  initTrafficAI(pose) {
    this.aiMode = 'traffic';
    this.driver = 'ai';
    this.passengers = 1;
    this.ai = {
      phase: 'edge', node: { ix: pose.nx.ix, iz: pose.nx.iz }, dir: { x: pose.dx, z: pose.dz },
      targetX: 0, targetZ: 0, unstick: 0, stuckTime: 0, direct: false, turn: null, turnTime: 0,
    };
    this._setLaneTargetForNode(this.ai.node, this.ai.dir);
  }

  initChaseAI(pose) {
    this.aiMode = 'chase';
    this.driver = 'cop';
    this.passengers = 2;
    this.ai = {
      phase: 'edge', node: { ix: pose.nx.ix, iz: pose.nx.iz }, dir: { x: pose.dx, z: pose.dz },
      targetX: 0, targetZ: 0, unstick: 0, stuckTime: 0, direct: false, turn: null, turnTime: 0, refreshTimer: 0,
    };
    this._setLaneTargetForNode(this.ai.node, this.ai.dir);
  }

  makeParked() {
    this.aiMode = 'parked';
    this.driver = null;
    this.ai = null;
    this.passengers = 0;
    this.vx = 0; this.vz = 0; this.speed = 0; this.steerAngle = 0; this.steerInput = 0;
  }

  // Reconstruit la carrosserie avec une nouvelle peinture (atelier de tuning).
  repaint(color) {
    if (color !== undefined) this.color = color;
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    if (this.tailMat) this.tailMat.dispose();
    if (this.sirenRedMat) this.sirenRedMat.dispose();
    if (this.sirenBlueMat) this.sirenBlueMat.dispose();
    this._buildMesh();
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    this.group.visible = true;
    this.scene.add(this.group);
  }

  _lanePoint(ix, iz, dir) {
    const rx = GRID.ROADS[ix], rz = GRID.ROADS[iz];
    if (dir.x !== 0) return { x: rx, z: rz + dir.x * GRID.LANE };
    return { x: rx - dir.z * GRID.LANE, z: rz };
  }

  _setLaneTargetForNode(node, dir) {
    const p = this._lanePoint(node.ix, node.iz, dir);
    this.ai.targetX = p.x; this.ai.targetZ = p.z;
  }

  _chooseNextDir(ai, nx, nz, world, playerPos, isChase, rng) {
    const d = ai.dir;
    const options = [];
    const add = (x, z, w) => {
      const ix = nx + x, iz = nz + z;
      if (ix < 0 || ix > 8 || iz < 0 || iz > 8) return;
      if (x === -d.x && z === -d.z) return;
      options.push({ x, z, w });
    };
    add(d.x, d.z, 4);
    add(d.z, -d.x, 2); // left
    add(-d.z, d.x, 2); // right
    if (options.length === 0) {
      // dead end (should not happen on 9x9 grid) reverse
      options.push({ x: -d.x, z: -d.z, w: 1 });
    }
    if (isChase) {
      const t = world.nearestIntersection(playerPos.x, playerPos.z);
      let best = options[0], bestScore = Infinity;
      for (const o of options) {
        const ix = nx + o.x, iz = nz + o.z;
        const dist = Math.abs(GRID.ROADS[ix] - t.x) + Math.abs(GRID.ROADS[iz] - t.z);
        const straightBonus = (o.x === d.x && o.z === d.z) ? -8 : 0;
        const score = dist + straightBonus + (rng() - 0.5) * 4;
        if (score < bestScore) { bestScore = score; best = o; }
      }
      return best;
    }
    const total = options.reduce((s, o) => s + o.w, 0);
    let pick = rng() * total;
    for (const o of options) { pick -= o.w; if (pick <= 0) return o; }
    return options[0];
  }

  _advanceNode(world, playerPos, rng) {
    const ai = this.ai;
    const node = ai.node;
    const isChase = this.aiMode === 'chase';
    const chosen = this._chooseNextDir(ai, node.ix, node.iz, world, playerPos, isChase, rng);
    ai.dir = { x: chosen.x, z: chosen.z };
    // turn waypoint 7m along outgoing lane from the intersection
    const out = chosen.x !== 0
      ? { x: GRID.ROADS[node.ix] + chosen.x * 8, z: GRID.ROADS[node.iz] + chosen.x * GRID.LANE }
      : { x: GRID.ROADS[node.ix] - chosen.z * GRID.LANE, z: GRID.ROADS[node.iz] + chosen.z * 8 };
    ai.turn = out;
    ai.targetX = out.x;
    ai.targetZ = out.z;
    ai.phase = 'turn';
    ai.turnTime = 0;
  }

  _updateRouteTarget(dt, world, playerPos, rng) {
    const ai = this.ai;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const dx = ai.targetX - this.pos.x, dz = ai.targetZ - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const ahead = dx * fx + dz * fz; // > 0 : le point est devant la voiture
    ai.turnTime = (ai.turnTime || 0) + dt;
    if (ai.phase === 'edge') {
      // Point atteint ou dépassé : on passe au carrefour suivant (évite de tourner en rond).
      if (dist < 5.2 || (ahead < 0 && dist < 11)) {
        this._advanceNode(world, playerPos, rng);
      }
    } else if (ai.phase === 'turn') {
      // Point de sortie atteint, dépassé, ou trop de temps passé à tourner : on reprend la voie.
      if (dist < 4.2 || (ahead < 0 && dist < 13) || ai.turnTime > 3) {
        const next = { ix: ai.node.ix + ai.dir.x, iz: ai.node.iz + ai.dir.z };
        next.ix = clamp(next.ix, 0, 8); next.iz = clamp(next.iz, 0, 8);
        ai.node = next;
        ai.phase = 'edge';
        ai.turnTime = 0;
        this._setLaneTargetForNode(next, ai.dir);
      }
    }
  }

  /* ---------------- Driving inputs ---------------- */

  driveAI(dt, ctx) {
    if (this.wrecked || !this.ai) return;
    const { world, playerPos, cars, rng } = ctx;
    const ai = this.ai;
    const isChase = this.aiMode === 'chase';
    const distPlayer = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let targetX = ai.targetX, targetZ = ai.targetZ;
    let targetSpeed = isChase ? 28 : this.cruise;
    let throttle = 0, steer = 0, handbrake = false;

    // direct pursuit when close and visible
    if (isChase) {
      ai.refreshTimer -= dt;
      if (!ai.direct) {
        const los = distPlayer < 40 && world.hasLineOfSight(this.pos.x, this.pos.z, playerPos.x, playerPos.z);
        if (distPlayer < 15 || los) { ai.direct = true; ai.directTimer = 0; }
      } else {
        // stay direct; if very far, fall back to route
        if (distPlayer > 75) {
          ai.direct = false;
          const near = world.nearestIntersection(this.pos.x, this.pos.z);
          ai.phase = 'edge'; ai.node = { ix: near.ix, iz: near.iz };
          this._setLaneTargetForNode(ai.node, ai.dir);
        }
      }
      if (ai.direct) {
        targetX = playerPos.x; targetZ = playerPos.z;
        targetSpeed = distPlayer < 7 ? 0 : distPlayer < 14 ? 8 : 26;
      } else {
        this._updateRouteTarget(dt, world, playerPos, rng);
        targetX = ai.targetX; targetZ = ai.targetZ;
      }
    } else {
      this._updateRouteTarget(dt, world, playerPos, rng);
      targetX = ai.targetX; targetZ = ai.targetZ;
    }

    // Point visé : le waypoint, ou un point plus loin sur la voie s'il est trop proche.
    // Cela évite qu'une voiture tourne en rond autour d'un point situé dans son rayon de braquage.
    if (!(isChase && ai.direct)) {
      const tdx = ai.targetX - this.pos.x, tdz = ai.targetZ - this.pos.z;
      const td = Math.hypot(tdx, tdz);
      const look = 6.5 + Math.abs(this.speed) * 0.45;
      if (td < look) {
        targetX = ai.targetX + ai.dir.x * look;
        targetZ = ai.targetZ + ai.dir.z * look;
      } else {
        targetX = ai.targetX; targetZ = ai.targetZ;
      }
    }

    const desiredHeading = Math.atan2(targetX - this.pos.x, targetZ - this.pos.z);
    const diff = wrapAngle(desiredHeading - this.heading);
    steer = clamp(diff * 1.9, -1, 1);
    if (isChase && ai.direct && distPlayer < 9 && this.speed > 8) {
      handbrake = true;
    }
    if (Math.abs(diff) > 0.9) targetSpeed = Math.min(targetSpeed, 9);
    if (ai.phase === 'turn' && !ai.direct) targetSpeed = Math.min(targetSpeed, 7.5);

    // obstacle detection (cars ahead in our lane)
    let blocked = false;
    if (cars) {
      for (const other of cars) {
        if (other === this) continue;
        const ox = other.pos.x - this.pos.x, oz = other.pos.z - this.pos.z;
        const d = Math.hypot(ox, oz);
        if (d > 10.5 || d < 0.01) continue;
        const ahead = ox * fx + oz * fz;
        if (ahead < 1.2) continue;
        const lateral = Math.abs(ox * (-fz) + oz * fx);
        const limit = 2.15;
        if (lateral < limit && ahead / d > 0.7) {
          const safe = 2.2 + (other.length || 4.5) * 0.5 + Math.abs(this.speed) * 0.32;
          if (ahead < safe) { blocked = true; break; }
        }
      }
    }
    if (blocked && !(isChase && ai.direct && distPlayer < 12)) targetSpeed = 0;

    // stuck recovery
    ai.stuckTime = (Math.abs(this.speed) < 0.4 && (targetSpeed > 3 || blocked)) ? ai.stuckTime + dt : 0;
    if (ai.unstick > 0) {
      ai.unstick -= dt;
      throttle = -1; steer = -steer; handbrake = false;
    } else if (ai.stuckTime > 3.4) {
      ai.stuckTime = 0;
      ai.unstick = 1.35;
      throttle = -1; steer = -steer;
    } else {
      if (this.speed < targetSpeed - 0.8) throttle = 1;
      else if (this.speed > targetSpeed + 1.5) throttle = -1;
      else throttle = 0.15;
      if (targetSpeed === 0) {
        throttle = this.speed > 0.8 ? -1 : 0;
        if (Math.abs(this.speed) < 0.5) { throttle = 0; handbrake = true; }
      }
      if (Math.abs(this.speed) < 0.2 && targetSpeed === 0) throttle = 0;
    }
    this.drive(dt, { throttle, steer, handbrake });
  }

  drive(dt, input) {
    if (this.wrecked) {
      this.vx *= Math.exp(-3 * dt); this.vz *= Math.exp(-3 * dt);
      this.drifting = false; this.slip = 0;
      this._integrateOnly(dt);
      return;
    }
    const T = this.type;
    const throttle = clamp(input.throttle || 0, -1, 1);
    const steerIn = clamp(input.steer || 0, -1, 1);
    this.throttle = throttle;
    this.braking = false;
    this.handbrake = !!input.handbrake;
    const onRoad = this.world ? this.world.isOnRoad(this.pos.x, this.pos.z) : true;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const rx = -fz, rz = fx;
    let vLong = this.vx * fx + this.vz * fz;
    let vLat = this.vx * rx + this.vz * rz;
    const prevLong = vLong;

    // Pédale progressive : la puissance arrive en souplesse.
    const lagRate = Math.abs(throttle) > Math.abs(this.throttleLag) ? 3.4 : 8.0;
    this.throttleLag += clamp(throttle - this.throttleLag, -lagRate * dt, lagRate * dt);
    const thr = this.throttleLag;

    const surface = onRoad ? 1 : 0.6;
    const maxSpeed = T.maxSpeed * (onRoad ? 1 : 0.58);
    this.wheelspin = 0;

    // Moteur : couple fort à mi-régime, chute vers la vitesse max.
    if (thr > 0.01) {
      if (vLong < -0.7) { vLong += T.brake * thr * dt; this.braking = true; }
      else {
        const t = clamp(vLong / maxSpeed, 0, 1);
        const torque = Math.max(0, 1 - t * t * 0.9 - t * 0.06);
        // patinage des roues : trop de gaz sur l'herbe
        const spin = onRoad ? 0 : clamp(thr - 0.5, 0, 1) * 0.45;
        this.wheelspin = spin;
        vLong += T.accel * thr * torque * surface * (1 - spin) * dt;
      }
    } else if (thr < -0.01) {
      if (vLong > 0.7) { vLong -= T.brake * 0.68 * (-thr) * surface * dt; this.braking = true; }
      else if (vLong > -9.5) {
        const t = clamp(-vLong / 9.5, 0, 1);
        vLong = Math.max(-9.5, vLong + T.accel * 0.55 * thr * (1 - t * t * 0.9) * surface * dt);
      }
    }
    // frein moteur quand on relâche l'accélérateur
    if (Math.abs(thr) < 0.06 && !this.handbrake) {
      const eb = (0.9 + Math.abs(vLong) * 0.06) * dt;
      if (Math.abs(vLong) <= eb) vLong = 0; else vLong -= Math.sign(vLong) * eb;
    }
    // frein à main : bloque l'essieu arrière
    if (this.handbrake) {
      const dec = (onRoad ? 15 : 10) * dt;
      if (Math.abs(vLong) <= dec) vLong = 0; else vLong -= Math.sign(vLong) * dec;
      this.braking = true;
    }
    // résistance de l'air (v²) + roulement
    const roll = onRoad ? 0.15 : 0.55;
    vLong -= (vLong * Math.abs(vLong) * 0.0008 + vLong * roll) * dt;
    if (Math.abs(thr) < 0.02 && Math.abs(vLong) < 0.25) vLong = 0;

    // Adhérence latérale des pneus : le train arrière décroche au frein à main.
    const speedAbs = Math.abs(vLong);
    const gripBase = T.grip * surface;
    const grip = this.handbrake ? gripBase * 0.2 : gripBase;
    vLat *= Math.exp(-grip * dt);

    // Direction : angle max qui diminue avec la vitesse, retour au centre rapide.
    const steerLimit = (T.steerLock || 0.6) / (1 + speedAbs * 0.045);
    const targetSteer = steerIn * steerLimit * (this.handbrake ? 1.22 : 1);
    const steerRate = steerIn === 0 ? 9.5 : 6.5;
    this.steerAngle += clamp(targetSteer - this.steerAngle, -steerRate * dt, steerRate * dt);
    this.steerInput = steerIn;

    // Modèle bicyclette : lacet limité par l'adhérence latérale.
    let yawRate = (vLong * Math.tan(this.steerAngle) / T.wheelbase);
    if (this.handbrake) yawRate *= 1.45;
    const maxLat = (this.handbrake ? 24 : 15) * surface;
    const maxYaw = maxLat / Math.max(4, speedAbs);
    yawRate = clamp(yawRate, -maxYaw, maxYaw);
    if (speedAbs < 0.15) yawRate = 0;
    // sous-virage : trop de gaz en appui réduit légèrement le lacet
    if (!this.handbrake && thr > 0.75 && speedAbs > 12) yawRate *= 0.9;

    // recompose velocity in the old basis, then rotate the car
    this.vx = fx * vLong + rx * vLat;
    this.vz = fz * vLong + rz * vLat;
    this.heading += yawRate * dt;
    this.vLat = vLat;
    this.slip = Math.abs(vLat);
    this.drifting = this.slip > 3.2 && speedAbs > 4;
    this.lastAccel = (vLong - prevLong) / Math.max(dt, 0.001);

    this._integrateOnly(dt);
  }

  _integrateOnly(dt) {
    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;
    this._collideWorld();
    if (this.world) {
      const targetY = this.world.surfaceHeight(this.pos.x, this.pos.z);
      this.pos.y += (targetY - this.pos.y) * Math.min(1, dt * 10);
    }
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    this.speed = this.vx * fx + this.vz * fz;
  }

  _collideWorld() {
    if (!this.world) return;
    const L = this.length;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let impact = 0, nx = 0, nz = 0;
    for (const off of [-L * 0.3, 0, L * 0.3]) {
      const p = { x: this.pos.x + fx * off, z: this.pos.z + fz * off };
      const bx = p.x, bz = p.z;
      const res = this.world.resolveCircle(p, this.radius);
      if (!res.hit) continue;
      const dx = p.x - bx, dz = p.z - bz;
      this.pos.x += dx; this.pos.z += dz;
      const vn = this.vx * res.nx + this.vz * res.nz;
      if (vn < 0) {
        this.vx -= res.nx * vn * 1.22;
        this.vz -= res.nz * vn * 1.22;
        const imp = -vn;
        if (imp > impact) { impact = imp; nx = res.nx; nz = res.nz; }
      }
    }
    this.crashCooldown -= 1 / 60;
    if (impact > 3.0) {
      // friction along the wall
      this.vx *= 0.9; this.vz *= 0.9;
      if (this.crashCooldown <= 0) {
        const dmg = (impact - 2.2) * 1.25;
        this.health = Math.max(0, this.health - dmg);
        this.crashEvent = { strength: impact, nx, nz };
        this.crashCooldown = 0.35;
        if (this.health <= 0) this.wrecked = true;
      }
    }
  }

  /* ---------------- External collisions & damage ---------------- */

  getCircleCenters() {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const off = this.length * 0.24;
    const rr = this.width * 0.56;
    return [
      { x: this.pos.x + fx * off, z: this.pos.z + fz * off, r: rr },
      { x: this.pos.x - fx * off, z: this.pos.z - fz * off, r: rr },
    ];
  }

  applyDamage(amount) {
    if (this.wrecked) return;
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) this.wrecked = true;
  }

  repair() {
    this.health = 100; this.wrecked = false; this.exploded = false;
  }

  updateVisual(dt, night = 0, time = 0) {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
    // wheel spin and steering
    this.wheelSpin += (this.speed / this.type.wheelR + (this.wheelspin || 0) * 60) * dt;
    for (const w of this.wheels) {
      if (w.userData.front) w.rotation.y = this.steerAngle;
      w.rotation.x = this.wheelSpin;
    }
    // body roll & pitch
    const rollTarget = clamp(-this.vLat * 0.012 - this.steerInput * Math.abs(this.speed) * 0.0015, -0.095, 0.095);
    const pitchTarget = clamp(this.lastAccel * 0.0028, -0.045, 0.045);
    this.bodyGroup.rotation.z += (rollTarget - this.bodyGroup.rotation.z) * Math.min(1, dt * 7);
    this.bodyGroup.rotation.x += (pitchTarget - this.bodyGroup.rotation.x) * Math.min(1, dt * 6);
    if (this.wrecked) {
      this.bodyGroup.rotation.z *= 0.96;
      this.bodyGroup.position.y = -0.06;
    }
    // brake lights
    const brake = this.braking || this.handbrake;
    this.tailMat.emissiveIntensity = brake ? 3.2 : 0.55 + night * 0.9;
    // siren flashing
    if (this.sirenRedMat) {
      const active = this.aiMode === 'chase' || (this.isPolice && this.wantedSiren);
      this.sirenPhase += dt * 14;
      const s = Math.sin(this.sirenPhase);
      if (active) {
        const bright = 2.8;
        this.sirenRedMat.color.setRGB(s > 0 ? bright : 0.18, s > 0 ? 0.15 : 0.02, s > 0 ? 0.18 : 0.04);
        this.sirenBlueMat.color.setRGB(s <= 0 ? 0.15 : 0.03, s <= 0 ? 0.45 : 0.08, s <= 0 ? bright : 0.3);
      } else {
        this.sirenRedMat.color.setRGB(0.35, 0.05, 0.06);
        this.sirenBlueMat.color.setRGB(0.05, 0.14, 0.4);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
    });
    if (this.tailMat) this.tailMat.dispose();
    if (this.sirenRedMat) this.sirenRedMat.dispose();
    if (this.sirenBlueMat) this.sirenBlueMat.dispose();
  }
}

export function resolveCarCollisions(cars) {
  const events = [];
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    if (!a.group.visible) continue;
    const ca = a.getCircleCenters();
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      if (!b.group.visible) continue;
      const dx0 = a.pos.x - b.pos.x, dz0 = a.pos.z - b.pos.z;
      const rough = (a.length + b.length) * 0.62;
      if (dx0 * dx0 + dz0 * dz0 > rough * rough) continue;
      const cb = b.getCircleCenters();
      const ma = a.wrecked ? a.mass * 4 : a.mass;
      const mb = b.wrecked ? b.mass * 4 : b.mass;
      for (const c1 of ca) {
        for (const c2 of cb) {
          let dx = c1.x - c2.x, dz = c1.z - c2.z;
          const d2 = dx * dx + dz * dz;
          const rr = c1.r + c2.r;
          if (d2 >= rr * rr || d2 < 1e-7) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d, nz = dz / d;
          const overlap = rr - d;
          const totalInv = 1 / ma + 1 / mb;
          const aShare = (1 / ma) / totalInv;
          const bShare = (1 / mb) / totalInv;
          const pushA = a.wrecked ? 0 : aShare, pushB = b.wrecked ? 0 : bShare;
          a.pos.x += nx * overlap * pushA; a.pos.z += nz * overlap * pushA;
          b.pos.x -= nx * overlap * pushB; b.pos.z -= nz * overlap * pushB;
          const rvx = a.vx - b.vx, rvz = a.vz - b.vz;
          const vn = rvx * nx + rvz * nz;
          if (vn < 0) {
            const e = 0.25;
            const jImp = -(1 + e) * vn / totalInv;
            a.vx += (jImp / ma) * nx; a.vz += (jImp / ma) * nz;
            b.vx -= (jImp / mb) * nx; b.vz -= (jImp / mb) * nz;
            // slight tangential damping
            a.vx *= 0.985; a.vz *= 0.985; b.vx *= 0.985; b.vz *= 0.985;
            const strength = -vn;
            if (strength > 3.2) {
              const dmg = (strength - 2) * 0.9;
              a.applyDamage(dmg * (b.mass / (a.mass + b.mass)) * 1.5);
              b.applyDamage(dmg * (a.mass / (a.mass + b.mass)) * 1.5);
              events.push({ a, b, strength, x: (c1.x + c2.x) / 2, z: (c1.z + c2.z) / 2 });
            }
          }
        }
      }
    }
  }
  for (const c of cars) {
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
    c.speed = c.vx * fx + c.vz * fz;
  }
  return events;
}

export function trafficColor(rng = Math.random) {
  return CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)];
}

export { createGlowTexture };
