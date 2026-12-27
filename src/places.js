import * as THREE from 'three';
import { GRID } from './city.js';

// Lieux de service de Nova City : chaque boutique est un stand décoré, installé sur le trottoir
// devant un immeuble. On s'approche et on appuie sur E pour ouvrir le comptoir.
// mode : 'foot' = à pied uniquement, 'car' = en voiture (service au volant), 'both' = les deux.
export const PLACE_DEFS = [
  { id: 'armurerie', name: 'ARMURERIE NOVA', sub: 'ARMES · MUNITIONS · PROTECTION', accent: '#f2c14e', bg: '#1b1408', block: '4,3', side: 'E', out: 15.6, along: -4.5, mode: 'foot', color: 0x3a3f45, trim: 0xf2c14e, icon: '✦' },
  { id: 'vetements', name: 'MAISON NOVA', sub: 'VÊTEMENTS · TENUES · ACCESSOIRES', accent: '#ff7eb6', bg: '#22101a', block: '4,4', side: 'S', out: 15.6, along: 3.5, mode: 'foot', color: 0x4a2c3c, trim: 0xff7eb6, icon: '♕' },
  { id: 'barbier', name: 'STUDIO COUPE', sub: 'COIFFURE · BARBE · LUNETTES', accent: '#59d3ff', bg: '#0c1c24', block: '3,4', side: 'W', out: 15.6, along: 4.5, mode: 'foot', color: 0x24424f, trim: 0x59d3ff, icon: '✂' },
  { id: 'casino', name: 'LE MIRAGE', sub: 'CASINO · JETONS · JACKPOT', accent: '#ffd166', bg: '#1c0d22', block: '4,2', side: 'S', out: 15.6, along: 1.5, mode: 'foot', color: 0x3b1f4a, trim: 0xffd166, icon: '♠' },
  { id: 'superette', name: 'NOVA 24/7', sub: 'SNACKS · BOISSONS · TROUSSES', accent: '#8ef07a', bg: '#0d1c10', block: '3,5', side: 'E', out: 15.6, along: 3.5, mode: 'foot', color: 0x2c4a33, trim: 0x8ef07a, icon: '☘' },
  { id: 'concession', name: 'NOVA MOTORS', sub: 'CONCESSION · ESSAI · LIVRAISON', accent: '#ff8a3d', bg: '#1f130a', block: '5,4', side: 'W', out: 15.6, along: -4, mode: 'foot', color: 0x51301c, trim: 0xff8a3d, icon: '⚙' },
  { id: 'tuning', name: 'ATELIER CHROME', sub: 'PEINTURE · NÉONS · RÉPARATION', accent: '#c58bff', bg: '#160f22', block: '3,3', side: 'E', out: 23.6, along: 2.5, mode: 'car', color: 0x342650, trim: 0xc58bff, icon: '⚡' },
  { id: 'station', name: 'STATION NOVA', sub: 'CARBURANT · LAVAGE · RÉPARATION', accent: '#56e0c0', bg: '#081c1a', block: '6,3', side: 'W', out: 23.6, along: 0, mode: 'car', color: 0x1f4744, trim: 0x56e0c0, icon: '⛽' },
  { id: 'fourriere', name: 'FOURRIÈRE NOVA', sub: 'RACHAT DE VÉHICULES · ÉPAVES', accent: '#ffb347', bg: '#1d1408', block: '2,4', side: 'E', out: 23.6, along: 2, mode: 'car', color: 0x4a3a20, trim: 0xffb347, icon: '⛟' },
];

const SIDE = {
  E: { nx: 1, nz: 0, face: Math.PI / 2 },
  W: { nx: -1, nz: 0, face: -Math.PI / 2 },
  N: { nx: 0, nz: -1, face: Math.PI },
  S: { nx: 0, nz: 1, face: 0 },
};

function colorMat(hex, rough = 0.7, metal = 0.15, emissive = 0) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, emissive: hex, emissiveIntensity: emissive });
}

function addBox(group, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function addCyl(group, r, h, x, y, z, mat, seg = 12, rTop = null) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop ?? r, r, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  group.add(m);
  return m;
}

// Construit le stand d'un lieu : comptoir, auvent, poteaux, enseigne lumineuse et petits objets décoratifs.
function buildKiosk(world, def, x, z) {
  const y = world.surfaceHeight(x, z);
  const side = SIDE[def.side];
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = side.face;

  const bodyMat = colorMat(def.color, 0.62, 0.2);
  const trimMat = colorMat(def.trim, 0.4, 0.5, 0.9);
  const woodMat = new THREE.MeshStandardMaterial({ map: world.textures.wood, color: 0xb98f6a, roughness: 0.8, metalness: 0.02 });
  const darkMat = colorMat(0x1d2126, 0.6, 0.4);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false });

  // comptoir et plateau
  addBox(group, 2.9, 1.05, 1.05, 0, 0.525, 0, bodyMat);
  addBox(group, 3.1, 0.1, 1.3, 0, 1.1, 0.04, woodMat);
  addBox(group, 2.6, 0.14, 0.7, 0, 0.88, 0.66, darkMat);
  // panneau arrière
  addBox(group, 2.9, 2.5, 0.14, 0, 1.35, -0.56, bodyMat);
  // poteaux et auvent
  for (const sx of [-1.32, 1.32]) {
    addBox(group, 0.12, 2.75, 0.12, sx, 1.375, 0.62, trimMat);
    addBox(group, 0.12, 2.75, 0.12, sx, 1.375, -0.5, darkMat);
  }
  const awning = addBox(group, 3.35, 0.16, 2.0, 0, 2.78, 0.05, bodyMat);
  awning.rotation.x = -0.1;
  // bande lumineuse sous l'auvent
  addBox(group, 2.6, 0.08, 0.1, 0, 2.62, 0.86, lightMat);
  // enseigne avec le nom du lieu
  const signMat = world.getSignMaterial(def.name, def.accent, def.bg, def.sub);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), signMat);
  sign.position.set(0, 3.42, 0.66);
  group.add(sign);
  addBox(group, 3.3, 0.1, 0.14, 0, 3.92, 0.6, darkMat);
  addBox(group, 3.3, 0.1, 0.14, 0, 2.92, 0.6, darkMat);
  for (const sx of [-1.58, 1.58]) addBox(group, 0.1, 1.05, 0.1, sx, 3.42, 0.6, darkMat);

  // petits objets sur le comptoir selon le lieu
  const it = (w, h, d, ox, oy, oz, color) => addBox(group, w, h, d, ox, 1.15 + h / 2 + oy, 0.04 + oz, colorMat(color, 0.5, 0.3));
  if (def.id === 'armurerie') {
    it(0.5, 0.26, 0.3, -0.9, 0, 0, 0x2f343a); it(0.46, 0.2, 0.26, -0.2, 0, 0.05, 0x3e444b); it(0.7, 0.34, 0.42, 0.8, 0, -0.05, 0x2d3b2d);
  } else if (def.id === 'vetements') {
    it(0.5, 0.3, 0.36, -0.95, 0, 0, 0xb04a6a); it(0.5, 0.3, 0.36, -0.3, 0, 0, 0x3c6b8f); it(0.6, 0.16, 0.4, 0.7, 0, 0.02, 0x232a36);
  } else if (def.id === 'barbier') {
    it(0.32, 0.36, 0.32, -1.0, 0, 0, 0xcfd6dd); it(0.24, 0.2, 0.24, -0.45, 0, 0.04, 0x8a2f3a); it(0.5, 0.1, 0.34, 0.8, 0, 0, 0x59d3ff);
  } else if (def.id === 'casino') {
    it(0.36, 0.5, 0.36, -0.95, 0, 0, 0xffd166); it(0.36, 0.5, 0.36, -0.42, 0, 0.05, 0xd8312b); it(0.36, 0.5, 0.36, 0.11, 0, -0.04, 0x1f3f75);
  } else if (def.id === 'superette') {
    it(0.42, 0.3, 0.3, -0.9, 0, 0, 0x8ef07a); it(0.34, 0.44, 0.34, -0.3, 0, 0.03, 0xf2c14e); it(0.6, 0.22, 0.4, 0.8, 0, 0, 0xd9dde0);
  } else if (def.id === 'concession') {
    it(0.8, 0.24, 0.42, -0.7, 0, 0, 0xff8a3d); it(0.44, 0.3, 0.3, 0.55, 0, 0, 0xcfd6dd);
  } else if (def.id === 'tuning') {
    addCyl(group, 0.22, 0.5, -0.9, 1.4, 0.02, colorMat(0xc58bff, 0.45, 0.4, 0.7), 14);
    it(0.46, 0.2, 0.3, 0.1, 0, 0.02, 0x262a30); it(0.4, 0.26, 0.36, 0.85, 0, 0, 0x8f96a0);
  } else if (def.id === 'station') {
    it(0.5, 0.3, 0.34, -0.85, 0, 0, 0x56e0c0); it(0.64, 0.2, 0.44, 0.55, 0, 0, 0x1d2126);
  } else if (def.id === 'fourriere') {
    it(0.56, 0.36, 0.4, -0.75, 0, 0, 0x8a8f96); it(0.36, 0.3, 0.3, 0.35, 0, 0.02, 0xffb347);
  }
  // deux petits spots colorés pour la nuit
  for (const sx of [-0.95, 0.95]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), trimMat);
    l.position.set(sx, 2.9, 0.86);
    group.add(l);
  }

  world.scene.add(group);
  world.circles.push({ x, z, r: 1.7, h: 3.4 });
  return { group, y };
}

export function installPlaces(world) {
  const places = [];
  for (const def of PLACE_DEFS) {
    const [bi, bj] = def.block.split(',').map(Number);
    const cx = GRID.CENTERS[bi], cz = GRID.CENTERS[bj];
    const s = SIDE[def.side];
    const along = def.along || 0;
    let x = cx + s.nx * def.out + (s.nx === 0 ? along : 0);
    let z = cz + s.nz * def.out + (s.nz === 0 ? along : 0);
    const spot = world.freeSpot(x, z, 2.0, false);
    x = spot.x; z = spot.z;
    const kiosk = buildKiosk(world, def, x, z);
    places.push({
      ...def, x, z, y: kiosk.y, nx: s.nx, nz: s.nz, face: s.face,
      // point où se tenir devant le comptoir
      px: x + s.nx * 2.15, pz: z + s.nz * 2.15,
    });
  }
  world.places = places;
  return places;
}
