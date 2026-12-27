import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Modèles 3D d'armes : espace local de l'arme.
// Origine = poignée (main du personnage). Canon vers -Y, haut vers +Z, droite vers +X.
export const weaponMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.36, metalness: 0.72, envMapIntensity: 1.1,
});

const C = {
  steel: 0x2c3138, steelLight: 0x5c646e, dark: 0x15171b, polymer: 0x1c1f24, rail: 0x0d0f12,
  wood: 0x6b3a1d, woodDark: 0x46230f, brass: 0xb9944e, glass: 0x6fc7e0, red: 0xc2352b,
};

function paint(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function add(list, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(paint(geo, color));
  return geo;
}

// Boîte : largeur X, longueur Y, hauteur Z.
function B(list, w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return add(list, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
}
// Cylindre : axe Y par défaut, 'x' ou 'z' pour coucher le canon.
function Cy(list, r, len, color, x = 0, y = 0, z = 0, axis = 'y', seg = 12, r2 = null) {
  const g = new THREE.CylinderGeometry(r2 ?? r, r, len, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return add(list, g, color, x, y, z);
}
// Anneau (pontet, détente) : plan 'yz' (autour du canon), 'xz' ou 'xy' (par défaut).
function To(list, R, tube, color, x = 0, y = 0, z = 0, plane = 'xy', arc = Math.PI * 2, rx = 0, ry = 0, rz = 0, seg = 14) {
  const g = new THREE.TorusGeometry(R, tube, 5, seg, arc);
  if (plane === 'yz') g.rotateY(Math.PI / 2);
  else if (plane === 'xz') g.rotateX(Math.PI / 2);
  return add(list, g, color, x, y, z, rx, ry, rz);
}
function Sp(list, r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(sx, sy, sz);
  return add(list, g, color, x, y, z);
}
// Chargeur courbe : plusieurs boîtes empilées avec une légère rotation.
function curvedMag(list, color, x, y, z, w = 0.03, d = 0.075, segs = 4, step = 0.045, curve = 0.16, dir = -1) {
  for (let i = 0; i < segs; i++) {
    const a = curve * i * dir;
    B(list, w, d, step * 1.04, color, x, y + Math.sin(-a) * (i * 0.008), z - i * step * 0.92, a * 0.6);
  }
}

/* ------------------------------------------------------------------ */
/* 1. Pistolet 9 mm                                                    */
/* ------------------------------------------------------------------ */
function buildPistol() {
  const p = [];
  // culasse acier
  B(p, 0.046, 0.235, 0.05, C.steel, 0, -0.035, 0.088);
  for (let i = 0; i < 5; i++) B(p, 0.048, 0.008, 0.044, C.dark, 0, 0.036 + i * 0.013, 0.088);
  // canon saillant + bouche
  Cy(p, 0.011, 0.04, C.steelLight, 0, -0.165, 0.084, 'y', 12);
  Cy(p, 0.013, 0.012, C.dark, 0, -0.181, 0.084, 'y', 12);
  // carcasse polymère
  B(p, 0.042, 0.2, 0.036, C.polymer, 0, -0.03, 0.052);
  // rail sous le canon
  B(p, 0.026, 0.07, 0.014, C.rail, 0, -0.13, 0.03);
  for (let i = 0; i < 3; i++) B(p, 0.028, 0.008, 0.016, C.steel, 0, -0.108 - i * 0.02, 0.03);
  // poignée inclinée + plaque de chargeur
  B(p, 0.04, 0.06, 0.135, C.polymer, 0, 0.033, -0.04, 0.24);
  B(p, 0.044, 0.066, 0.014, C.dark, 0, 0.048, -0.108, 0.24);
  // pontet + détente
  To(p, 0.025, 0.006, C.polymer, 0, -0.032, 0.014, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.007, 0.012, 0.032, C.steelLight, 0, -0.022, 0.025, 0.3);
  // mires
  B(p, 0.03, 0.012, 0.014, C.dark, 0, 0.066, 0.12);
  B(p, 0.008, 0.01, 0.014, C.steelLight, 0, -0.146, 0.119);
  // levier d'armement + bouton de verrouillage
  B(p, 0.012, 0.03, 0.012, C.steelLight, 0.026, 0.05, 0.098);
  B(p, 0.008, 0.014, 0.014, C.dark, -0.024, 0.02, 0.062);
  return mergeGeometries(p, false);
}

/* ------------------------------------------------------------------ */
/* 2. Revolver .44 Magnum                                              */
/* ------------------------------------------------------------------ */
function buildMagnum() {
  const p = [];
  // canon long + boîte de culasse
  Cy(p, 0.013, 0.26, C.steelLight, 0, -0.2, 0.08, 'y', 14);
  B(p, 0.034, 0.22, 0.04, C.steel, 0, -0.19, 0.08);
  // nervure de visée ventilée
  B(p, 0.014, 0.21, 0.012, C.steel, 0, -0.19, 0.108);
  for (let i = 0; i < 6; i++) B(p, 0.016, 0.008, 0.014, C.dark, 0, -0.1 - i * 0.03, 0.108);
  // logement de tige d'éjection
  Cy(p, 0.009, 0.18, C.dark, 0, -0.17, 0.056, 'y', 10);
  // barillet
  Cy(p, 0.034, 0.085, C.steel, 0, -0.045, 0.078, 'y', 16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    B(p, 0.012, 0.07, 0.012, C.dark, Math.cos(a) * 0.03, -0.045, 0.078 + Math.sin(a) * 0.03);
  }
  // carcasse
  B(p, 0.04, 0.15, 0.07, C.steel, 0, 0.02, 0.072);
  B(p, 0.036, 0.1, 0.05, C.steel, 0, 0.03, 0.05);
  // chien + queue de détente
  B(p, 0.016, 0.03, 0.05, C.dark, 0, 0.09, 0.105, -0.5);
  B(p, 0.022, 0.05, 0.016, C.steel, 0, 0.1, 0.075, 0.2);
  // poignée en bois
  B(p, 0.038, 0.062, 0.145, C.wood, 0, 0.04, -0.035, 0.32);
  B(p, 0.04, 0.05, 0.02, C.woodDark, 0, 0.048, -0.105, 0.32);
  B(p, 0.014, 0.13, 0.06, C.steel, 0, 0.07, -0.005, 0.32);
  // pontet + détente
  To(p, 0.026, 0.006, C.steel, 0, -0.035, 0.02, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.008, 0.012, 0.034, C.brass, 0, -0.025, 0.03, 0.3);
  // guidon rapporté
  B(p, 0.01, 0.04, 0.02, C.red, 0, -0.3, 0.118);
  return mergeGeometries(p, false);
}

/* ------------------------------------------------------------------ */
/* 3. SMG Vector                                                       */
/* ------------------------------------------------------------------ */
function buildSmg() {
  const p = [];
  // boîtier supérieur
  B(p, 0.052, 0.32, 0.068, C.steel, 0, -0.07, 0.086);
  B(p, 0.046, 0.2, 0.05, C.polymer, 0, -0.02, 0.04);
  // canon + frein de bouche
  Cy(p, 0.011, 0.1, C.dark, 0, -0.28, 0.086, 'y', 12);
  Cy(p, 0.017, 0.04, C.steelLight, 0, -0.345, 0.086, 'y', 12);
  for (let i = 0; i < 3; i++) B(p, 0.036, 0.006, 0.02, C.dark, 0, -0.335 - i * 0.011, 0.086);
  // crosse déployée
  Cy(p, 0.016, 0.07, C.dark, 0, 0.1, 0.085, 'y', 10);
  B(p, 0.026, 0.2, 0.038, C.dark, -0.02, 0.14, 0.078, 0, 0, -0.04);
  B(p, 0.03, 0.2, 0.038, C.dark, 0.02, 0.14, 0.078, 0, 0, 0.04);
  B(p, 0.05, 0.026, 0.1, C.polymer, 0, 0.25, 0.07);
  // poignée + chargeur dans la poignée
  B(p, 0.04, 0.058, 0.14, C.polymer, 0, 0.035, -0.04, 0.26);
  B(p, 0.033, 0.052, 0.2, C.dark, 0, -0.02, -0.115, 0.06);
  B(p, 0.042, 0.06, 0.016, C.steel, 0, -0.012, -0.215);
  // pontet + détente
  To(p, 0.027, 0.006, C.polymer, 0, -0.03, 0.016, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.008, 0.012, 0.034, C.steelLight, 0, -0.02, 0.028, 0.3);
  // poignée avant
  B(p, 0.034, 0.05, 0.075, C.polymer, 0, -0.19, 0.005, -0.2);
  // rail Picatinny + viseur point rouge
  B(p, 0.024, 0.3, 0.012, C.rail, 0, -0.08, 0.126);
  for (let i = 0; i < 9; i++) B(p, 0.028, 0.01, 0.014, C.steel, 0, -0.21 + i * 0.032, 0.127);
  B(p, 0.038, 0.07, 0.014, C.dark, 0, -0.1, 0.16);
  B(p, 0.01, 0.022, 0.04, C.dark, -0.016, -0.1, 0.14);
  B(p, 0.01, 0.022, 0.04, C.dark, 0.016, -0.1, 0.14);
  B(p, 0.032, 0.012, 0.036, C.dark, 0, -0.066, 0.14);
  B(p, 0.026, 0.004, 0.03, C.glass, 0, -0.1, 0.168);
  Sp(p, 0.0035, C.red, 0, -0.098, 0.166);
  // levier d'armement + sélecteur
  B(p, 0.014, 0.03, 0.014, C.steelLight, 0.028, 0.05, 0.1);
  B(p, 0.012, 0.022, 0.022, C.steel, -0.028, 0.0, 0.06);
  return mergeGeometries(p, false);
}

/* ------------------------------------------------------------------ */
/* 4. Fusil à pompe                                                    */
/* ------------------------------------------------------------------ */
function buildShotgun() {
  const p = [];
  // boîtier de culasse
  B(p, 0.05, 0.24, 0.088, C.steel, 0, -0.02, 0.086);
  B(p, 0.054, 0.05, 0.02, C.dark, 0, -0.09, 0.086);
  // fût du canon + tube chargeur
  Cy(p, 0.015, 0.64, C.steelLight, 0, -0.44, 0.106, 'y', 14);
  Cy(p, 0.013, 0.54, C.dark, 0, -0.39, 0.064, 'y', 12);
  Cy(p, 0.018, 0.03, C.dark, 0, -0.45, 0.106, 'y', 12);
  Cy(p, 0.018, 0.03, C.dark, 0, -0.45, 0.064, 'y', 12);
  // pompe (bois) avec stries
  B(p, 0.058, 0.18, 0.062, C.wood, 0, -0.34, 0.064);
  for (let i = 0; i < 5; i++) B(p, 0.06, 0.012, 0.066, C.woodDark, 0, -0.4 + i * 0.03, 0.064);
  // crosse en bois + poignée
  B(p, 0.044, 0.1, 0.07, C.wood, 0, 0.06, 0.045, -0.3);
  B(p, 0.046, 0.3, 0.098, C.wood, 0, 0.2, 0.03, -0.12);
  B(p, 0.05, 0.028, 0.112, C.dark, 0, 0.345, 0.018, -0.12);
  // pontet + détente
  To(p, 0.028, 0.006, C.steel, 0, -0.03, 0.02, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.008, 0.012, 0.036, C.steelLight, 0, -0.02, 0.032, 0.3);
  // grain de mire laiton
  Sp(p, 0.007, C.brass, 0, -0.75, 0.125);
  // éjecteur
  B(p, 0.054, 0.08, 0.02, C.dark, 0.004, -0.04, 0.1);
  return mergeGeometries(p, false);
}

/* ------------------------------------------------------------------ */
/* 5. Carabine d'assaut                                                */
/* ------------------------------------------------------------------ */
function buildRifle() {
  const p = [];
  // boîtiers
  B(p, 0.052, 0.32, 0.072, C.steel, 0, -0.08, 0.088);
  B(p, 0.048, 0.22, 0.056, C.polymer, 0, -0.03, 0.04);
  // garde-main + rail
  B(p, 0.058, 0.34, 0.066, C.dark, 0, -0.4, 0.088);
  B(p, 0.026, 0.34, 0.014, C.rail, 0, -0.4, 0.13);
  for (let i = 0; i < 10; i++) B(p, 0.03, 0.012, 0.016, C.steel, 0, -0.55 + i * 0.034, 0.132);
  for (let i = 0; i < 4; i++) {
    B(p, 0.062, 0.04, 0.012, C.steel, 0, -0.52 + i * 0.07, 0.09);
    B(p, 0.062, 0.014, 0.03, C.rail, 0, -0.52 + i * 0.07, 0.058);
  }
  // canon + bloc de gaz + frein de bouche
  Cy(p, 0.011, 0.22, C.steelLight, 0, -0.66, 0.088, 'y', 12);
  B(p, 0.03, 0.04, 0.05, C.steel, 0, -0.53, 0.1);
  Cy(p, 0.018, 0.07, C.dark, 0, -0.79, 0.088, 'y', 12);
  for (let i = 0; i < 3; i++) B(p, 0.038, 0.012, 0.012, C.steel, 0, -0.775 - i * 0.016, 0.088);
  // chargeur courbe
  curvedMag(p, C.dark, 0, -0.12, 0.005, 0.03, 0.07, 4, 0.052, 0.18, 1);
  B(p, 0.036, 0.078, 0.02, C.steel, 0, -0.115, 0.012, 0.1);
  // poignée pistolet
  B(p, 0.04, 0.058, 0.13, C.polymer, 0, 0.035, -0.04, 0.3);
  // pontet + détente
  To(p, 0.026, 0.006, C.polymer, 0, -0.03, 0.014, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.007, 0.012, 0.032, C.steelLight, 0, -0.02, 0.026, 0.3);
  // tube de crosse + crosse réglable
  Cy(p, 0.018, 0.16, C.dark, 0, 0.15, 0.086, 'y', 12);
  B(p, 0.044, 0.18, 0.1, C.polymer, 0, 0.24, 0.06);
  B(p, 0.048, 0.026, 0.112, C.dark, 0, 0.34, 0.055);
  B(p, 0.052, 0.09, 0.05, C.dark, 0, 0.17, 0.105);
  // viseur holographique + mire de secours
  B(p, 0.044, 0.075, 0.016, C.dark, 0, -0.12, 0.175);
  B(p, 0.012, 0.026, 0.05, C.dark, -0.018, -0.12, 0.152);
  B(p, 0.012, 0.026, 0.05, C.dark, 0.018, -0.12, 0.152);
  B(p, 0.024, 0.004, 0.036, C.glass, 0, -0.12, 0.18);
  B(p, 0.008, 0.04, 0.012, C.steel, 0, -0.6, 0.142);
  // levier d'armement + déflecteur
  B(p, 0.016, 0.03, 0.014, C.steelLight, 0.028, 0.06, 0.104);
  B(p, 0.02, 0.03, 0.022, C.steel, 0.028, -0.01, 0.082);
  return mergeGeometries(p, false);
}

/* ------------------------------------------------------------------ */
/* 6. Fusil de précision                                               */
/* ------------------------------------------------------------------ */
function buildSniper() {
  const p = [];
  // canon lourd + frein de bouche
  Cy(p, 0.013, 0.76, C.steel, 0, -0.5, 0.092, 'y', 14);
  B(p, 0.036, 0.08, 0.036, C.dark, 0, -0.9, 0.092);
  for (let i = 0; i < 3; i++) B(p, 0.042, 0.012, 0.012, C.steel, 0, -0.875 - i * 0.022, 0.092);
  // boîtier cylindrique + logement de culasse
  Cy(p, 0.024, 0.3, C.steel, 0, -0.08, 0.088, 'y', 14);
  B(p, 0.044, 0.2, 0.04, C.steel, 0, -0.08, 0.06);
  // crosse composite + joue réglable + plaque de couche
  B(p, 0.046, 0.12, 0.09, C.polymer, 0, 0.06, 0.03, -0.28);
  B(p, 0.048, 0.34, 0.11, C.polymer, 0, 0.2, 0.018, -0.14);
  B(p, 0.05, 0.2, 0.045, C.dark, 0, 0.2, 0.086, -0.14);
  B(p, 0.052, 0.028, 0.125, C.dark, 0, 0.365, 0.008, -0.14);
  B(p, 0.05, 0.03, 0.09, C.steel, 0, 0.06, 0.03);
  // poignée + pontet
  B(p, 0.04, 0.06, 0.13, C.polymer, 0, 0.035, -0.04, 0.3);
  To(p, 0.026, 0.006, C.steel, 0, -0.03, 0.014, 'yz', Math.PI * 1.15, 0, 0, 0.35);
  B(p, 0.007, 0.012, 0.032, C.steelLight, 0, -0.02, 0.026, 0.3);
  // chargeur court
  B(p, 0.036, 0.09, 0.1, C.dark, 0, -0.09, -0.01);
  // lunette : tube, cloches, lentilles, tourelles, anneaux
  Cy(p, 0.024, 0.34, C.dark, 0, -0.08, 0.19, 'y', 16);
  Cy(p, 0.036, 0.08, C.dark, 0, -0.27, 0.19, 'y', 18);
  Cy(p, 0.032, 0.07, C.dark, 0, 0.11, 0.19, 'y', 18);
  Cy(p, 0.028, 0.008, C.steel, 0, 0.152, 0.19, 'y', 18);
  Cy(p, 0.033, 0.008, C.glass, 0, -0.315, 0.19, 'y', 18);
  Cy(p, 0.028, 0.008, C.glass, 0, 0.157, 0.19, 'y', 18);
  Cy(p, 0.014, 0.036, C.steelLight, 0, -0.08, 0.225, 'z', 12);
  Cy(p, 0.014, 0.032, C.steelLight, 0.03, -0.08, 0.19, 'x', 12);
  Cy(p, 0.012, 0.03, C.steel, -0.03, -0.08, 0.19, 'x', 12);
  for (const yy of [-0.18, 0.01]) {
    B(p, 0.05, 0.03, 0.07, C.dark, 0, yy, 0.15);
    To(p, 0.026, 0.007, C.steel, 0, yy, 0.19, 'xz');
  }
  // levier de culasse + poignée sphérique
  Cy(p, 0.008, 0.075, C.steelLight, 0.048, 0.02, 0.098, 'x', 10);
  Sp(p, 0.016, C.dark, 0.088, 0.02, 0.098);
  // bipied replié sous le canon
  for (const sx of [-1, 1]) {
    Cy(p, 0.007, 0.24, C.dark, sx * 0.028, -0.62, 0.05, 'y', 8);
    B(p, 0.02, 0.03, 0.03, C.steel, sx * 0.026, -0.5, 0.06);
  }
  B(p, 0.07, 0.03, 0.04, C.steel, 0, -0.5, 0.07);
  // sangle
  To(p, 0.03, 0.006, C.dark, -0.03, 0.3, 0.0, 'xy');
  return mergeGeometries(p, false);
}

const BUILDERS = {
  pistol: buildPistol, magnum: buildMagnum, smg: buildSmg,
  shotgun: buildShotgun, rifle: buildRifle, sniper: buildSniper,
};

const geoCache = {};
export function getWeaponGeo(id) {
  const key = BUILDERS[id] ? id : 'pistol';
  if (!geoCache[key]) geoCache[key] = BUILDERS[key]();
  return geoCache[key];
}

export const WEAPON_MODEL_IDS = Object.keys(BUILDERS);
