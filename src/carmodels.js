import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCarEnvTexture, createPlateTexture, createCarDecalTexture } from './textures.js';

/* ------------------------------------------------------------------ */
/* Matières partagées                                                  */
/* ------------------------------------------------------------------ */

const envTex = createCarEnvTexture();

export const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x05090e, roughness: 0.04, metalness: 0.2, envMap: envTex, envMapIntensity: 1.9,
  transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.02,
});
export const detailsMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.36, metalness: 0.62, envMap: envTex, envMapIntensity: 1.0,
});
export const wheelMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.5, metalness: 0.32, envMap: envTex, envMapIntensity: 0.75,
});
export const headMaterial = new THREE.MeshStandardMaterial({
  color: 0xfff6e2, emissive: 0xfff0c8, emissiveIntensity: 1.5, roughness: 0.12, metalness: 0.15,
  envMap: envTex, envMapIntensity: 1.3, toneMapped: false,
});
export const plateMaterial = new THREE.MeshStandardMaterial({
  map: createPlateTexture(), roughness: 0.5, metalness: 0.15,
});

const paintCache = new Map();

export function getPaintMaterial(color, T) {
  const util = !!T.util;
  const key = color + (util ? '|u' : '|g');
  let mat = paintCache.get(key);
  if (mat) return mat;
  mat = new THREE.MeshPhysicalMaterial({
    color, metalness: util ? 0.32 : 0.58, roughness: util ? 0.42 : 0.27,
    clearcoat: util ? 0.45 : 1, clearcoatRoughness: util ? 0.22 : 0.05,
    envMap: envTex, envMapIntensity: 1.25,
  });
  paintCache.set(key, mat);
  return mat;
}

export function setCarEnvNight(night) {
  const k = 1 - Math.max(0, Math.min(1, night));
  for (const m of paintCache.values()) m.envMapIntensity = 0.3 + 1.05 * k;
  glassMaterial.envMapIntensity = 0.5 + 1.5 * k;
  detailsMaterial.envMapIntensity = 0.55 + 0.5 * k;
  wheelMaterial.envMapIntensity = 0.45 + 0.35 * k;
  headMaterial.envMapIntensity = 0.5 + 0.8 * k;
}

const decalMats = new Map();
export function getDecalMaterial(kind) {
  let m = decalMats.get(kind);
  if (m) return m;
  let tex;
  if (kind === 'police') tex = createCarDecalTexture('POLICE', '#f4f6f8', '#121a2e', null);
  else if (kind === 'taxi') tex = createCarDecalTexture('NOVA TAXI', '#15181c', '#f2b21f', null);
  else tex = createCarDecalTexture('NOVA RALLY', '#ffffff', '#c0392b', null);
  m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  decalMats.set(kind, m);
  return m;
}

export const plateGeo = new THREE.PlaneGeometry(0.52, 0.13);
export const decalGeo = new THREE.PlaneGeometry(1.5, 0.375);

/* ------------------------------------------------------------------ */
/* Outils de construction géométrique                                  */
/* ------------------------------------------------------------------ */

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function tint(geo, color) {
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (geo.attributes.uv1) geo.deleteAttribute('uv1');
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function bx(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, color);
}

function cy(rt, rb, h, seg, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, color);
}

function tor(R, tube, radSeg, tubSeg, arc, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.TorusGeometry(R, tube, radSeg, tubSeg, arc);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, color);
}

function strut(a, b, w, d, color) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.BoxGeometry(w, len, d);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return tint(g, color);
}

/* Anneau d'une section (super-ellipse) : x (largeur), y (hauteur), à l'abscisse z. */
function ringPts(st, K) {
  const pts = [];
  const yc = (st.yb + st.yt) / 2, hh = (st.yt - st.yb) / 2;
  const n = st.n || 4.2;
  for (let j = 0; j < K; j++) {
    const th = (j / K) * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    const sx = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const sy = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    const ty = (sy + 1) / 2;
    const w = st.w + ((st.wTop ?? st.w) - st.w) * ty;
    pts.push([sx * w, yc + sy * hh]);
  }
  return pts;
}

/* Peau lissée le long de z (carrosserie, pavillon, habitacle). */
function loft(stations, K = 16, caps = true) {
  const pos = [], idx = [];
  const rings = stations.map((s) => ringPts(s, K));
  const m = stations.length;
  for (let i = 0; i < m; i++) for (let j = 0; j < K; j++) pos.push(rings[i][j][0], rings[i][j][1], stations[i].z);
  for (let i = 0; i < m - 1; i++) {
    for (let j = 0; j < K; j++) {
      const a = i * K + j, b = i * K + (j + 1) % K, c = (i + 1) * K + (j + 1) % K, d = (i + 1) * K + j;
      idx.push(a, b, c, a, c, d);
    }
  }
  const addCap = (i, front) => {
    const s = stations[i], r = rings[i];
    const yc = (s.yb + s.yt) / 2;
    const base = pos.length / 3;
    for (let j = 0; j < K; j++) pos.push(r[j][0], r[j][1], s.z);
    const ci = pos.length / 3;
    pos.push(0, yc, s.z);
    for (let j = 0; j < K; j++) {
      const a = base + j, b = base + (j + 1) % K;
      if (front) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  };
  if (caps) { addCap(0, false); addCap(m - 1, true); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/* Roue détaillée : pneu profilé, jante à bâtons, disque, étrier       */
/* ------------------------------------------------------------------ */

const wheelCache = new Map();

export function getWheelGeo(typeKey, T) {
  let g = wheelCache.get(typeKey);
  if (g) return g;
  const r = T.wheelR, tw = T.wheelW ?? 0.25, hw = tw / 2;
  const parts = [];
  // pneu : profil complet avec sculptures (lathe autour de l'axe Y, puis couché sur X)
  const prof = [
    [r * 0.56, -hw], [r * 0.90, -hw], [r * 0.985, -hw * 0.80], [r, -hw * 0.55],
    [r * 0.972, -hw * 0.42], [r, -hw * 0.30], [r * 0.972, -hw * 0.18], [r, -hw * 0.06],
    [r * 0.972, hw * 0.06], [r, hw * 0.18], [r * 0.972, hw * 0.30], [r, hw * 0.42],
    [r * 0.985, hw * 0.80], [r * 0.90, hw], [r * 0.56, hw],
  ];
  const tire = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 18);
  tire.rotateZ(Math.PI / 2);
  tint(tire, 0x121317);
  parts.push(tire);
  // flanc / lèvre de jante
  parts.push(tor(r * 0.64, 0.024, 5, 14, Math.PI * 2, 0xb9c0c7, hw * 0.86, 0, 0, 0, Math.PI / 2, 0));
  parts.push(cy(r * 0.63, r * 0.63, tw * 0.62, 16, 0x8f969d, hw * 0.25, 0, 0, 0, 0, Math.PI / 2));
  // disque de frein + étrier
  parts.push(cy(r * 0.48, r * 0.48, 0.035, 16, 0x848b92, hw * 0.12, 0, 0, 0, 0, Math.PI / 2));
  parts.push(bx(0.08, 0.15, 0.11, 0xc23a2c, hw * 0.18, r * 0.36, -r * 0.12));
  // bâtons (5 branches doubles)
  const spokes = 5;
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2;
    for (const off of [-0.085, 0.085]) {
      const a2 = a + off;
      const p0 = new THREE.Vector3(hw * 0.34, Math.sin(a) * r * 0.16, Math.cos(a) * r * 0.16);
      const p1 = new THREE.Vector3(hw * 0.78, Math.sin(a2) * r * 0.60, Math.cos(a2) * r * 0.60);
      parts.push(strut(p0, p1, 0.062, 0.055, 0xcfd5db));
    }
  }
  // moyeu + cache central
  parts.push(cy(r * 0.21, r * 0.24, 0.10, 14, 0xc3c9cf, hw * 0.45, 0, 0, 0, 0, Math.PI / 2));
  parts.push(cy(r * 0.10, r * 0.10, 0.05, 12, 0x23272c, hw * 0.70, 0, 0, 0, 0, Math.PI / 2));
  g = mergeGeometries(parts, false);
  g.userData.sharedGeo = true;
  wheelCache.set(typeKey, g);
  return g;
}

/* ------------------------------------------------------------------ */
/* Modèle complet d'une voiture                                        */
/* ------------------------------------------------------------------ */

const modelCache = new Map();

const NOSE_DROP = { sedan: 0.11, sports: 0.17, taxi: 0.11, suv: 0.14, van: 0.09, pickup: 0.13, police: 0.11, rally: 0.13 };

export function getCarModel(typeKey, T) {
  let M = modelCache.get(typeKey);
  if (M) return M;
  const L = T.L, W = T.W, r = T.wheelR;
  const base = r * 0.82 - 0.02;
  const belt = r * 0.82 + T.bodyH;
  const zip = -L / 2, zop = L / 2;
  const hoodStart = zop - L * T.hoodLen;
  const trunkStart = zip + L * T.trunkLen;
  const noseDrop = NOSE_DROP[typeKey] ?? 0.12;
  const offroad = !!T.offroad || T.pickup === true || !!T.util;
  const darkTrim = 0x131619, cladding = 0x1b1e23, chrome = 0xc6ccd3, paintRoof = T.police ? 0x15181d : null;

  const topAt = (z) => {
    let y = belt;
    if (z > hoodStart) {
      const k = Math.min(1, (z - hoodStart) / Math.max(0.1, zop - hoodStart));
      y -= noseDrop * Math.pow(k, 1.6);
    }
    if (!T.cargo && !T.bed && z < trunkStart) {
      const k = Math.min(1, (trunkStart - z) / Math.max(0.1, trunkStart - zip));
      y -= 0.055 * k * k;
    }
    return y;
  };
  const botAt = (z) => {
    let y = base;
    const dn = zop - z, dt = z - zip;
    if (dn < 0.55) { const k = 1 - dn / 0.55; y += 0.16 * k * k; }
    if (dt < 0.48) { const k = 1 - dt / 0.48; y += 0.11 * k * k; }
    return y;
  };
  const halfW = (z) => {
    const dEnd = Math.min(z - zip, zop - z);
    const rad = 0.42;
    let k = 1;
    if (dEnd < rad) { const u = 1 - dEnd / rad; k = 1 - 0.36 * Math.pow(u, 1.8); }
    const fr = Math.max(0, z) / zop, bk = Math.max(0, -z) / zop;
    k *= 1 - 0.045 * Math.pow(fr, 2.6) - 0.03 * Math.pow(bk, 2.6);
    return (W / 2) * k;
  };

  const paintParts = [], detailParts = [], glassParts = [], headParts = [], tailParts = [];

  // --- carrosserie : peau lissée sur 28 stations ---
  {
    const K = 16, NS = 28;
    const st = [];
    for (let i = 0; i < NS; i++) {
      const u = i / (NS - 1);
      const z = zip + 0.005 + u * (L - 0.01);
      st.push({ z, w: halfW(z), yb: botAt(z), yt: topAt(z), n: 4.4 });
    }
    paintParts.push(tint(loft(st, K, true), 0xffffff));
  }

  // --- habitacle : vitres, pavillon, montants ---
  const cabZ = T.cabZ, cabLen = T.cabLen, cabH = T.cabH;
  let zR = cabZ - cabLen / 2, zF = cabZ + cabLen / 2;
  let zTR = cabZ + T.roofShift - T.topLen / 2, zTF = cabZ + T.roofShift + T.topLen / 2;
  zTR = Math.max(zR + 0.2, Math.min(zF - 0.55, zTR));
  zTF = Math.max(zTR + 0.35, Math.min(zF - 0.12, zTF));
  const wB = halfW(cabZ) * 0.94;
  const wT = wB * T.topRatio;
  const roofY = belt + cabH;
  {
    const h0 = belt - 0.03, hTop = belt + cabH * 0.10;
    const stations = [
      { z: zR, w: wB, wTop: wB * 0.97, yb: h0, yt: hTop, n: 4 },
      { z: zTR, w: wB, wTop: wT, yb: h0, yt: roofY, n: 4 },
      { z: zTR + (zTF - zTR) * 0.33, w: wB, wTop: wT, yb: h0, yt: roofY + 0.025, n: 4 },
      { z: zTR + (zTF - zTR) * 0.67, w: wB, wTop: wT, yb: h0, yt: roofY + 0.025, n: 4 },
      { z: zTF, w: wB, wTop: wT, yb: h0, yt: roofY, n: 4 },
      { z: zF, w: wB, wTop: wB * 0.97, yb: h0, yt: hTop, n: 4 },
    ];
    glassParts.push(loft(stations, 14, true));
    // pavillon peint, légèrement bombé
    const roofSt = [
      { z: zTR - 0.035, w: wT * 0.985 + 0.012, yb: roofY - 0.02, yt: roofY + 0.018, n: 4 },
      { z: zTR + 0.10, w: wT + 0.016, yb: roofY - 0.02, yt: roofY + 0.056, n: 4 },
      { z: (zTR + zTF) * 0.5, w: wT + 0.02, yb: roofY - 0.02, yt: roofY + 0.068, n: 4 },
      { z: zTF - 0.10, w: wT + 0.016, yb: roofY - 0.02, yt: roofY + 0.056, n: 4 },
      { z: zTF + 0.035, w: wT * 0.985 + 0.012, yb: roofY - 0.02, yt: roofY + 0.018, n: 4 },
    ];
    paintParts.push(tint(loft(roofSt, 14, true), paintRoof ?? 0xffffff));
    // montants A et C peints, montant B noir
    for (const sx of [-1, 1]) {
      paintParts.push(strut(
        new THREE.Vector3(sx * wB * 0.97, belt + 0.01, zF - 0.02),
        new THREE.Vector3(sx * wT * 0.96, roofY - 0.025, zTF - 0.012), 0.075, 0.075, paintRoof ?? 0xffffff));
      paintParts.push(strut(
        new THREE.Vector3(sx * wB * 0.97, belt + 0.01, zR + 0.02),
        new THREE.Vector3(sx * wT * 0.96, roofY - 0.025, zTR + 0.012), 0.10, 0.08, paintRoof ?? 0xffffff));
      const zb = cabZ - cabLen * 0.03;
      detailParts.push(strut(
        new THREE.Vector3(sx * wB * 0.985, belt + 0.01, zb),
        new THREE.Vector3(sx * wT * 0.985, roofY - 0.03, zb), 0.065, 0.06, 0x0d0f12));
      // entourage chromé de la vitre (ligne de ceinture)
      detailParts.push(strut(
        new THREE.Vector3(sx * (wB + 0.012), belt + 0.035, zR + 0.02),
        new THREE.Vector3(sx * (wB + 0.012), belt + 0.035, zF - 0.02), 0.028, 0.04, chrome));
    }
  }

  // --- bas de caisse, soubassement, passages de roues ---
  detailParts.push(bx(W * 0.90, 0.07, L * 0.84, 0x0a0b0d, 0, base + 0.03, 0));
  for (const sx of [-1, 1]) {
    detailParts.push(bx(0.055, 0.09, T.wheelbase - 0.35, darkTrim, sx * (W / 2 - 0.005), base + 0.045, 0));
  }

  // roues : passages sombres + élargisseurs d'aile
  const zW = T.wheelbase / 2;
  for (const [sx, zc] of [[-1, zW], [1, zW], [-1, -zW], [1, -zW]]) {
    const Rf = r + 0.064;
    const flareGeo = tor(Rf, 0.04, 6, 14, Math.PI, offroad ? cladding : 0xffffff,
      sx * (W / 2 - 0.022), r + 0.005, zc, 0, Math.PI / 2, 0);
    if (offroad) detailParts.push(flareGeo); else paintParts.push(flareGeo);
    // passage de roue intérieur (fond sombre)
    detailParts.push(cy(r + 0.05, r + 0.05, 0.10, 14, 0x0b0c0e, sx * (W / 2 - 0.16), r, zc, 0, 0, Math.PI / 2));
  }

  // --- intérieur (visible à travers les vitres) ---
  {
    const yIn = belt - 0.05;
    detailParts.push(bx(W * 0.66, 0.05, cabLen * 0.86, 0x0d0f11, 0, yIn, cabZ));
    // planche de bord
    detailParts.push(bx(W * 0.74, 0.16, 0.34, 0x14171b, 0, belt + 0.03, cabZ + cabLen * 0.36));
    // sièges avant (hauteur adaptée à la garde au toit)
    const bh = Math.max(0.2, Math.min(0.42, cabH - 0.20));
    const bTop = yIn + 0.13 + bh;
    for (const sx of [-0.37, 0.37]) {
      detailParts.push(bx(0.46, 0.12, 0.48, 0x23272d, sx, yIn + 0.10, cabZ + cabLen * 0.06));
      detailParts.push(bx(0.44, bh, 0.11, 0x23272d, sx, yIn + 0.13 + bh / 2, cabZ + cabLen * 0.06 - 0.24, -0.14));
      detailParts.push(bx(0.22, 0.09, 0.075, 0x23272d, sx, Math.min(bTop + 0.03, roofY - 0.10), cabZ + cabLen * 0.06 - 0.345, -0.14));
    }
    // banquette arrière (sauf van)
    if (!T.cargo) {
      detailParts.push(bx(W * 0.62, 0.12, 0.46, 0x23272d, 0, yIn + 0.10, cabZ - cabLen * 0.26));
      detailParts.push(bx(W * 0.60, bh, 0.11, 0x23272d, 0, yIn + 0.13 + bh / 2, cabZ - cabLen * 0.26 - 0.24, -0.12));
    }
    // volant
    detailParts.push(tor(0.165, 0.022, 5, 12, Math.PI * 2, 0x191c20, 0.37, belt + 0.13, cabZ + cabLen * 0.30, -1.05, 0, 0));
    detailParts.push(cy(0.03, 0.03, 0.20, 6, 0x191c20, 0.37, belt + 0.10, cabZ + cabLen * 0.34, -1.05, 0, 0));
  }

  // --- rétroviseurs, poignées ---
  const midW = halfW(cabZ);
  for (const sx of [-1, 1]) {
    const my = belt + cabH * 0.22, mz = cabZ + cabLen * 0.30;
    paintParts.push(bx(0.17, 0.10, 0.13, paintRoof ?? 0xffffff, sx * (midW + 0.085), my, mz));
    detailParts.push(bx(0.08, 0.04, 0.055, darkTrim, sx * (midW + 0.012), my - 0.01, mz));
    detailParts.push(bx(0.02, 0.075, 0.10, 0x9db1c4, sx * (midW + 0.168), my, mz - 0.004));
    // poignées de porte
    detailParts.push(bx(0.028, 0.036, 0.17, chrome, sx * (halfW(cabZ + 0.15) + 0.011), belt - 0.105, cabZ + 0.18));
    if (cabLen > 2.25) detailParts.push(bx(0.028, 0.036, 0.17, chrome, sx * (halfW(cabZ - 0.75) + 0.011), belt - 0.105, cabZ - 0.62));
  }

  // --- face avant : calandre, entrées d'air, lèvre, optiques ---
  const yFT = topAt(zop), yFB = botAt(zop);
  const Hf = Math.max(0.2, yFT - yFB);
  {
    const gy = yFB + Hf * 0.58;
    detailParts.push(bx(W * 0.44, Hf * 0.34, 0.06, 0x07090b, 0, gy, zop - 0.008));
    for (let i = -1; i <= 1; i++) detailParts.push(bx(W * 0.40, 0.018, 0.075, 0xaab0b7, 0, gy + i * Hf * 0.095, zop - 0.006));
    detailParts.push(cy(0.055, 0.055, 0.03, 12, 0xd6dbe0, 0, gy + Hf * 0.10, zop + 0.022, Math.PI / 2, 0, 0));
    // entrée d'air basse + lèvre
    detailParts.push(bx(W * (typeKey === 'sports' ? 0.72 : 0.6), Hf * 0.22, 0.055, 0x08090b, 0, yFB + Hf * 0.14, zop - 0.012));
    detailParts.push(bx(W * 0.86, 0.045, 0.22, 0x0f1114, 0, yFB - 0.012, zop - 0.07));
    // optiques : deux blocs par phare + bandeau LED
    for (const sx of [-1, 1]) {
      const hx = sx * (W / 2 - 0.30);
      const lens = new THREE.BoxGeometry(0.32, 0.085, 0.09);
      lens.rotateY(-sx * 0.22);
      lens.translate(hx + sx * 0.02, yFT - 0.085, zop - 0.028);
      headParts.push(tint(lens, 0xffffff));
      const lens2 = new THREE.BoxGeometry(0.15, 0.06, 0.09);
      lens2.rotateY(-sx * 0.12);
      lens2.translate(hx - sx * 0.20, yFT - 0.082, zop - 0.006);
      headParts.push(tint(lens2, 0xffffff));
      const drl = new THREE.BoxGeometry(0.30, 0.018, 0.085);
      drl.rotateY(-sx * 0.22);
      drl.translate(hx + sx * 0.02, yFT - 0.036, zop - 0.024);
      headParts.push(tint(drl, 0xffffff));
      detailParts.push(bx(0.36, 0.115, 0.05, 0x0d0f12, hx + sx * 0.02, yFT - 0.07, zop - 0.045, 0, -sx * 0.22, 0));
      // antibrouillard
      const fog = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10);
      fog.rotateX(Math.PI / 2);
      fog.translate(sx * (W / 2 - 0.33), yFB + Hf * 0.34, zop + 0.004);
      headParts.push(tint(fog, 0xffffff));
    }
  }

  // --- face arrière : feux, diffuseur, échappements ---
  const yRT = topAt(zip), yRB = botAt(zip);
  const Hr = Math.max(0.2, yRT - yRB);
  {
    for (const sx of [-1, 1]) {
      const tx = sx * (W / 2 - 0.36);
      const tl = new THREE.BoxGeometry(0.42, 0.095, 0.05);
      tl.rotateY(sx * 0.2);
      tl.translate(tx, yRT - 0.10, zip - 0.006);
      tailParts.push(tint(tl, 0xffffff));
      detailParts.push(bx(0.46, 0.125, 0.04, 0x0d0f12, tx, yRT - 0.10, zip + 0.004, 0, sx * 0.2, 0));
      // feux de recul (petit verre clair)
      detailParts.push(bx(0.10, 0.04, 0.03, 0xe4e7ea, tx - sx * 0.14, yRT - 0.10, zip - 0.012));
    }
    // bandeau lumineux central
    tailParts.push(tint(new THREE.BoxGeometry(W * 0.5, 0.032, 0.035).translate(0, yRT - 0.10, zip - 0.004), 0xffffff));
    // diffuseur + échappements
    detailParts.push(bx(W * 0.84, Hr * 0.26, 0.07, darkTrim, 0, yRB + Hr * 0.18, zip + 0.006));
    for (const sx of [-0.3, 0.3]) detailParts.push(bx(0.03, Hr * 0.22, 0.09, 0x07080a, sx, yRB + Hr * 0.16, zip + 0.012));
    const exN = typeKey === 'sports' ? 2 : 1;
    for (const sx of [-1, 1]) {
      const ex = new THREE.CylinderGeometry(0.048, 0.055, 0.11, 12);
      ex.rotateX(Math.PI / 2);
      ex.translate(sx * (exN === 2 ? 0.42 : 0.36), yRB + 0.05, zip - 0.03);
      detailParts.push(tint(ex, 0xc9ced3));
      const exIn = new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10);
      exIn.rotateX(Math.PI / 2);
      exIn.translate(sx * (exN === 2 ? 0.42 : 0.36), yRB + 0.05, zip - 0.055);
      detailParts.push(tint(exIn, 0x0a0b0d));
    }
  }

  // --- éléments propres au type ---
  if (T.spoiler) {
    const yS = topAt(zip + 0.30) + 0.17;
    paintParts.push(bx(W * 0.80, 0.042, 0.30, 0xffffff, 0, yS, zip + 0.28));
    for (const sx of [-1, 1]) {
      detailParts.push(bx(0.05, 0.17, 0.10, darkTrim, sx * W * 0.30, yS - 0.085, zip + 0.28));
      detailParts.push(bx(0.03, 0.13, 0.32, typeKey === 'rally' ? 0xffffff : 0xffffff, sx * W * 0.405, yS + 0.02, zip + 0.28));
    }
  }
  if (typeKey === 'sports') {
    // prises d'air latérales et écope de capot
    for (const sx of [-1, 1]) detailParts.push(bx(0.04, 0.14, 0.36, 0x08090b, sx * (W / 2 - 0.006), base + T.bodyH * 0.72, cabZ - 0.78));
    detailParts.push(bx(0.44, 0.05, 0.52, 0x090a0c, 0, topAt(zop - 1.0) + 0.028, zop - 1.0, 0.085, 0, 0));
  }
  if (typeKey === 'police') {
    // capot et coffre noirs, barre de poussée
    const hz = (hoodStart + zop) / 2;
    detailParts.push(bx(W * 0.60, 0.07, (zop - hoodStart) * 0.66, 0x14171c, 0, topAt(hz) + 0.018, hz, Math.atan2(noseDrop * 0.8, (zop - hoodStart)), 0, 0));
    if (!T.cargo && T.trunkLen > 0.08) {
      const tz = (trunkStart + zip) / 2;
      detailParts.push(bx(W * 0.60, 0.07, (trunkStart - zip) * 0.62, 0x14171c, 0, topAt(tz) + 0.018, tz, 0, 0, 0));
    }
    detailParts.push(bx(0.98, 0.06, 0.28, darkTrim, 0, roofY + 0.085, cabZ + T.roofShift));
    for (const sx of [-1, 1]) {
      detailParts.push(bx(0.05, 0.36, 0.05, 0x15181d, sx * 0.33, yFB + Hf * 0.44, zop + 0.10));
      detailParts.push(bx(0.05, 0.05, 0.17, 0x15181d, sx * 0.33, yFB + Hf * 0.44, zop + 0.035));
    }
    detailParts.push(bx(W * 0.5, 0.045, 0.045, 0x15181d, 0, yFB + Hf * 0.60, zop + 0.10));
    detailParts.push(bx(W * 0.5, 0.045, 0.045, 0x15181d, 0, yFB + Hf * 0.26, zop + 0.10));
    // caisse noire sur les flancs (livrée bicolore)
    for (const sx of [-1, 1]) detailParts.push(bx(0.028, T.bodyH * 0.4, cabLen * 0.62, 0x14171c, sx * (W / 2 + 0.004), base + T.bodyH * 0.32, cabZ));
  }
  if (typeKey === 'rally') {
    // bavettes, écope de toit, projecteurs additionnels
    for (const [sx, zc] of [[-1, zW], [1, zW], [-1, -zW], [1, -zW]]) {
      detailParts.push(bx(0.27, 0.20, 0.03, 0x101216, sx * (W / 2 - 0.12), r * 0.5, zc - r - 0.02));
    }
    detailParts.push(bx(0.34, 0.07, 0.26, 0x15181d, 0, roofY + 0.075, zTF - 0.42));
    detailParts.push(bx(0.46, 0.05, 0.30, 0x101216, 0, topAt(zop - 1.0) + 0.03, zop - 1.0, 0.075, 0, 0));
    for (const sx of [-0.22, 0.0, 0.22]) {
      const l = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12);
      l.rotateX(Math.PI / 2);
      l.translate(sx, yFT - 0.05, zop + 0.055);
      headParts.push(tint(l, 0xffffff));
    }
  }
  if (typeKey === 'suv') {
    // barres de toit
    for (const sx of [-1, 1]) {
      detailParts.push(strut(new THREE.Vector3(sx * (wT - 0.09), roofY + 0.10, zTR + 0.12),
        new THREE.Vector3(sx * (wT - 0.10), roofY + 0.10, zTF - 0.12), 0.045, 0.045, 0x23272c));
      for (const zz of [zTR + 0.22, zTF - 0.22]) detailParts.push(bx(0.05, 0.08, 0.06, 0x23272c, sx * (wT - 0.09), roofY + 0.05, zz));
    }
    // marchepieds
    for (const sx of [-1, 1]) detailParts.push(bx(0.16, 0.045, T.wheelbase - 0.7, 0x1a1d21, sx * (W / 2 - 0.03), base - 0.01, 0));
  }
  if (T.bed) {
    const bedLen = L * T.trunkLen, bedC = zip + bedLen / 2 + 0.05;
    detailParts.push(bx(W * 0.80, 0.04, bedLen - 0.16, 0x1b1e22, 0, belt + 0.012, bedC));
    for (const sx of [-1, 1]) detailParts.push(bx(0.07, 0.09, bedLen - 0.06, 0x14171b, sx * (W / 2 - 0.07), belt + 0.045, bedC));
    detailParts.push(bx(W * 0.86, 0.09, 0.07, 0x14171b, 0, belt + 0.045, zip + 0.05));
    detailParts.push(bx(0.16, 0.035, 0.03, chrome, 0, belt - 0.06, zip - 0.008));
  }
  if (T.cargo) {
    // fourgon : aération de toit, échelle arrière, marche arrière
    paintParts.push(bx(0.5, 0.05, 0.55, 0xd7dbde, 0, roofY + 0.075, zTR + 0.6));
    for (const sx of [-1, 1]) {
      detailParts.push(strut(new THREE.Vector3(sx * (wT - 0.10), roofY + 0.085, zTR + 0.15),
        new THREE.Vector3(sx * (wT - 0.10), roofY + 0.085, zTF - 0.15), 0.035, 0.035, 0x2a2e33));
    }
    detailParts.push(bx(W * 0.7, 0.06, 0.14, 0x1a1d21, 0, yRB + 0.03, zip - 0.05));
    detailParts.push(bx(0.03, Hr * 0.7, 0.02, 0x0b0c0e, 0, yRB + Hr * 0.52, zip - 0.004));
  }
  if (T.taxi) {
    detailParts.push(bx(0.6, 0.035, 0.24, 0x191c20, 0, roofY + 0.076, cabZ + T.roofShift));
    const sign = new THREE.BoxGeometry(0.56, 0.16, 0.20);
    sign.translate(0, roofY + 0.17, cabZ + T.roofShift);
    headParts.push(tint(sign, 0xffffff));
  }

  // --- fusion des géométries ---
  const paintAll = [];
  for (const g of paintParts) {
    if (!g.attributes.color) tint(g, 0xffffff);
    paintAll.push(g);
  }
  const paintGeo = mergeGeometries(paintAll, false);
  stripColor(paintGeo);
  const detailsGeo = mergeGeometries(detailParts, false);
  const glassGeo = mergeGeometries(glassParts, false);
  const headGeo = mergeGeometries(headParts, false);
  stripColor(headGeo);
  const tailGeo = mergeGeometries(tailParts, false);
  stripColor(tailGeo);

  for (const g of [paintGeo, detailsGeo, glassGeo, headGeo, tailGeo]) g.userData.sharedGeo = true;

  M = {
    paint: paintGeo, details: detailsGeo, glass: glassGeo, head: headGeo, tail: tailGeo,
    plateFront: { y: yFB + Hf * 0.30, z: zop - 0.005 },
    plateRear: { y: yRT - 0.27, z: zip + 0.002 },
    decal: { y: base + T.bodyH * 0.60, z: cabZ - 0.06, x: W / 2 + 0.006 },
    siren: { y: roofY + 0.185, z: cabZ + T.roofShift },
    roofY, belt, base, hoodStart, trunkStart, cabZ, zR, zF,
  };
  modelCache.set(typeKey, M);
  return M;
}

function stripColor(g) {
  if (g.attributes.color) g.deleteAttribute('color');
}

export { mergeGeometries };
