import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from './textures.js';
import { getWeaponGeo, weaponMaterial } from './weapons.js';

// Matériaux PBR : les personnages réagissent au soleil, au ciel et aux néons.
const personMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
// Player-only material: slight emissive lift so the skin stays readable in shade, at dusk and at night.
const playerMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, emissive: 0x161c22 });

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
  // short / bermuda : la peau remplace le pantalon sur le bas de la jambe
  parts.push(part(new THREE.CapsuleGeometry(0.098, 0.64, 4, 10), o.shorts ? o.skin : o.pants, 0, -0.43, 0));
  if (o.shorts) {
    parts.push(part(new THREE.CapsuleGeometry(0.104, 0.24, 4, 10), o.pants, 0, -0.27, 0));
    parts.push(part(new THREE.CylinderGeometry(0.106, 0.103, 0.05, 10), o.shortsCuff || o.pants, 0, -0.39, 0));
  }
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
  if (o.shortSleeve) {
    // manches courtes : l'avant-bras est à découvert
    parts.push(part(new THREE.CapsuleGeometry(0.082, 0.36, 4, 10), o.skin, 0, -0.32, 0));
    parts.push(part(new THREE.CapsuleGeometry(0.094, 0.15, 4, 10), o.sleeve || o.jacket, 0, -0.18, 0));
    parts.push(part(new THREE.CylinderGeometry(0.096, 0.092, 0.035, 10), o.cuff || o.accent, 0, -0.27, 0));
  } else {
    parts.push(part(new THREE.CapsuleGeometry(0.085, 0.38, 4, 10), o.sleeve || o.jacket, 0, -0.3, 0));
    // ribbed cuff (+ thin accent stripe and elbow patch on the player)
    parts.push(part(new THREE.CylinderGeometry(0.09, 0.086, 0.075, 10), o.cuff || o.accent, 0, -0.49, 0));
  }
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
  // accessoires portés à la main (main droite seulement)
  if (o.briefcase && side === 'R') {
    parts.push(part(new THREE.BoxGeometry(0.32, 0.24, 0.09), o.briefcase, 0.02, -0.86, 0.02));
    parts.push(part(new THREE.BoxGeometry(0.13, 0.03, 0.03), 0x1b1d20, 0.02, -0.735, 0.02));
    parts.push(part(new THREE.BoxGeometry(0.06, 0.03, 0.02), 0xd7c06a, 0.02, -0.8, 0.07));
  }
  if (o.handBag && side === 'R') {
    parts.push(part(new THREE.BoxGeometry(0.1, 0.28, 0.3), o.handBag, 0.03, -0.84, 0.02));
    parts.push(part(new THREE.BoxGeometry(0.025, 0.2, 0.025), 0x2a2220, 0.03, -0.68, 0.02));
    parts.push(part(new THREE.BoxGeometry(0.11, 0.04, 0.31), o.handBagTrim || 0x1b1b1e, 0.03, -0.76, 0.02));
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
  // jupe / pans de manteau : change la silhouette
  if (o.skirt) {
    parts.push(part(new THREE.CylinderGeometry(0.225 * wide, 0.3 * wide, 0.44, 10), o.skirt, 0, -0.18, 0, null, [1, 1, 0.76]));
    parts.push(part(new THREE.CylinderGeometry(0.23 * wide, 0.232 * wide, 0.055, 10), o.skirtCuff || o.skirt, 0, 0.02, 0, null, [1, 1, 0.76]));
  }
  if (o.coatTail) {
    parts.push(part(new THREE.CylinderGeometry(0.235 * wide, 0.305 * wide, 0.52, 10), o.coatTail, 0, -0.2, -0.01, null, [1, 1, 0.78]));
    parts.push(part(new THREE.CylinderGeometry(0.24 * wide, 0.24 * wide, 0.05, 10), o.coatTailHem || o.coatTail, 0, 0.02, -0.01, null, [1, 1, 0.78]));
  }
  if (o.apron) {
    parts.push(part(new THREE.BoxGeometry(0.32 * wide, 0.6, 0.03), o.apron, 0, 0.3, 0.205));
    parts.push(part(new THREE.BoxGeometry(0.3 * wide, 0.06, 0.035), o.apronTrim || o.apron, 0, 0.57, 0.205));
  }
  if (o.scarf) {
    parts.push(part(new THREE.CylinderGeometry(0.148, 0.172, 0.12, 12), o.scarf, 0, 0.72, 0.004));
    parts.push(part(new THREE.BoxGeometry(0.11, 0.32, 0.05), o.scarf, 0.075, 0.54, 0.182, [0.08, 0, 0.06]));
  }
  if (o.vest && o.vestStripes) {
    for (const yy of [0.32, 0.5]) {
      parts.push(part(new THREE.BoxGeometry(0.42 * wide, 0.045, 0.012), o.vestStripes, 0, yy, 0.187));
      parts.push(part(new THREE.BoxGeometry(0.42 * wide, 0.045, 0.012), o.vestStripes, 0, yy, -0.187));
    }
  }
  if (o.bagStrap) {
    // sac en bandoulière : courroie qui barre le torse + sac à la hanche
    parts.push(part(new THREE.BoxGeometry(0.055, 0.72, 0.022), o.bagStrap, 0.0, 0.4, 0.176, [0, 0, 0.46]));
    parts.push(part(new THREE.BoxGeometry(0.055, 0.72, 0.022), o.bagStrap, 0.0, 0.4, -0.178, [0, 0, -0.46]));
    parts.push(part(new THREE.BoxGeometry(0.13, 0.26, 0.32), o.bagColor || o.bagStrap, 0.3 * wide, 0.0, 0.03));
    parts.push(part(new THREE.BoxGeometry(0.14, 0.06, 0.33), o.bagStrap, 0.3 * wide, 0.09, 0.03));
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
  if (o.sunglasses) {
    for (const sx of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.078, 0.05, 0.02), 0x0d0e11, sx * 0.062, 0.868, 0.152));
    parts.push(part(new THREE.BoxGeometry(0.032, 0.014, 0.022), 0x0d0e11, 0, 0.876, 0.152));
    for (const sx of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.014, 0.016, 0.17), 0x0d0e11, sx * 0.142, 0.87, 0.075));
  }
  if (o.headband) parts.push(part(new THREE.CylinderGeometry(0.168, 0.162, 0.038, 14), o.headband, 0, 0.908, -0.005));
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
    if (o.beanie) {
      // bonnet en laine avec rebord roulé et pompon
      parts.push(part(new THREE.SphereGeometry(0.166, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), o.beanie, 0, 0.885, -0.005));
      parts.push(part(new THREE.CylinderGeometry(0.174, 0.176, 0.075, 14), o.beanieCuff || o.beanie, 0, 0.888, -0.005));
      if (o.beaniePom) parts.push(part(new THREE.SphereGeometry(0.052, 8, 6), o.beaniePom, 0, 1.075, -0.005));
    }
  }
  return mergeGeometries(parts, false);
}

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
      this.weaponId = opts.weapon || 'pistol';
      this.gunMesh = new THREE.Mesh(getWeaponGeo(this.weaponId), weaponMaterial);
      this.gunMesh.position.set(0, -0.58, 0.05);
      this.gunMesh.castShadow = true;
      this.armR.add(this.gunMesh);
      this.hasGun = true;
    }

    this.torso.add(this.armL, this.armR);
    this.root.add(this.legL, this.legR, this.torso);
  }

  setGunVisible(v) {
    if (this.gunMesh) this.gunMesh.visible = v;
  }

  setWeapon(id) {
    if (!this.gunMesh || !id) return;
    if (id === this.weaponId) return;
    this.weaponId = id;
    this.gunMesh.geometry = getWeaponGeo(id);
  }

  animate(dt, moveSpeed = 0, opts = {}) {
    const aiming = !!opts.aim;
    const running = moveSpeed > 2.75;
    const moving = moveSpeed > 0.15;
    const cadence = running ? 11.4 : 7.4;
    if (moving) this.phase += dt * cadence * Math.max(0.55, Math.min(1.45, moveSpeed / 3.2));
    const t = this.phase;
    const amp = moving ? Math.min(running ? 1.0 : 0.8, 0.26 + moveSpeed * 0.115) : 0;
    const k = Math.min(1, dt * 12);

    let legLx = Math.sin(t) * amp;
    let legRx = -Math.sin(t) * amp;
    let armLx = -Math.sin(t) * amp * (running ? 1.05 : 0.75);
    let armRx = Math.sin(t) * amp * (running ? 1.05 : 0.75);
    let armLz = 0.045, armRz = -0.045;
    let lean = moving ? Math.min(0.2, moveSpeed * (running ? 0.046 : 0.022)) : 0.0;
    const gesture = opts.gesture || 0, work = opts.work || 0, turn = opts.turn || 0;
    if (aiming) {
      const aimPitch = opts.aimPitch || 0;
      this.aimRecoil = Math.max(0, (this.aimRecoil || 0) - dt * 7);
      armRx = -Math.PI / 2 + aimPitch - this.aimRecoil * 0.25;
      armRz = -0.1;
      armLx = -1.22 + aimPitch;
      armLz = 0.5;
      legLx *= 0.65; legRx *= 0.65;
      lean = 0.035;
    } else if (work > 0) {
      // travail : mouvement de balayage / manutention à répétition
      const now = performance.now() * 0.0042 + this.phase;
      const w = Math.sin(now), w2 = Math.sin(now * 0.5);
      armRx = -0.72 + w * 0.62;
      armRz = -0.14 - w * 0.1;
      armLx = -0.52 - w * 0.3;
      armLz = 0.24;
      lean = 0.1 + w2 * 0.06;
      legLx *= 0.25; legRx *= 0.25;
    } else if (gesture > 0) {
      // conversation : les mains accompagnent les mots
      const gt = performance.now() * 0.0036 + this.phase;
      const a = Math.sin(gt) * 0.5 + 0.5;
      armRx = -0.5 - a * 0.6 * gesture;
      armRz = -0.16 - a * 0.12;
      armLx = -0.34 - (1 - a) * 0.5 * gesture;
      armLz = 0.18 + (1 - a) * 0.16;
      if (!moving) { legLx *= 0.1; legRx *= 0.1; }
      lean = 0.02 + Math.sin(gt * 0.5) * 0.02;
    }
    this.legL.rotation.x += (legLx - this.legL.rotation.x) * k;
    this.legR.rotation.x += (legRx - this.legR.rotation.x) * k;
    this.armL.rotation.x += (armLx - this.armL.rotation.x) * k;
    this.armR.rotation.x += (armRx - this.armR.rotation.x) * k;
    this.armL.rotation.z += (armLz - this.armL.rotation.z) * k;
    this.armR.rotation.z += (armRz - this.armR.rotation.z) * k;
    this.torso.rotation.x += (lean - this.torso.rotation.x) * k;
    this.torso.rotation.y += (turn - this.torso.rotation.y) * Math.min(1, dt * 4);
    // subtle step bob and breathing
    const bob = moving ? Math.abs(Math.sin(t)) * (running ? 0.045 : 0.028) : Math.sin(performance.now() * 0.0018 + this.phase) * 0.006;
    this.torso.position.y = HIP_Y + bob;
    this.torso.rotation.z = moving ? Math.sin(t) * 0.025 : 0;
  }

  recoil() {
    this.aimRecoil = 1;
  }

  dispose() {
    this.root.traverse((o) => { if (o.geometry && o.material !== weaponMaterial) o.geometry.dispose(); });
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
  business: {
    skin: 0xc49174, hair: 0x231c16, jacket: 0x262d39, shirt: 0xf2f1ec, accent: 0x8e2f3a, collar: 0xf2f1ec,
    pants: 0x222731, shoes: 0x101114, belt: 0x121418, wide: 1.02, briefcase: 0x4a3020, watch: 0xc9b06a,
  },
  worker: {
    skin: 0xb9805c, hair: 0x2a2018, jacket: 0x2b3440, sleeve: 0x2b3440, shirt: 0x3a4654, accent: 0xffd23a,
    pants: 0x3a4654, shoes: 0x3b2f26, cuff: 0x1e232b, wide: 1.06, vest: 0xe8d634, vestStripes: 0xdfe3e6,
    hat: { color: 0xf2c230, accent: 0xffffff }, collar: 0x2b3440, gloves: 0xd8d2c4,
  },
  jogger: {
    skin: 0xc99675, hair: 0x1c1512, jacket: 0x2d7fd1, sleeve: 0x2d7fd1, shirt: 0xf0f0f0, accent: 0xffe14a,
    pants: 0x1c2230, shorts: true, shortsCuff: 0xf0f0f0, shortSleeve: true, shoes: 0xf0efe9, sneakerAccent: 0xff5a3c,
    wide: 0.95, headband: 0xff5a3c,
  },
  tourist: {
    skin: 0xe7bd9b, hair: 0x6e4a28, jacket: 0xe86a3c, sleeve: 0xe86a3c, shirt: 0x2fb5a8, accent: 0xf2c84b,
    pants: 0xd9c9a5, shorts: true, shortSleeve: true, shoes: 0xf0ede6, sneakerAccent: 0x2fb5a8,
    wide: 1.04, sunglasses: true, hat: { color: 0xf0e1b8, accent: 0x2fb5a8 }, bagStrap: 0x6b4a35, bagColor: 0x6b4a35,
    longHair: false,
  },
  student: {
    skin: 0xd9a37f, hair: 0x2e2118, jacket: 0x4c6e9a, sleeve: 0x4c6e9a, shirt: 0xf0e6d2, accent: 0xf2c84b,
    pants: 0x2c3442, shoes: 0xe5e1d8, sneakerAccent: 0x4c6e9a, wide: 0.96, hood: true, teeHem: true, hem: 0x3a5678,
    cuff: 0x3a5678, backpack: 0x3b4a5c, longHair: true,
  },
  elder: {
    skin: 0xe0b391, hair: 0xb9b6af, jacket: 0x7a6a5a, sleeve: 0x6e5f50, shirt: 0xe6e0d2, accent: 0x9a8a76,
    pants: 0x5c5142, shoes: 0x3a2e26, belt: 0x2a211b, wide: 1.1, scarf: 0x9a3f3a, teeHem: true,
    beanie: 0x5a5f66, beanieCuff: 0x4a4f56, longHair: false,
  },
  shopper: {
    skin: 0xe7bd9b, hair: 0x4a3020, jacket: 0xb04a6a, sleeve: 0xb04a6a, shirt: 0xf3ede0, accent: 0xf2c84b,
    pants: 0x2c2a33, skirt: 0x2c2a33, skirtCuff: 0x3a3742, shoes: 0x2a1d1a, sneakerAccent: 0xf2c84b, wide: 0.94,
    longHair: true, longCoat: false, handBag: 0xc9a25a, watch: 0xe6d7a0, teeHem: true,
  },
  medic: {
    skin: 0x9a6a48, hair: 0x17130f, jacket: 0xf0f2f3, sleeve: 0xf0f2f3, shirt: 0x2bb7a8, accent: 0x2bb7a8,
    pants: 0x2bb7a8, shoes: 0xf0f2f3, cuff: 0x2bb7a8, wide: 1.02, collar: 0x2bb7a8, gloves: 0xdfe5e8,
  },
  artist: {
    skin: 0xd09b78, hair: 0x3a2a1e, jacket: 0x2b2b32, sleeve: 0x2b2b32, shirt: 0x1f1f24, accent: 0xff5a5a,
    pants: 0x23252c, shoes: 0x6b4a35, cuff: 0x1f1f24, wide: 0.98, beanie: 0xff5a5a, beanieCuff: 0x3a3a42,
    scarf: 0x41a7ff, apron: 0x3a3a42, apronTrim: 0xffd23a, longHair: true,
  },
  punk: {
    skin: 0xe0b391, hair: 0xd12a2a, jacket: 0x1a1a1d, sleeve: 0x1a1a1d, shirt: 0xff2e88, accent: 0x38e8ff,
    pants: 0x15161a, shoes: 0x101014, belt: 0x2a2a2f, wide: 0.94, longHair: false, sunglasses: true,
    sneakerAccent: 0xff2e88, watch: 0x2a2a2f,
  },
};

const JACKETS = [0x2f4d6b, 0x7b3030, 0x3d6250, 0x8c6a3f, 0x4e3c61, 0xb04a3a, 0x2e333b, 0xc9bda5, 0x3b6a7a, 0x6b7a3a, 0x90466a, 0x586b52, 0xa2693c];
const PANTS = [0x222831, 0x2f3a4c, 0x1c1e22, 0x4b4137, 0x343a40, 0x384c5c, 0x5c5142];
const SKINS = [0xe7bd9b, 0xd9a37f, 0xc99675, 0xad7753, 0x8a5a3c, 0x6b442e, 0x63412c, 0xf0c6a6];
const HAIRS = [0x141110, 0x1f1814, 0x2e2118, 0x4a3020, 0x6e4a28, 0x7a5a32, 0x9a8a76, 0x3b3b3d, 0xa83a22, 0x8e8a84];
const ELDER_HAIRS = [0x9d9a94, 0xb9b6af, 0x77746f, 0xd2cfc8];
const SHIRTS = [0xe2ddd2, 0x1c2026, 0xa83b3b, 0x3c6b8f, 0xd8b35a, 0x4c8a6a, 0xf0ede6, 0x28324a];
const SHOES = [0xe5e1d8, 0x1a1c20, 0x6b4a35, 0xcc4a3a, 0x353b45, 0xf0ede6];
const CIV_STYLES = ['casual', 'casual', 'casual', 'casual', 'business', 'shopper', 'student', 'jogger', 'tourist', 'elder', 'worker', 'artist', 'punk', 'medic'];

export function randomCivilOutfit(rng = Math.random, style = null) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const st = style || CIV_STYLES[Math.floor(rng() * CIV_STYLES.length)];
  // base commune : tout le monde n'a ni la même taille ni la même carrure
  const o = {
    skin: pick(SKINS), hair: pick(HAIRS), jacket: pick(JACKETS), shirt: pick(SHIRTS), accent: pick(JACKETS),
    pants: pick(PANTS), shoes: pick(SHOES), wide: 0.92 + rng() * 0.2, scale: 0.9 + rng() * 0.18,
    longHair: rng() < 0.34, hat: null, backpack: null, gloves: null,
  };
  o.style = st;
  const jacket = o.jacket;
  if (st === 'business') {
    o.jacket = pick([0x232a36, 0x2c2f36, 0x3a3f4a, 0x1e2530, 0x4a3d35, 0x3b3f4a]);
    o.sleeve = o.jacket; o.pants = pick([0x222731, 0x262a33, 0x34302e]);
    o.shirt = pick([0xf2f1ec, 0xdfe8f2, 0xf0e6d2]); o.collar = o.shirt;
    o.accent = pick([0x8e2f3a, 0x2c4d7a, 0x3a6b52, 0xb8933a, 0x5a3a6b]);
    o.shoes = pick([0x101114, 0x2a1c14]); o.belt = 0x121418;
    o.longHair = rng() < 0.22;
    if (rng() < 0.62) o.briefcase = pick([0x4a3020, 0x1e1f23, 0x5a3a28]);
    if (rng() < 0.4) o.watch = 0xc9b06a;
  } else if (st === 'worker') {
    const hi = pick([0xe8d634, 0xff7a1e, 0xffd23a]);
    o.vest = hi; o.vestStripes = 0xdfe3e6; o.accent = hi;
    o.hat = { color: pick([0xf2c230, 0xf4f4f0, 0xff7a1e]), accent: 0xffffff };
    o.shirt = pick([0x3a4654, 0x6a6f75, 0x2b3440]);
    o.pants = pick([0x3a4654, 0x4a4438, 0x2c3440]); o.shoes = 0x3b2f26;
    o.longHair = false; o.gloves = 0xd8d2c4; o.wide = 1.02 + rng() * 0.1;
  } else if (st === 'jogger') {
    const c = pick([0xff5a3c, 0x2d7fd1, 0x36c46b, 0xf2c84b, 0xd14a8a, 0x2bb7a8]);
    o.jacket = c; o.sleeve = c; o.shortSleeve = true; o.shorts = true; o.shortsCuff = pick([0xf0f0f0, 0x1c2230, c]);
    o.shirt = pick([0xf0f0f0, 0x1c2026]); o.accent = pick([0xffe14a, 0xf0f0f0]);
    o.pants = pick([0x1c2230, 0x2c3442, 0x3a3f4a]); o.shoes = pick([0xf0efe9, 0x2a2d33]); o.sneakerAccent = c;
    o.headband = rng() < 0.6 ? c : null; o.longHair = rng() < 0.4 ? 'pony' : false; o.wide = 0.9 + rng() * 0.1; o.scale = 0.93 + rng() * 0.1;
  } else if (st === 'tourist') {
    const c = pick([0xe86a3c, 0x2fb5a8, 0xf2c84b, 0x4a8fd1, 0xe0528a]);
    o.jacket = c; o.sleeve = c; o.shortSleeve = rng() < 0.7; o.shirt = pick([0xf0ede6, 0x2fb5a8, 0xe8d634]);
    o.shorts = rng() < 0.55; o.pants = pick([0xd9c9a5, 0x4b5a6a, 0x8c7a5a]);
    o.shoes = 0xf0ede6; o.sneakerAccent = c; o.sunglasses = rng() < 0.75;
    if (rng() < 0.6) o.hat = { color: 0xf0e1b8, accent: c };
    if (rng() < 0.5) o.bagStrap = 0x6b4a35;
    o.bagColor = 0x6b4a35; o.longHair = false;
  } else if (st === 'student') {
    o.jacket = pick([0x4c6e9a, 0x3d6250, 0x7b3030, 0x4e3c61, 0x2e333b, 0xc9bda5]); o.sleeve = o.jacket;
    o.accent = pick([0xf2c84b, 0xff5a3c, 0x3ac4a8]); o.hood = rng() < 0.7; o.teeHem = rng() < 0.6;
    o.backpack = pick([0x3b4a5c, 0x7b3030, 0x2f4d6b, 0x4a4a52]); o.sneakerAccent = pick([0xf0f0f0, 0xff5a3c, 0x2d7fd1]);
    if (rng() < 0.35) o.beanie = pick([0x5a5f66, 0x7b3030, 0x2f4d6b, 0x3d6250]);
    o.wide = 0.92 + rng() * 0.1; o.scale = 0.9 + rng() * 0.1;
  } else if (st === 'elder') {
    o.hair = pick(ELDER_HAIRS); o.jacket = pick([0x7a6a5a, 0x5a6470, 0x6b5a4a, 0x8a7a6a, 0x4e5a52]); o.sleeve = o.jacket;
    o.shirt = pick([0xe6e0d2, 0xcfd6dc, 0xd8c8b0]); o.pants = pick([0x5c5142, 0x4a4f58, 0x3f4248]);
    o.shoes = pick([0x3a2e26, 0x2a2d33]); o.wide = 1.02 + rng() * 0.13; o.scale = 0.92 + rng() * 0.09; o.longHair = false;
    if (rng() < 0.45) o.scarf = pick([0x9a3f3a, 0xb8933a, 0x3d6250, 0x5a6470]);
    if (rng() < 0.4) { o.beanie = pick([0x5a5f66, 0x7a3f3a, 0x4a5a4a]); o.beanieCuff = o.beanie; }
    else if (rng() < 0.4) o.hat = { color: 0x6b5a4a, accent: 0x3a3028 };
  } else if (st === 'shopper') {
    o.jacket = pick([0xb04a6a, 0xc9bda5, 0x7b3030, 0x4e3c61, 0x3b6a7a, 0x90466a]); o.sleeve = o.jacket;
    o.accent = pick([0xf2c84b, 0xf3ede0, 0xff5a3c]); o.longHair = rng() < 0.55; o.teeHem = rng() < 0.5;
    if (rng() < 0.5) { o.skirt = o.pants; o.skirtCuff = o.jacket; }
    if (rng() < 0.6) { o.handBag = pick([0xc9a25a, 0x3a2a22, 0x8e2f3a, 0xf0ede6]); }
    else if (rng() < 0.6) { const c = pick([0xc9a25a, 0x3a2a22, 0x8e2f3a]); o.bagStrap = c; o.bagColor = c; }
    if (rng() < 0.5) o.watch = 0xe6d7a0;
    o.shoes = pick([0x2a1d1a, 0x101114, 0xe5e1d8]); o.sneakerAccent = o.accent;
  } else if (st === 'medic') {
    o.jacket = 0xf0f2f3; o.sleeve = 0xf0f2f3; o.shirt = 0x2bb7a8; o.accent = 0x2bb7a8; o.collar = 0x2bb7a8;
    o.pants = pick([0x2bb7a8, 0x2b6f9a]); o.shoes = 0xf0f2f3; o.cuff = 0x2bb7a8; o.wide = 1.0; o.longHair = false; o.gloves = 0xdfe5e8;
  } else if (st === 'artist') {
    o.jacket = pick([0x2b2b32, 0x3a3a42, 0x4a3a3a]); o.sleeve = o.jacket; o.accent = pick([0xff5a5a, 0x41a7ff, 0xffd23a]);
    o.beanie = pick([0xff5a5a, 0x41a7ff, 0x2bb7a8, 0xffd23a, 0x3a3a42]); o.beanieCuff = 0x2b2b32;
    o.apron = pick([0x3a3a42, 0x4a4038, 0x2b3440]); o.apronTrim = o.accent;
    if (rng() < 0.6) o.scarf = pick([0x41a7ff, 0xffd23a, 0x9a3f3a]);
    o.longHair = rng() < 0.5;
  } else if (st === 'punk') {
    o.hair = pick([0xd12a2a, 0x2a8ad1, 0xe0e0e0, 0x33c46b, 0xff2e88]); o.jacket = 0x1a1a1d; o.sleeve = 0x1a1a1d;
    o.shirt = pick([0xff2e88, 0x38e8ff, 0x1c1c20]); o.accent = pick([0xff2e88, 0x38e8ff, 0xf2c84b]); o.pants = 0x15161a; o.shoes = 0x101014;
    o.sunglasses = rng() < 0.6; o.wide = 0.92 + rng() * 0.1; o.longHair = false; o.sneakerAccent = o.accent; o.belt = 0x2a2a2f;
  } else {
    // casual : mélange d'accessoires pour éviter les jumeaux
    const hatChance = rng();
    if (hatChance < 0.2) o.hat = { color: pick(JACKETS), accent: pick(SHIRTS) };
    else if (hatChance < 0.32) o.beanie = pick([0x5a5f66, 0x7b3030, 0x2f4d6b, 0x3d6250, 0xc9bda5]);
    if (rng() < 0.16) o.backpack = pick(SHIRTS);
    if (rng() < 0.12) { o.bagStrap = pick([0x3a2a22, 0x2b2b30, 0x6b4a35]); o.bagColor = pick([0x6b4a35, 0x8e2f3a, 0x2f4d6b]); }
    if (rng() < 0.12) o.scarf = pick([0x9a3f3a, 0xb8933a, 0x3d6250, 0xc9bda5]);
    if (rng() < 0.1) o.sunglasses = true;
    if (rng() < 0.08) { o.shorts = true; o.shortSleeve = true; }
    if (rng() < 0.12) o.sneakerAccent = pick([0xf0f0f0, 0xff5a3c, 0x2d7fd1, 0xf2c84b]);
    if (rng() < 0.06) o.teeHem = true;
  }
  void jacket;
  return o;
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
    // activité des civils : walk | jog | chat | work | idle | windowShop
    this.activity = opts.activity || 'walk';
    this.facing = opts.facing;
    this.partner = (opts.partnerX !== undefined && opts.partnerZ !== undefined) ? { x: opts.partnerX, z: opts.partnerZ } : null;
    this.actPhase = Math.random() * Math.PI * 2;
    this.actPhase0 = this.actPhase;
    this.pauseTimer = 0;
    this.turnTarget = 0;
    this.state = opts.state || (this.role === 'civil' ? (this.activity === 'walk' && opts.route ? 'walk' : this.activity) : 'idle');
    this.idleHeading = opts.heading ?? this.heading;
    this.route = opts.route || null;
    this.routeIdx = opts.routeIdx ?? 0;
    this.routeDir = opts.routeDir ?? 1;
    this.walkSpeed = opts.walkSpeed ?? (this.activity === 'jog' ? 3.0 + Math.random() * 0.65 : this.activity === 'windowShop' ? 0.8 + Math.random() * 0.25 : 1.15 + Math.random() * 0.55);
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
    let gesture = 0, workAnim = 0;
    this.aimPitch = 0;
    this.turnTarget = 0;
    this.actPhase += dt;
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
      } else {
        const act = this.activity;
        // angle vers lequel se tourner quand on reste sur place
        let faceAngle = this.idleHeading !== undefined ? this.idleHeading : this.heading;
        if (this.partner) faceAngle = Math.atan2(this.partner.x - this.pos.x, this.partner.z - this.pos.z);
        else if (this.facing !== undefined) faceAngle = this.facing;
        if (act === 'chat') {
          this.state = 'chat';
          desiredHeading = faceAngle;
          if (this.partner) {
            const dx = this.partner.x - this.pos.x, dz = this.partner.z - this.pos.z;
            if (Math.hypot(dx, dz) > 1.25) targetSpeed = 1.05;
          }
          // gestes de conversation : la main se lève par moments
          gesture = clamp(0.3 + 0.7 * Math.max(0, Math.sin(this.actPhase * 0.85 + this.actPhase0)), 0, 1);
        } else if (act === 'work') {
          this.state = 'work';
          desiredHeading = this.facing !== undefined ? this.facing : faceAngle;
          workAnim = 1;
          gesture = Math.sin(this.actPhase * 0.33 + this.actPhase0) > 0.72 ? 0.4 : 0;
        } else if (act === 'idle') {
          this.state = 'idle';
          desiredHeading = faceAngle;
          this.turnTarget = Math.sin(this.actPhase * 0.38 + this.actPhase0) * 0.55;
          gesture = Math.sin(this.actPhase * 0.45 + 1) > 0.8 ? 0.45 : 0;
        } else if (this.route && this.route.length > 1) {
          if (act === 'windowShop' && this.pauseTimer > 0) {
            // lèche-vitrines : pause devant la boutique
            this.pauseTimer -= dt;
            this.state = 'idle';
            desiredHeading = faceAngle;
            this.turnTarget = Math.sin(this.actPhase * 0.5 + this.actPhase0) * 0.5;
          } else {
            this.state = act === 'jog' ? 'jog' : 'walk';
            const wp = this.route[this.routeIdx];
            const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.7) {
              this.routeIdx += this.routeDir;
              if (this.routeIdx >= this.route.length) this.routeIdx = 0;
              if (this.routeIdx < 0) this.routeIdx = this.route.length - 1;
              if (act === 'windowShop') {
                this.pauseTimer = 2.4 + Math.random() * 3.4;
                this.idleHeading = this.heading + (Math.random() - 0.5) * 1.6;
              }
            } else {
              desiredHeading = Math.atan2(dx, dz);
              targetSpeed = act === 'windowShop' ? Math.min(this.walkSpeed, 0.95) : this.walkSpeed;
            }
          }
        } else if (this.route && this.route.length === 1 && act === 'walk') {
          const wp = this.route[0];
          const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.6) { desiredHeading = Math.atan2(dx, dz); targetSpeed = this.walkSpeed; }
          else { this.state = 'idle'; this.idleHeading = this.heading; }
        } else {
          this.state = 'idle';
          desiredHeading = faceAngle;
          this.turnTarget = Math.sin(this.actPhase * 0.38 + this.actPhase0) * 0.5;
        }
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
    this.human.animate(dt, this.speed, { aim: aiming, aimPitch: this.aimPitch, gesture, work: workAnim, turn: this.turnTarget });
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
  // chacun marche sur sa propre voie du trottoir pour éviter que tout le monde se superpose
  const off = 25.6 + rng() * 1.5;
  const dir = rng() > 0.5 ? 1 : -1;
  const corners = [
    { x: blockCx - off, z: blockCz - off },
    { x: blockCx + off, z: blockCz - off },
    { x: blockCx + off, z: blockCz + off },
    { x: blockCx - off, z: blockCz + off },
  ];
  const start = Math.floor(rng() * 4);
  const route = [];
  const step = rng() < 0.18 ? 2 + Math.floor(rng() * 2) : 4; // parfois un demi-tour ou un trajet plus court
  for (let k = 0; k < step; k++) route.push(corners[(start + k * dir + 8) % 4]);
  if (step === 2) {
    // aller-retour : on repasse par le premier coin pour revenir
    route.push(corners[(start + 8) % 4]);
  }
  return { route, routeIdx: 0, routeDir: 1 };
}
