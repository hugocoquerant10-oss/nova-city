import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from './textures.js';

// Matériaux PBR : les personnages réagissent au soleil, au ciel et aux néons.
const personMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
// Player-only material: slight emissive lift so the skin stays readable in shade, at dusk and at night.
const playerMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, emissive: 0x161c22 });
const gunMaterial = new THREE.MeshLambertMaterial({ color: 0x1b1e23 });

function colorize(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function part(geo, color, x = 0, y = 0, z = 0, rot = null, scale = null) {
  let g = geo;
  if (scale) g.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    if (rot[0]) g.rotateX(rot[0]);
    if (rot[1]) g.rotateY(rot[1]);
    if (rot[2]) g.rotateZ(rot[2]);
  }
  g.translate(x, y, z);
  return colorize(g, color);
}

const HIP_Y = 0.89;

function buildLegGeo(o, side) {
  const parts = [];
  const outer = side === 'L' ? -1 : 1;
  parts.push(part(new THREE.CapsuleGeometry(0.098, 0.64, 4, 10), o.pants, 0, -0.43, 0));
  // ribbed ankle cuff
  if (o.cuff) parts.push(part(new THREE.CylinderGeometry(0.1, 0.097, 0.06, 10), o.cuff, 0, -0.765, 0));
  // shoe + sole
  parts.push(part(new THREE.BoxGeometry(0.195, 0.11, 0.33), o.shoes, 0, -0.84, 0.06));
  parts.push(part(new THREE.BoxGeometry(0.2, 0.035, 0.345), 0x1a1a1c, 0, -0.878, 0.06));
  // sneaker details: toe cap, heel tab, side stripe, lace panel
  if (o.sneakerAccent) {
    parts.push(part(new THREE.BoxGeometry(0.19, 0.075, 0.1), o.shoes, 0, -0.832, 0.215));
    parts.push(part(new THREE.BoxGeometry(0.15, 0.06, 0.045), o.sneakerAccent, 0, -0.815, -0.112));
    parts.push(part(new THREE.BoxGeometry(0.02, 0.05, 0.2), o.sneakerAccent, outer * 0.099, -0.84, 0.05));
    parts.push(part(new THREE.BoxGeometry(0.014, 0.07, 0.1), 0xcfc9bd, outer * 0.097, -0.79, 0.11));
  }
  // cargo pocket on the outer thigh
  if (o.cargo) {
    parts.push(part(new THREE.BoxGeometry(0.06, 0.21, 0.17), o.cargoPocket || o.pants, outer * 0.103, -0.37, 0.015));
    parts.push(part(new THREE.BoxGeometry(0.066, 0.045, 0.18), o.cuff || o.pants, outer * 0.105, -0.275, 0.015));
  }
  // knee seam
  if (o.kneePad) parts.push(part(new THREE.BoxGeometry(0.16, 0.17, 0.1), o.kneePad, 0, -0.44, 0.075));
  return mergeGeometries(parts, false);
}

function buildArmGeo(o, side) {
  const parts = [];
  const sign = side === 'L' ? -1 : 1;
  // puffy bomber shoulder
  parts.push(part(new THREE.SphereGeometry(0.105, 12, 9), o.sleeve || o.jacket, 0, -0.055, 0, null, [1.02, 0.92, 1.0]));
  parts.push(part(new THREE.CapsuleGeometry(0.085, 0.38, 4, 10), o.sleeve || o.jacket, 0, -0.3, 0));
  // ribbed cuff (+ thin accent stripe and elbow patch on the player)
  parts.push(part(new THREE.CylinderGeometry(0.09, 0.086, 0.075, 10), o.cuff || o.accent, 0, -0.49, 0));
  if (o.playerDetails) {
    parts.push(part(new THREE.CylinderGeometry(0.093, 0.093, 0.018, 10), o.accent, 0, -0.452, 0));
    parts.push(part(new THREE.BoxGeometry(0.115, 0.12, 0.05), o.sleeve || o.jacket, 0, -0.3, -0.07));
  }
  // glove / hand + thumb
  parts.push(part(new THREE.SphereGeometry(0.085, 10, 8), o.gloves || o.skin, 0, -0.6, 0.01, null, [0.92, 1.05, 1.0]));
  if (o.playerDetails) parts.push(part(new THREE.CapsuleGeometry(0.032, 0.05, 3, 6), o.gloves || o.skin, sign * 0.055, -0.585, 0.065, [0.5, 0, -sign * 0.55]));
  // wristwatch on the left arm
  if (o.watch && side === 'L') {
    parts.push(part(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 10), 0x14181d, 0, -0.42, 0));
    parts.push(part(new THREE.BoxGeometry(0.028, 0.055, 0.07), o.watch, sign * 0.094, -0.42, 0.01));
    parts.push(part(new THREE.BoxGeometry(0.034, 0.026, 0.038), 0x10151b, sign * 0.094, -0.42, 0.01));
  }
  return mergeGeometries(parts, false);
}

function buildTorsoGeo(o) {
  const parts = [];
  const wide = o.wide || 1;
  const det = !!o.playerDetails;
  // pelvis
  parts.push(part(new THREE.BoxGeometry(0.4 * wide, 0.2, 0.26), o.pants, 0, 0.04, 0));
  // tee hem peeking under the jacket
  if (o.teeHem) parts.push(part(new THREE.BoxGeometry(0.44 * wide, 0.075, 0.295), o.shirt || o.accent, 0, 0.07, 0));
  // ribbed jacket hem
  if (o.hem) parts.push(part(new THREE.BoxGeometry(0.5 * wide, 0.075, 0.34), o.hem, 0, 0.135, 0));
  // belt
  parts.push(part(new THREE.BoxGeometry(0.43 * wide, 0.06, 0.285), o.belt || 0x1b1d21, 0, 0.15, 0));
  parts.push(part(new THREE.BoxGeometry(0.075, 0.07, 0.03), 0xd7c06a, 0, 0.15, 0.148));
  // torso (capsule scaled)
  parts.push(part(new THREE.CapsuleGeometry(0.2, 0.34, 5, 12), o.jacket, 0, 0.37, 0, null, [1.35 * wide, 0.9, 0.84]));
  // chest shirt / zip
  parts.push(part(new THREE.BoxGeometry(0.11 * wide, 0.43, 0.035), o.shirt || o.accent, 0, 0.42, 0.168));
  if (o.vest) {
    parts.push(part(new THREE.BoxGeometry(0.47 * wide, 0.4, 0.05), o.vest, 0, 0.42, 0.155));
    parts.push(part(new THREE.BoxGeometry(0.34 * wide, 0.12, 0.06), o.vest, 0, 0.95, 0.14));
  } else if (det) {
    // zipper, zip pull, chest badge, slanted pocket zips
    parts.push(part(new THREE.BoxGeometry(0.022, 0.42, 0.02), 0xd7dbde, 0, 0.42, 0.19));
    parts.push(part(new THREE.BoxGeometry(0.05, 0.07, 0.03), o.accent, 0, 0.65, 0.176));
    parts.push(part(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 6), o.accent, 0.125, 0.56, 0.152, [Math.PI / 2, 0, 0]));
    parts.push(part(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 6), 0x161b21, 0.125, 0.56, 0.154, [Math.PI / 2, 0, 0]));
    for (const sx of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.075, 0.018, 0.02), 0x1a2228, sx * 0.125, 0.3, 0.156, [0, 0, sx * 0.5]));
  }
  // hood bunched behind the neck
  if (o.hood) {
    parts.push(part(new THREE.SphereGeometry(0.16, 12, 8), o.collar || o.jacket, 0, 0.71, -0.13, null, [1.25, 0.62, 0.9]));
    parts.push(part(new THREE.BoxGeometry(0.24, 0.065, 0.05), o.hem || o.jacket, 0, 0.72, -0.205));
  }
  if (o.backpack) {
    if (det) {
      // tech backpack: body, lid, handle, front pocket, reflective strips, buckles, bottle pocket, straps
      parts.push(part(new THREE.BoxGeometry(0.37, 0.44, 0.17), o.backpack, 0, 0.42, -0.245));
      parts.push(part(new THREE.BoxGeometry(0.33, 0.09, 0.17), o.backpack, 0, 0.66, -0.24));
      parts.push(part(new THREE.BoxGeometry(0.13, 0.035, 0.05), o.hem || o.backpack, 0, 0.718, -0.185));
      parts.push(part(new THREE.BoxGeometry(0.27, 0.21, 0.055), 0x151c24, 0, 0.335, -0.352));
      parts.push(part(new THREE.BoxGeometry(0.24, 0.022, 0.02), o.accent, 0, 0.428, -0.38));
      for (const yy of [0.47, 0.545]) parts.push(part(new THREE.BoxGeometry(0.285, 0.03, 0.012), o.accent, 0, yy, -0.334));
      for (const sx of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.045, 0.05, 0.02), 0x0e1318, sx * 0.11, 0.46, -0.342));
      parts.push(part(new THREE.BoxGeometry(0.06, 0.16, 0.11), 0x151c24, 0.205, 0.3, -0.24));
      for (const sx of [-1, 1]) {
        parts.push(part(new THREE.BoxGeometry(0.075, 0.2, 0.035), 0x141b22, sx * 0.155, 0.585, 0.172));
        parts.push(part(new THREE.BoxGeometry(0.075, 0.21, 0.035), 0x141b22, sx * 0.15, 0.35, 0.185));
        parts.push(part(new THREE.BoxGeometry(0.09, 0.04, 0.03), o.accent, sx * 0.152, 0.475, 0.2));
      }
    } else {
      parts.push(part(new THREE.BoxGeometry(0.37, 0.43, 0.17), o.backpack, 0, 0.42, -0.23));
      parts.push(part(new THREE.BoxGeometry(0.28, 0.14, 0.05), o.accent, 0, 0.35, -0.325));
      parts.push(part(new THREE.BoxGeometry(0.07, 0.34, 0.035), o.accent, -0.16, 0.46, 0.19));
      parts.push(part(new THREE.BoxGeometry(0.07, 0.34, 0.035), o.accent, 0.16, 0.46, 0.19));
    }
  }
  // collar
  parts.push(part(new THREE.CylinderGeometry(0.115, 0.14, 0.09, 10), o.collar || o.jacket, 0, 0.7, 0));
  // neck
  parts.push(part(new THREE.CylinderGeometry(0.066, 0.072, 0.11, 8), o.skin, 0, 0.73, 0));
  // head, jaw, ears
  parts.push(part(new THREE.SphereGeometry(0.152, 16, 12), o.skin, 0, 0.845, 0, null, [0.97, 1.08, 0.98]));
  parts.push(part(new THREE.SphereGeometry(0.092, 12, 9), o.skin, 0, 0.772, 0.04, null, [1.16, 0.86, 1.06]));
  parts.push(part(new THREE.SphereGeometry(0.036, 7, 6), o.skin, -0.148, 0.845, -0.005, null, [0.5, 1, 0.75]));
  parts.push(part(new THREE.SphereGeometry(0.036, 7, 6), o.skin, 0.148, 0.845, -0.005, null, [0.5, 1, 0.75]));
  // nose + bridge
  parts.push(part(new THREE.BoxGeometry(0.032, 0.056, 0.05), o.nose || o.skin, 0, 0.822, 0.152));
  parts.push(part(new THREE.BoxGeometry(0.026, 0.05, 0.035), o.nose || o.skin, 0, 0.85, 0.142));
  // eyes (white + pupil) and brows
  for (const sx of [-1, 1]) {
    parts.push(part(new THREE.BoxGeometry(0.05, 0.032, 0.016), 0xe9e3d6, sx * 0.058, 0.868, 0.139));
    parts.push(part(new THREE.BoxGeometry(0.022, 0.026, 0.02), 0x161311, sx * 0.054, 0.867, 0.143));
    parts.push(part(new THREE.BoxGeometry(0.056, 0.014, 0.022), o.hair, sx * 0.058, 0.9, 0.139, [0, 0, sx * 0.1]));
  }
  // mouth + lower lip
  parts.push(part(new THREE.BoxGeometry(0.058, 0.013, 0.022), 0x6e4038, 0, 0.775, 0.143));
  parts.push(part(new THREE.BoxGeometry(0.04, 0.01, 0.018), 0xa56a5e, 0, 0.764, 0.145));
  // hair / hat
  if (o.hat) {
    // hair under the cap + sideburns
    parts.push(part(new THREE.BoxGeometry(0.25, 0.09, 0.06), o.hair, 0, 0.88, -0.115));
    for (const sx of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.02, 0.075, 0.075), o.hair, sx * 0.137, 0.875, 0.015));
    // cap crown, button, curved brim
    parts.push(part(new THREE.CylinderGeometry(0.152, 0.166, 0.1, 16), o.hat.color, 0, 0.972, -0.006));
    parts.push(part(new THREE.SphereGeometry(0.02, 8, 6), o.hat.color, 0, 1.026, -0.006));
    parts.push(part(new THREE.BoxGeometry(0.245, 0.022, 0.17), o.hat.color, 0, 0.93, 0.165, [-0.12, 0, 0]));
    parts.push(part(new THREE.BoxGeometry(0.25, 0.035, 0.07), o.hat.color, 0, 0.925, 0.085));
    // front accent band, back strap, badge
    parts.push(part(new THREE.BoxGeometry(0.2, 0.055, 0.03), o.hat.accent || o.accent, 0, 0.972, 0.152));
    parts.push(part(new THREE.BoxGeometry(0.11, 0.034, 0.025), o.hat.color, 0, 0.94, -0.16));
    if (o.hat.badge) {
      parts.push(part(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 6), o.hat.badge, 0, 0.975, 0.172, [Math.PI / 2, 0, 0]));
      parts.push(part(new THREE.CylinderGeometry(0.018, 0.018, 0.028, 6), 0x161b21, 0, 0.975, 0.174, [Math.PI / 2, 0, 0]));
    }
  } else {
    parts.push(part(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), o.hair, 0, 0.85, -0.005));
    // fringe
    parts.push(part(new THREE.BoxGeometry(0.2, 0.045, 0.05), o.hair, 0.03, 0.925, 0.1, [0.15, 0, -0.18]));
    if (o.longHair) {
      parts.push(part(new THREE.CapsuleGeometry(0.12, 0.18, 4, 8), o.hair, 0, 0.72, -0.11, null, [1.3, 1, 0.7]));
    }
  }
  return mergeGeometries(parts, false);
}

function buildGunGeo() {
  const parts = [];
  parts.push(colorize(new THREE.BoxGeometry(0.052, 0.3, 0.075).translate(0, -0.77, 0.04), 0x20242a));
  parts.push(colorize(new THREE.BoxGeometry(0.045, 0.15, 0.085).translate(0, -0.64, 0.09), 0x15171b));
  parts.push(colorize(new THREE.BoxGeometry(0.032, 0.1, 0.065).translate(0, -0.64, 0.035), 0x2b3038));
  return mergeGeometries(parts, false);
}

const gunGeoCache = { geo: null };

export class Humanoid {
  constructor(opts = {}) {
    this.o = opts;
    this.scale = opts.scale ?? 0.95;
    this.root = new THREE.Group();
    this.root.scale.setScalar(this.scale);
    this.phase = Math.random() * Math.PI * 2;
    this.aimRecoil = 0;

    const legGeoL = buildLegGeo(opts, 'L');
    const legGeoR = buildLegGeo(opts, 'R');
    const armGeoL = buildArmGeo(opts, 'L');
    const armGeoR = buildArmGeo(opts, 'R');
    const torsoGeo = buildTorsoGeo(opts);
    const bodyMat = opts.lit ? playerMaterial : personMaterial;

    this.legL = new THREE.Group();
    this.legL.position.set(-0.13, HIP_Y, 0);
    this.legR = new THREE.Group();
    this.legR.position.set(0.13, HIP_Y, 0);
    const legLMesh = new THREE.Mesh(legGeoL, bodyMat);
    const legRMesh = new THREE.Mesh(legGeoR, bodyMat);
    this.legL.add(legLMesh); this.legR.add(legRMesh);

    this.torso = new THREE.Group();
    this.torso.position.set(0, HIP_Y, 0);
    const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
    torsoMesh.castShadow = true;
    this.torso.add(torsoMesh);

    this.armL = new THREE.Group();
    this.armL.position.set(-0.32, 0.59, 0);
    this.armR = new THREE.Group();
    this.armR.position.set(0.32, 0.59, 0);
    const armLMesh = new THREE.Mesh(armGeoL, bodyMat);
    const armRMesh = new THREE.Mesh(armGeoR, bodyMat);
    this.armL.add(armLMesh); this.armR.add(armRMesh);

    if (opts.gun) {
      if (!gunGeoCache.geo) gunGeoCache.geo = buildGunGeo();
      this.gunMesh = new THREE.Mesh(gunGeoCache.geo, gunMaterial);
      this.gunMesh.position.set(0, -0.58, 0.05);
      this.armR.add(this.gunMesh);
      this.hasGun = true;
    }

    this.torso.add(this.armL, this.armR);
    this.root.add(this.legL, this.legR, this.torso);
  }

  setGunVisible(v) {
    if (this.gunMesh) this.gunMesh.visible = v;
  }

  animate(dt, moveSpeed = 0, opts = {}) {
    const aiming = !!opts.aim;
    const running = moveSpeed > 4.4;
    const moving = moveSpeed > 0.15;
    const cadence = running ? 10.4 : 7.4;
    if (moving) this.phase += dt * cadence * Math.max(0.55, Math.min(1.45, moveSpeed / 3.2));
    const t = this.phase;
    const amp = moving ? Math.min(0.92, 0.3 + moveSpeed * 0.105) : 0;
    const k = Math.min(1, dt * 12);

    let legLx = Math.sin(t) * amp;
    let legRx = -Math.sin(t) * amp;
    let armLx = -Math.sin(t) * amp * 0.75;
    let armRx = Math.sin(t) * amp * 0.75;
    let armLz = 0.045, armRz = -0.045;
    let lean = moving ? Math.min(0.16, moveSpeed * 0.022) : 0.0;
    if (aiming) {
      const aimPitch = opts.aimPitch || 0;
      this.aimRecoil = Math.max(0, (this.aimRecoil || 0) - dt * 7);
      armRx = -Math.PI / 2 + aimPitch - this.aimRecoil * 0.25;
      armRz = -0.1;
      armLx = -1.22 + aimPitch;
      armLz = 0.5;
      legLx *= 0.65; legRx *= 0.65;
      lean = 0.035;
    }
    this.legL.rotation.x += (legLx - this.legL.rotation.x) * k;
    this.legR.rotation.x += (legRx - this.legR.rotation.x) * k;
    this.armL.rotation.x += (armLx - this.armL.rotation.x) * k;
    this.armR.rotation.x += (armRx - this.armR.rotation.x) * k;
    this.armL.rotation.z += (armLz - this.armL.rotation.z) * k;
    this.armR.rotation.z += (armRz - this.armR.rotation.z) * k;
    this.torso.rotation.x += (lean - this.torso.rotation.x) * k;
    // subtle step bob and breathing
    const bob = moving ? Math.abs(Math.sin(t)) * (running ? 0.045 : 0.028) : Math.sin(performance.now() * 0.0018 + this.phase) * 0.006;
    this.torso.position.y = HIP_Y + bob;
    this.torso.rotation.z = moving ? Math.sin(t) * 0.025 : 0;
  }

  recoil() {
    this.aimRecoil = 1;
  }

  dispose() {
    this.root.traverse((o) => { if (o.geometry && o.geometry !== gunGeoCache.geo) o.geometry.dispose(); });
  }
}

/* ------------------------------------------------------------------ */
/* Outfits                                                             */
/* ------------------------------------------------------------------ */

export const OUTFITS = {
  player: {
    skin: 0xd39b74, nose: 0xb9825d, hair: 0x211913, jacket: 0x3d5b70, sleeve: 0x30495c, shirt: 0xf3ede0, accent: 0xff9233,
    pants: 0x2e3d4c, cargoPocket: 0x3a4c5e, cuff: 0x24323f, shoes: 0xf3efe5, backpack: 0x273643, collar: 0x2c4558,
    hat: { color: 0x24323f, accent: 0xff9233, badge: 0xff9233 }, gloves: 0x263039, wide: 1.04,
    teeHem: true, hem: 0x24323f, hood: true, cargo: true, watch: 0xff9233, sneakerAccent: 0xff9233, playerDetails: true,
  },
  police: {
    skin: 0xb9805c, nose: 0xa9714f, hair: 0x17130f, jacket: 0x1b2c55, shirt: 0x243a6b, accent: 0xf2c14e,
    pants: 0x121a2d, shoes: 0x0e1015, belt: 0x0d1017, vest: 0x101a30, collar: 0x152346,
    hat: { color: 0x15233f, accent: 0xf2c14e, badge: 0xffd75e }, gloves: 0x181b21, wide: 1.03,
  },
  target: {
    skin: 0xc49174, nose: 0xb48063, hair: 0x2a231e, jacket: 0x5e2126, shirt: 0x18191d, accent: 0xd7b36a,
    pants: 0x1a1c22, shoes: 0x0c0d10, collar: 0xf0e9d8, wide: 1.08,
  },
  guard: {
    skin: 0x9d7051, nose: 0x8d6347, hair: 0x141210, jacket: 0x272c33, shirt: 0x101216, accent: 0xb43838,
    pants: 0x171a1f, shoes: 0x0c0d0f, vest: 0x191d23, collar: 0x15181d, wide: 1.05,
  },
};

const JACKETS = [0x2f4d6b, 0x7b3030, 0x3d6250, 0x8c6a3f, 0x4e3c61, 0xb04a3a, 0x2e333b, 0xc9bda5, 0x3b6a7a, 0x6b7a3a, 0x90466a];
const PANTS = [0x222831, 0x2f3a4c, 0x1c1e22, 0x4b4137, 0x343a40, 0x384c5c];
const SKINS = [0xe0b391, 0xc99675, 0xad7753, 0x8a5a3c, 0x6b442e, 0xf0c6a6];
const HAIRS = [0x1a1512, 0x2e2118, 0x4a3020, 0x7a5a32, 0x9a8a76, 0x3b3b3d, 0x5a2a1e];
const SHIRTS = [0xe2ddd2, 0x1c2026, 0xa83b3b, 0x3c6b8f, 0xd8b35a, 0x4c8a6a];
const SHOES = [0xe5e1d8, 0x1a1c20, 0x6b4a35, 0xcc4a3a, 0x353b45];

export function randomCivilOutfit(rng = Math.random) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const hatChance = rng();
  return {
    skin: pick(SKINS), hair: pick(HAIRS), jacket: pick(JACKETS), shirt: pick(SHIRTS), accent: pick(JACKETS),
    pants: pick(PANTS), shoes: pick(SHOES), wide: 0.94 + rng() * 0.16,
    longHair: rng() < 0.32,
    hat: hatChance < 0.22 ? { color: pick(JACKETS), accent: pick(SHIRTS) } : null,
    backpack: rng() < 0.18 ? pick(SHIRTS) : null,
    scale: 0.9 + rng() * 0.12,
    gloves: null,
  };
}

/* ------------------------------------------------------------------ */
/* Pedestrians, cops, targets                                          */
/* ------------------------------------------------------------------ */

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ped {
  constructor(scene, world, opts = {}) {
    this.scene = scene;
    this.world = world;
    this.role = opts.role || 'civil'; // civil | cop | target | guard
    this.outfit = opts.outfit || randomCivilOutfit();
    this.pos = new THREE.Vector3(opts.x ?? 0, 0, opts.z ?? 0);
    this.pos.y = world.surfaceHeight(this.pos.x, this.pos.z);
    this.spawn = { x: this.pos.x, z: this.pos.z, heading: opts.heading ?? 0 };
    this.heading = opts.heading ?? Math.random() * Math.PI * 2;
    this.baseScale = this.outfit.scale ?? 0.95;
    this.human = new Humanoid({ ...this.outfit, gun: opts.gun ?? (this.role !== 'civil'), scale: this.baseScale });
    this.human.root.position.copy(this.pos);
    scene.add(this.human.root);

    this.health = opts.health ?? (this.role === 'civil' ? 45 : this.role === 'cop' ? 90 : this.role === 'target' ? 170 : 85);
    this.maxHealth = this.health;
    this.state = opts.state || (this.role === 'civil' ? (opts.route ? 'walk' : 'idle') : 'idle');
    this.idleHeading = opts.heading ?? this.heading;
    this.route = opts.route || null;
    this.routeIdx = opts.routeIdx ?? 0;
    this.routeDir = opts.routeDir ?? 1;
    this.walkSpeed = opts.walkSpeed ?? (1.15 + Math.random() * 0.55);
    this.speed = 0;
    this.fleeTimer = 0;
    this.threat = null;
    this.hostile = false;
    this.alerted = false;
    this.deadTimer = 0;
    this.fall = 0;
    this.hitFlash = 0;
    this.aiming = false;
    this.shootTimer = 0.6 + Math.random() * 1.0;
    this.target = null;
    this.onShoot = null;
    this.onDeath = null;
    this.onKnock = null;
    this.aimPitch = 0;
    this.stuckTime = 0;
    this.avoidSign = 0;
    this.avoidTimer = 0;
    this.isStoryTarget = false;
    this.human.setGunVisible(false);
    this.updateTransform(0, 0);
  }

  get isDead() { return this.state === 'dead'; }

  alert(threatX, threatZ) {
    if (this.isDead) return;
    if (this.role === 'civil') {
      if (this.state !== 'flee') {
        this.threat = { x: threatX, z: threatZ };
        this.state = 'flee';
        this.fleeTimer = 6.5 + Math.random() * 2.5;
      } else {
        this.threat = { x: threatX, z: threatZ };
        this.fleeTimer = Math.max(this.fleeTimer, 5.5);
      }
    } else if (this.role === 'cop' || this.role === 'guard' || this.role === 'target') {
      this.hostile = true;
      this.alerted = true;
      if (this.state === 'idle') this.state = 'chase';
    }
  }

  fleeFrom(x, z, time = 7) {
    if (this.role === 'civil') this.alert(x, z);
    else if (!this.isDead) { this.hostile = true; this.alerted = true; if (this.state === 'idle') this.state = 'chase'; }
    this.fleeTimer = Math.max(this.fleeTimer, time);
  }

  takeDamage(amount, dirX = 0, dirZ = 0) {
    if (this.isDead) return { died: false, damage: 0 };
    const prev = this.health;
    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 0.18;
    this.fleeFrom(0, 0, 8);
    if (this.role === 'civil') { this.state = 'flee'; this.threat = null; this.fleeDir = { x: dirX, z: dirZ }; }
    if (this.health <= 0) {
      this.die(dirX, dirZ);
      return { died: true, damage: prev };
    }
    return { died: false, damage: prev - this.health };
  }

  die(dirX = 0, dirZ = 0) {
    if (this.isDead) return;
    this.health = 0;
    this.state = 'dead';
    this.deadTimer = 0;
    this.fall = 0;
    this.aiming = false;
    this.human.setGunVisible(false);
    // face fall away from impact
    if (Math.abs(dirX) + Math.abs(dirZ) > 0.01) this.fallHeading = Math.atan2(dirX, dirZ);
    else this.fallHeading = this.heading + Math.PI;
    if (this.onDeath) this.onDeath(this);
  }

  knockDown(dirX, dirZ, force = 1) {
    if (this.isDead) return;
    this.die(dirX, dirZ);
    this.knockForce = force;
    if (this.onKnock) this.onKnock(this, dirX, dirZ, force);
  }

  update(dt, ctx) {
    if (this.isDead) {
      this.fall = Math.min(1, this.fall + dt * 4.2);
      this.deadTimer += dt;
      const gy = this.world.surfaceHeight(this.pos.x, this.pos.z);
      // lying flat, shifted along fall direction
      this.human.root.rotation.set(-Math.PI / 2 * this.fall, this.fallHeading, 0, 'YXZ');
      this.human.root.position.set(this.pos.x, gy + 0.22 * this.fall, this.pos.z);
      this.human.animate(dt, 0, {});
      return;
    }

    this.shootTimer -= dt;
    this.avoidTimer -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    let desiredHeading = this.heading;
    let targetSpeed = 0;
    let aiming = false;
    this.aimPitch = 0;
    const px = ctx.playerPos.x, pz = ctx.playerPos.z;
    const dxp = px - this.pos.x, dzp = pz - this.pos.z;
    const distP = Math.hypot(dxp, dzp);

    if (this.role === 'civil') {
      this.hostile = false;
      if (this.state === 'flee') {
        this.fleeTimer -= dt;
        let dx, dz;
        if (this.threat) {
          dx = this.pos.x - this.threat.x; dz = this.pos.z - this.threat.z;
          const d = Math.hypot(dx, dz) || 1;
          // add a tangential component so they don't all run in a straight line
          const nx = dx / d, nz = dz / d;
          dx = nx - nz * 0.45 * this.routeDir;
          dz = nz + nx * 0.45 * this.routeDir;
        } else if (this.fleeDir) {
          dx = this.fleeDir.x; dz = this.fleeDir.z;
          if (Math.hypot(dx, dz) < 0.1) { dx = Math.sin(this.heading + Math.PI); dz = Math.cos(this.heading + Math.PI); }
        } else { dx = dxp; dz = dzp; }
        desiredHeading = Math.atan2(dx, dz);
        targetSpeed = 5.0;
        if (this.fleeTimer <= 0) { this.state = 'walk'; this.threat = null; this.fleeDir = null; }
      } else if (this.route && this.route.length > 1) {
        this.state = 'walk';
        const wp = this.route[this.routeIdx];
        const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.7) {
          this.routeIdx += this.routeDir;
          if (this.routeIdx >= this.route.length) this.routeIdx = 0;
          if (this.routeIdx < 0) this.routeIdx = this.route.length - 1;
        } else {
          desiredHeading = Math.atan2(dx, dz);
          targetSpeed = this.walkSpeed;
        }
      } else if (this.route && this.route.length === 1) {
        const wp = this.route[0];
        const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6) { desiredHeading = Math.atan2(dx, dz); targetSpeed = this.walkSpeed; }
        else { this.state = 'idle'; this.idleHeading = this.heading; }
      } else {
        this.state = 'idle';
        if (this.idleHeading !== undefined) desiredHeading = this.idleHeading;
      }
    } else {
      // cops, target, guards
      if (this.role === 'cop') {
        if (ctx.wanted <= 0) { this.hostile = false; this.alerted = false; }
        else { this.hostile = true; this.alerted = true; }
        if (ctx.wanted > 0 && !this.alerted) this.hostile = true;
      }
      const active = this.hostile && this.alerted;
      if (!active || distP > 110) {
        targetSpeed = 0;
        aiming = false;
        if (this.idleHeading !== undefined) desiredHeading = this.idleHeading;
      } else {
        const los = distP < 30 && this.world.hasLineOfSight(this.pos.x, this.pos.z, px, pz);
        const desiredRange = this.role === 'cop' ? 12 : this.role === 'target' ? 10 : 11;
        aiming = los && distP < 26;
        const shoulderX = -dzp / (distP || 1) * 1.2;
        const shoulderZ = dxp / (distP || 1) * 1.2;
        const tx = px + shoulderX + dxp / (distP || 1) * (aiming ? -desiredRange * 0.55 : 0);
        const tz = pz + shoulderZ + dzp / (distP || 1) * (aiming ? -desiredRange * 0.55 : 0);
        if (!(aiming && distP < desiredRange + 2)) {
          desiredHeading = Math.atan2(tx - this.pos.x, tz - this.pos.z);
          targetSpeed = this.role === 'cop' ? 5.1 : this.role === 'target' ? 4.3 : 4.7;
          if (aiming) targetSpeed = Math.min(targetSpeed, 2.6);
        } else {
          desiredHeading = Math.atan2(dxp, dzp);
          targetSpeed = 0;
        }
        if (aiming) {
          this.aimPitch = Math.atan2((ctx.playerAimY ?? 1.2) - (this.pos.y + 1.35), Math.max(1, distP)) * 0.9;
        }
        if (aiming && this.shootTimer <= 0 && distP < 28) {
          this.shootTimer = (this.role === 'cop' ? 0.95 : 1.05) + Math.random() * 0.55;
          if (this.onShoot) this.onShoot(this, distP);
        }
      }
    }

    // movement integration
    const turnRate = 9.5;
    const dh = wrapAngle(desiredHeading - this.heading);
    this.heading += clamp(dh, -turnRate * dt, turnRate * dt);
    const speedTarget = targetSpeed * (Math.abs(dh) > 1.4 ? 0.35 : 1);
    this.speed += (speedTarget - this.speed) * Math.min(1, dt * 8);
    if (this.speed > 0.05) {
      const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
      let mvx = fx, mvz = fz;
      // unstick: slide sideways around obstacles for a moment
      if (this.avoidTimer > 0) {
        const s = this.avoidSign || 1;
        mvx += fz * s * 0.85; mvz += -fx * s * 0.85;
        const ml = Math.hypot(mvx, mvz) || 1;
        mvx /= ml; mvz /= ml;
      }
      this.pos.x += mvx * this.speed * dt;
      this.pos.z += mvz * this.speed * dt;
      const p = { x: this.pos.x, z: this.pos.z };
      const res = this.world.resolveCircle(p, 0.36);
      if (res.hit) {
        this.pos.x = p.x; this.pos.z = p.z;
        this.stuckTime += dt;
        if (this.stuckTime > 0.35 && this.avoidTimer <= 0) {
          this.avoidSign = ((this.avoidSign || 1) * -1) || 1;
          this.avoidTimer = 0.85;
          this.stuckTime = 0;
        }
      } else {
        this.stuckTime = Math.max(0, this.stuckTime - dt);
      }
    }
    const gy = this.world.surfaceHeight(this.pos.x, this.pos.z);
    this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 12);
    this.aiming = aiming;
    this.human.animate(dt, this.speed, { aim: aiming, aimPitch: this.aimPitch });
    this.updateTransform(dt, 0);
  }

  updateTransform() {
    this.human.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.human.root.rotation.set(0, this.heading, 0, 'YXZ');
  }

  aimTo(x, y, z, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const desired = Math.atan2(dx, dz);
    const dh = wrapAngle(desired - this.heading);
    this.heading += clamp(dh, -14 * dt, 14 * dt);
    this.aiming = true;
    this.aimPitch = Math.atan2(y - (this.pos.y + 1.38), Math.hypot(dx, dz)) * 0.85;
    this.speed = 0;
    this.human.animate(dt, 0, { aim: true, aimPitch: this.aimPitch });
    this.updateTransform(dt, 0);
  }

  dispose() {
    this.scene.remove(this.human.root);
    this.human.dispose();
  }
}

export function makeCivilianRoute(blockCx, blockCz, rng = Math.random) {
  const off = 26.55;
  const dir = rng() > 0.5 ? 1 : -1;
  const corners = [
    { x: blockCx - off, z: blockCz - off },
    { x: blockCx + off, z: blockCz - off },
    { x: blockCx + off, z: blockCz + off },
    { x: blockCx - off, z: blockCz + off },
  ];
  const start = Math.floor(rng() * 4);
  const route = [];
  for (let k = 0; k < 4; k++) route.push(corners[(start + k * dir + 8) % 4]);
  return { route, routeIdx: 0, routeDir: 1 };
}
