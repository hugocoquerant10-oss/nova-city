import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  makeRng, createAsphaltTexture, createSidewalkTexture, createConcreteTexture, createGrassTexture,
  createGravelTexture, createFacadeSet, createStorefrontSet, createBillboardTexture,
  createSignAtlas, SHOP_BAY_COUNT, SHOP_AWNING, SHOP_WIDTH, SHOP_AWN_TYPE,
  createSignTexture, createGlowTexture, createWoodTexture, createStoneTexture, createBrickWallTexture,
  createRoofTexture, createMetalTexture, createLeafTexture,
} from './textures.js';

// Colore un jeu de sommets : permet de fusionner beaucoup de petits décors colorés
// (stores, balcons, volets, toits…) en un seul mesh, donc un seul appel de rendu.
function paintGeo(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// Ajoute une boîte colorée dans un bucket (géométrie fusionnée plus tard).
function cBox(bucket, w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  bucket.push(paintGeo(g, color));
}
function cCyl(bucket, rt, rb, h, x, y, z, color, seg = 8) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  bucket.push(paintGeo(g, color));
}
// Toit en pointe (pyramide / hanche) : base rectangulaire w x d, hauteur h.
function hipRoofGeo(w, d, h, x, y, z, color, ry = 0) {
  const g = new THREE.ConeGeometry(1, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.7071, h, d * 0.7071);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  return paintGeo(g, color);
}

// Toit à pans avec faîtage : couvre toute l'emprise du bâtiment (aucun plateau en saillie).
// base w x d, hauteur h ; le faîtage est le long du plus grand côté.
function hipRidgeGeo(w, d, h, x, y, z, color) {
  const alongX = w >= d;
  const L = alongX ? w : d, S = alongX ? d : w;
  const half = Math.max(0, (L - S) / 2);
  const b0 = [-L / 2, 0, -S / 2], b1 = [L / 2, 0, -S / 2], b2 = [L / 2, 0, S / 2], b3 = [-L / 2, 0, S / 2];
  const r0 = [-half, h, 0], r1 = [half, h, 0];
  const tris = [
    b3, b2, r1, b3, r1, r0,   // pan sud
    b1, b0, r0, b1, r0, r1,   // pan nord
    b2, b1, r1,               // croupe est
    b0, b3, r0,               // croupe ouest
  ];
  const pos = new Float32Array(tris.length * 3);
  const uv = new Float32Array(tris.length * 2);
  for (let i = 0; i < tris.length; i++) {
    const p = tris[i];
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    uv[i * 2] = (p[0] + p[2]) * 0.09; uv[i * 2 + 1] = (p[1] * 1.4 + p[2]) * 0.09;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  if (!alongX) g.rotateY(Math.PI / 2);
  g.translate(x, y, z);
  return paintGeo(g, color);
}

// Toit mansardé : tronc de pyramide à pans raides (base w x d, sommet réduit de topRatio), avec son faîtage plat.
function mansardGeo(w, d, h, topRatio, x, y, z, color) {
  const g = new THREE.CylinderGeometry(topRatio, 1, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.7071, h, d * 0.7071);
  g.translate(x, y + h / 2, z);
  return paintGeo(g, color);
}

// Injecte une oscillation de vent dans le shader d'un matériau de feuillage (instance ou normale).
function applyWind(mat, uniforms, strength = 1, baseH = 1.6) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 wOrigin = vec3(0.0);
        #endif
        float wH = max(0.0, position.y - ${baseH.toFixed(2)});
        float wSway = sin(uWindTime * 1.25 + wOrigin.x * 0.37 + wOrigin.z * 0.29) * 0.62
                    + sin(uWindTime * 2.2 + wOrigin.z * 0.7 + position.y * 0.8) * 0.38;
        transformed.x += wSway * wH * ${(0.032 * strength).toFixed(4)} * uWindStrength;
        transformed.z += cos(uWindTime * 1.05 + wOrigin.x * 0.43) * wH * ${(0.022 * strength).toFixed(4)} * uWindStrength;`);
  };
  mat.customProgramCacheKey = () => 'novawind' + strength + '_' + baseH;
}

// Espèces d'arbres : tronc + branches et 1 ou 2 étages de feuillage
function makeTreeGeos(kind) {
  const trunks = [], leafA = [], leafB = [];
  const blob = (list, r, x, y, z, sx = 1, sy = 1, sz = 1, detail = 1) => {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(sx, sy, sz); g.translate(x, y, z); list.push(g);
  };
  const branch = (x, y, z, len, rx, rz) => {
    const g = new THREE.CylinderGeometry(0.05, 0.115, len, 6);
    g.translate(0, len / 2, 0); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); trunks.push(g);
  };
  const trunk = (rb, rt, h, seg = 8) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, h / 2, 0); trunks.push(g); };
  const roots = () => {
    for (let k = 0; k < 4; k++) {
      const g = new THREE.CylinderGeometry(0.07, 0.17, 0.8, 6);
      g.translate(0, 0.32, 0); g.rotateZ(0.52); g.rotateY(k * Math.PI / 2 + 0.45); trunks.push(g);
    }
  };
  if (kind === 'oak') {
    trunk(0.32, 0.18, 3.4); roots();
    branch(0.1, 2.6, 0, 1.6, 0.35, -0.85); branch(-0.05, 2.9, 0.05, 1.5, -0.3, 0.9); branch(0, 3.1, -0.05, 1.4, 0.72, 0.1);
    blob(leafA, 1.75, 0, 5.0, 0, 1.15, 1.05, 1.15);
    blob(leafA, 1.3, 1.15, 4.35, 0.35, 1.1, 0.9, 1.1);
    blob(leafA, 1.25, -1.05, 4.45, -0.3, 1.1, 0.9, 1.05);
    blob(leafA, 1.15, 0.2, 5.9, -0.2, 1.05, 0.95, 1.05);
    blob(leafB, 1.15, 0.3, 4.15, 1.0, 1.05, 0.9, 1.05);
    blob(leafB, 1.1, -0.5, 4.25, -1.0, 1.05, 0.9, 1.05);
    blob(leafB, 1.25, 0, 5.05, 0, 1.08, 1.0, 1.08);
  } else if (kind === 'maple') {
    trunk(0.28, 0.16, 4.1); roots();
    branch(0.08, 3.1, 0, 1.5, 0.4, -0.7); branch(-0.05, 3.5, 0, 1.4, -0.35, 0.75);
    blob(leafA, 1.55, 0, 5.9, 0, 1.05, 1.15, 1.05);
    blob(leafA, 1.2, 0.95, 5.2, 0.3, 1.05, 1.0, 1.05);
    blob(leafA, 1.15, -0.9, 5.3, -0.25, 1.05, 1.0, 1.05);
    blob(leafA, 1.05, 0.15, 7.0, -0.1, 1.0, 1.05, 1.0);
    blob(leafB, 1.05, 0.25, 5.0, 0.9, 1.0, 0.95, 1.0);
    blob(leafB, 1.0, -0.4, 5.1, -0.9, 1.0, 0.95, 1.0);
  } else if (kind === 'birch') {
    trunk(0.16, 0.09, 5.2, 7);
    branch(0.04, 4.0, 0, 1.4, 0.45, -0.55); branch(-0.03, 4.6, 0, 1.2, -0.4, 0.6);
    blob(leafA, 1.15, 0.35, 6.2, 0.1, 1.0, 1.15, 1.0);
    blob(leafA, 0.95, -0.45, 5.5, -0.2, 1.0, 1.1, 1.0);
    blob(leafA, 0.9, 0.15, 7.15, 0, 1.0, 1.15, 1.0);
    blob(leafB, 0.9, -0.25, 6.4, 0.55, 1.0, 1.05, 1.0);
    blob(leafB, 0.85, 0.55, 5.5, -0.5, 1.0, 1.05, 1.0);
  } else if (kind === 'pine') {
    trunk(0.26, 0.12, 4.4, 7); roots();
    const cone = (r, h, y) => { const g = new THREE.ConeGeometry(r, h, 9); g.translate(0, y, 0); leafA.push(g); };
    cone(2.1, 2.6, 3.5); cone(1.75, 2.4, 4.75); cone(1.35, 2.2, 5.95); cone(0.9, 2.0, 7.05);
  } else if (kind === 'cypress') {
    trunk(0.2, 0.12, 1.8, 7); roots();
    const g = new THREE.IcosahedronGeometry(0.95, 1);
    g.scale(0.95, 2.9, 0.95); g.translate(0, 4.4, 0); leafA.push(g);
  }
  return {
    trunk: mergeGeometries(trunks, false),
    leafA: leafA.length ? mergeGeometries(leafA, false) : null,
    leafB: leafB.length ? mergeGeometries(leafB, false) : null,
  };
}
// Espèce choisie selon le quartier et le numéro de l'arbre
function treeSpeciesFor(t) {
  const h = t.hue;
  const inPark = GRID.PARK_BLOCKS.some((k) => {
    const [bi, bj] = k.split(',').map(Number);
    return Math.abs(t.x - GRID.CENTERS[bi]) < 28 && Math.abs(t.z - GRID.CENTERS[bj]) < 28;
  });
  if (inPark) return h < 0.38 ? 'oak' : h < 0.62 ? 'maple' : h < 0.8 ? 'birch' : h < 0.9 ? 'pine' : 'cypress';
  if (t.z > 152 && t.x < 76) return h < 0.32 ? 'cypress' : h < 0.62 ? 'pine' : h < 0.86 ? 'oak' : 'birch';
  if (t.x > 152 && t.z < 76) return h < 0.5 ? 'birch' : h < 0.8 ? 'maple' : 'oak';
  if (t.x < -76 && t.z < -76) return h < 0.45 ? 'oak' : h < 0.7 ? 'maple' : h < 0.88 ? 'birch' : 'pine';
  return h < 0.4 ? 'oak' : h < 0.66 ? 'maple' : h < 0.84 ? 'birch' : 'pine';
}
const TREE_TINTS = {
  oak: { trunk: 0xa17a55, hue: 0.27, sat: 0.45, lum: 0.3 },
  maple: { trunk: 0x8f6849, hue: 0.17, sat: 0.55, lum: 0.36 },
  birch: { trunk: 0xe4ded1, hue: 0.24, sat: 0.5, lum: 0.36 },
  pine: { trunk: 0x6d4e38, hue: 0.36, sat: 0.42, lum: 0.23 },
  cypress: { trunk: 0x74593f, hue: 0.33, sat: 0.4, lum: 0.2 },
};

export const GRID = {
  ROADS: [-304, -228, -152, -76, 0, 76, 152, 228, 304],
  CENTERS: [-266, -190, -114, -38, 38, 114, 190, 266],
  BLOCK_HALF: 29,
  ROAD_HALF: 9,
  LANE: 3.2,
  PARK: 7.65,
  BOUNDS: 325.6,
  CURB: 0.16,
  PARK_BLOCKS: ['2,2', '5,5'],
  LOT_BLOCK: '5,2',
  BASE_BLOCK: '7,7',
  GARAGE: { x: 114, z: -104 },
};

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_Position.z = gl_Position.w;
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 bottomColor;
uniform vec3 sunColor;
uniform vec3 cloudColor;
uniform vec3 sunDir;
uniform vec3 moonDir;
uniform float uNight;
uniform float uTime;
uniform float uCloudCover;
varying vec3 vDir;

float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
float hash31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }

void main() {
  vec3 sd = normalize(vDir);
  float y = sd.y;
  float h = clamp(y, 0.0, 1.0);
  vec3 col = mix(horizonColor, topColor, pow(h, 0.52));
  if (y < 0.0) {
    col = mix(horizonColor, bottomColor, clamp(-y * 5.0, 0.0, 1.0));
  }

  // stars
  vec3 sp = sd * 115.0;
  vec3 cell = floor(sp);
  vec3 f = fract(sp) - 0.5;
  float sh = hash31(cell);
  float star = smoothstep(0.991, 0.9995, sh) * smoothstep(0.3, 0.0, length(f));
  star *= 0.55 + 0.45 * sin(uTime * 2.0 + sh * 240.0);
  col += vec3(0.78, 0.87, 1.0) * star * uNight * smoothstep(0.02, 0.3, y) * 1.15;

  // sun
  vec3 sdn = normalize(sunDir);
  float sunD = max(dot(sd, sdn), 0.0);
  float sunVis = smoothstep(-0.16, 0.03, sdn.y);
  col += sunColor * (pow(sunD, 1500.0) * 9.0 + pow(sunD, 70.0) * 0.55 + pow(sunD, 7.0) * 0.14) * sunVis;

  // moon
  vec3 mdn = normalize(moonDir);
  float moonD = max(dot(sd, mdn), 0.0);
  float moonDisc = smoothstep(0.99952, 0.99972, moonD);
  col += vec3(0.86, 0.92, 1.0) * moonDisc * uNight * 1.7;
  col += vec3(0.42, 0.58, 1.0) * pow(moonD, 90.0) * uNight * 0.22;

  // clouds
  vec2 cp = sd.xz / (max(sd.y, 0.0) + 0.24) * 1.15 + uTime * vec2(0.004, 0.0015);
  float n = fbm(cp * 1.45);
  float threshold = mix(0.66, 0.38, uCloudCover);
  float cov = smoothstep(threshold, threshold + 0.24, n) * smoothstep(0.015, 0.2, y);
  vec3 cCol = mix(cloudColor * 0.45, cloudColor, smoothstep(0.35, 0.8, n));
  cCol += sunColor * pow(sunD, 6.0) * 0.38 * sunVis;
  cCol = mix(cCol, horizonColor * 0.9, smoothstep(0.35, 0.0, y));
  col = mix(col, cCol, cov * 0.88);

  // subtle dithering
  float dither = (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
  col += dither;
  gl_FragColor = vec4(col, 1.0);
}
`;

const ENV_FRAMES = [
  { h: 0.0, top: '#030616', horizon: '#0d1733', fog: '#0c142b', sun: '#9db4ff', cloud: '#1b2544', sunI: 0.0, moonI: 0.52, hemiSky: '#33477d', hemiGround: '#0c0d14', hemiI: 0.42, env: 0.18, exposure: 1.04, cover: 0.32 },
  { h: 5.3, top: '#040817', horizon: '#101b3a', fog: '#0d1730', sun: '#9db4ff', cloud: '#1d2849', sunI: 0.0, moonI: 0.46, hemiSky: '#354a80', hemiGround: '#0d0e15', hemiI: 0.42, env: 0.18, exposure: 1.04, cover: 0.32 },
  { h: 6.6, top: '#1c3766', horizon: '#ff9a66', fog: '#c98d7e', sun: '#ffb574', cloud: '#ffc09a', sunI: 1.8, moonI: 0.0, hemiSky: '#8096cf', hemiGround: '#3a2f2a', hemiI: 0.56, env: 0.28, exposure: 1.02, cover: 0.42 },
  { h: 9.0, top: '#1f63c4', horizon: '#a9d4f2', fog: '#b7d5ea', sun: '#fff2d8', cloud: '#ffffff', sunI: 2.7, moonI: 0.0, hemiSky: '#bcd8ff', hemiGround: '#4b443a', hemiI: 0.78, env: 0.34, exposure: 1.0, cover: 0.38 },
  { h: 13.0, top: '#1a5bc9', horizon: '#a5d2f4', fog: '#b7d7ee', sun: '#fff8e7', cloud: '#ffffff', sunI: 3.1, moonI: 0.0, hemiSky: '#c4ddff', hemiGround: '#50483c', hemiI: 0.86, env: 0.38, exposure: 0.95, cover: 0.34 },
  { h: 16.8, top: '#2b5ba9', horizon: '#ffc27a', fog: '#e9b187', sun: '#ffd49b', cloud: '#ffe2c6', sunI: 2.55, moonI: 0.0, hemiSky: '#b9c9ef', hemiGround: '#55412f', hemiI: 0.68, env: 0.34, exposure: 1.0, cover: 0.4 },
  { h: 18.3, top: '#34356f', horizon: '#ff7c52', fog: '#d47f67', sun: '#ffa15e', cloud: '#ffb391', sunI: 1.5, moonI: 0.0, hemiSky: '#8d86c9', hemiGround: '#3c2c2a', hemiI: 0.54, env: 0.28, exposure: 1.03, cover: 0.48 },
  { h: 19.3, top: '#131b4a', horizon: '#8d4c7a', fog: '#543a62', sun: '#ff8b6b', cloud: '#6d5080', sunI: 0.2, moonI: 0.2, hemiSky: '#4e559b', hemiGround: '#1b1724', hemiI: 0.44, env: 0.2, exposure: 1.06, cover: 0.44 },
  { h: 20.4, top: '#050a1e', horizon: '#162345', fog: '#101934', sun: '#9db4ff', cloud: '#1c2648', sunI: 0.0, moonI: 0.52, hemiSky: '#35487e', hemiGround: '#0d0e15', hemiI: 0.42, env: 0.18, exposure: 1.05, cover: 0.32 },
  { h: 24.0, top: '#030616', horizon: '#0d1733', fog: '#0c142b', sun: '#9db4ff', cloud: '#1b2544', sunI: 0.0, moonI: 0.52, hemiSky: '#33477d', hemiGround: '#0c0d14', hemiI: 0.42, env: 0.18, exposure: 1.04, cover: 0.32 },
];

for (const f of ENV_FRAMES) {
  for (const key of ['top', 'horizon', 'fog', 'sun', 'cloud', 'hemiSky', 'hemiGround']) f[key] = new THREE.Color(f[key]);
}

function lerpAngleVec(out, a, b, t) {
  const ax = a.x, ay = a.y, az = a.z;
  const bx = b.x, by = b.y, bz = b.z;
  out.set(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t).normalize();
  return out;
}

// Palettes des décors de bâtiments (corniches, auvents, toits)
const AWNING_COLORS = [0xb33a2e, 0x2f6b4f, 0x2c4d78, 0xc9932e, 0x7a3347, 0x3b3f46, 0x1f6b6b];
const ROOF_COLORS = [0xa24b32, 0x8a3f2c, 0x5b6068, 0x474c54, 0x6f3a2e];
const TRIM_COLORS = {
  glassBlue: 0x8d99a6, glassTeal: 0x86a3a0, glassSunset: 0x9a8a76, modernDark: 0x7c858f,
  modernWhite: 0xd6d3cb, modernConcrete: 0xc2c2bd, concreteWarm: 0xcbbfa9, concreteCool: 0xaab2b8,
  brickRed: 0xd8c3a5, brickBrown: 0xc9b594, brownstone: 0xcdbb9b, redBrickLoft: 0xb8a488,
  stucco: 0xefe3cf, mediterranean: 0xf1e8d8, hotelCream: 0xe8dcc2, artDeco: 0xd9c9a3,
  brutalist: 0x9aa0a4, warehouse: 0x596166,
};

function clamped01(v) { return Math.max(0, Math.min(1, v)); }
function smoothstep(a, b, x) {
  const t = clamped01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function scaleBoxUV(geo, w, h, d, tileW = 1, tileH = 1, offU = 0, offV = 0) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    let u = uv.getX(i);
    let v = uv.getY(i);
    if (face === 0 || face === 1) { u *= d / tileW; v *= h / tileH; }
    else if (face === 4 || face === 5) { u *= w / tileW; v *= h / tileH; }
    else { u = 0.002; v = 0.002; }
    uv.setXY(i, u + offU, v + offV);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeTiledBox(w, h, d, x, y, z, tileW, tileH, offU = 0, offV = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(g, w, h, d, tileW, tileH, offU, offV);
  g.translate(x, y, z);
  return g;
}

function makeTiledPlane(w, d, x, y, z, tileW, tileH, rot = 0) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  g.rotateY(rot);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * w / tileW, uv.getY(i) * d / tileH);
  }
  g.translate(x, y, z);
  return g;
}

export class City {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.colliders = [];
    this.circles = [];
    this.buildings = [];
    this.lamps = [];
    this.treeSpots = [];
    this.palmSpots = [];
    this.signMats = [];
    this.neonMats = [];
    this.windowMats = [];
    this.buckets = new Map();
    this.roofBucket = [];
    this.roofPropBucket = [];
    this.sidewalkBucket = [];
    this.yellowBucket = [];
    this.whiteBucket = [];
    this.benchWoodBucket = [];
    this.benchMetalBucket = [];
    this.hedgeBucket = [];
    this.detailBucket = [];      // petits décors colorés fusionnés (stores, balcons, volets, cheminées…)
    this.stoneBucket = [];       // soubassements / corniches en pierre texturée
    this.brickBucket = [];       // murets et piliers en brique
    this.roofTileBucket = [];    // toits en pente et dômes (tuiles, ardoise)
    this.windUniforms = { uTime: { value: 0 }, uWind: { value: 0.6 } };
    // météo : cible et valeurs lissées (0..1)
    this.weather = { mode: 'clear', rain: 0, fog: 0, clouds: 0, wet: 0, wind: 0.55, tRain: 0, tFog: 0, tClouds: 0, tWind: 0.55 };
    this._fogNear = 90; this._fogFar = 640;
    this.time = 17.6;
    this.secondsPerHour = 26;
    this.night = 0;
    this.focus = new THREE.Vector3();
    this.lampTimer = 0;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.moonDir = new THREE.Vector3(-0.4, 0.78, 0.48).normalize();
    this._tmpColor = new THREE.Color();
    this._buildMaterials();
    this._buildSkyAndLights();
    this._buildGround();
    this._buildBlocks();
    this._buildRoadMarkings();
    this._buildMergedCity();
    this._buildStreetFurniture();
    this._buildWeather();
    this._buildLampLights();
    this.setTime(this.time);
    // les décors de la ville ne bougent pas : on fige leurs matrices
    this.scene.traverse((o) => {
      if (o.isLight || o === this.fountainWater || o === this.sky) return;
      if (o.isMesh || o.isGroup) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Materials                                                           */
  /* ------------------------------------------------------------------ */

  _buildMaterials() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const aniso = (t) => { t.anisotropy = Math.min(16, maxAniso); return t; };
    this.textures = {
      asphalt: aniso(createAsphaltTexture()),
      sidewalk: aniso(createSidewalkTexture()),
      concrete: aniso(createConcreteTexture()),
      grass: aniso(createGrassTexture()),
      gravel: aniso(createGravelTexture()),
      wood: aniso(createWoodTexture()),
      stone: aniso(createStoneTexture()),
      brickWall: aniso(createBrickWallTexture()),
      roof: aniso(createRoofTexture()),
      metal: aniso(createMetalTexture()),
      leaf: createLeafTexture(),
    };
    this.mat = {};
    this.mat.asphalt = new THREE.MeshStandardMaterial({ map: this.textures.asphalt, bumpMap: this.textures.asphalt, bumpScale: 0.025, color: 0xb9bcc2, roughness: 0.86, metalness: 0.08, envMapIntensity: 0.3 });
    this.mat.sidewalk = new THREE.MeshStandardMaterial({ map: this.textures.sidewalk, bumpMap: this.textures.sidewalk, bumpScale: 0.02, color: 0xd8d5cd, roughness: 0.92, metalness: 0.02 });
    this.mat.concrete = new THREE.MeshStandardMaterial({ map: this.textures.concrete, bumpMap: this.textures.concrete, bumpScale: 0.02, color: 0xc6c9cb, roughness: 0.9, metalness: 0.02 });
    this.mat.roof = new THREE.MeshStandardMaterial({ map: this.textures.roof, bumpMap: this.textures.roof, bumpScale: 0.03, color: 0x8d9196, roughness: 0.92, metalness: 0.05 });
    this.mat.roofProp = new THREE.MeshStandardMaterial({ map: this.textures.metal, color: 0x8a9098, roughness: 0.6, metalness: 0.55, envMapIntensity: 0.6 });
    this.mat.grass = new THREE.MeshStandardMaterial({ map: this.textures.grass, color: 0xc9d8b8, roughness: 0.96, metalness: 0 });
    this.mat.gravel = new THREE.MeshStandardMaterial({ map: this.textures.gravel, color: 0xe0d2b8, roughness: 0.95, metalness: 0 });
    this.mat.detail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12, envMapIntensity: 0.45 });
    this.mat.roofTile = new THREE.MeshStandardMaterial({ vertexColors: true, map: this.textures.roof, roughness: 0.86, metalness: 0.04 });
    this.mat.stone = new THREE.MeshStandardMaterial({ map: this.textures.stone, bumpMap: this.textures.stone, bumpScale: 0.03, color: 0xcfc8b8, roughness: 0.88, metalness: 0.02 });
    this.mat.brickWall = new THREE.MeshStandardMaterial({ map: this.textures.brickWall, bumpMap: this.textures.brickWall, bumpScale: 0.03, color: 0xd8c4b2, roughness: 0.9, metalness: 0.02 });
    this.mat.yellow = new THREE.MeshStandardMaterial({ color: 0xe2b23a, roughness: 0.62, metalness: 0.1, emissive: 0x3a2a05, emissiveIntensity: 0.25 });
    this.mat.white = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.66, metalness: 0.08 });
    this.mat.water = new THREE.MeshStandardMaterial({ color: 0x0e2a3e, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.2 });
    this.mat.fountainWater = new THREE.MeshStandardMaterial({ color: 0x2b8ea8, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.6 });
    this.mat.stoneLight = new THREE.MeshStandardMaterial({ map: this.textures.stone, color: 0xb9b3a6, roughness: 0.85, metalness: 0.02 });
    this.mat.wood = new THREE.MeshStandardMaterial({ map: this.textures.wood, color: 0xb98f6a, roughness: 0.8, metalness: 0.02 });
    this.mat.darkMetal = new THREE.MeshStandardMaterial({ map: this.textures.metal, color: 0x565d66, roughness: 0.55, metalness: 0.65, envMapIntensity: 0.7 });
    this.mat.hedge = new THREE.MeshStandardMaterial({ color: 0x2d5a2b, roughness: 0.95, metalness: 0 });
    this.mat.trunk = new THREE.MeshStandardMaterial({ map: this.textures.wood, color: 0xffffff, roughness: 0.95, metalness: 0 });
    this.mat.leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, flatShading: false });
    this.mat.leafDark = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    applyWind(this.mat.leaf, this.windUniforms, 1.0);
    applyWind(this.mat.leafDark, this.windUniforms, 0.8);
    this.mat.door = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.55 });
    this.mat.bulb = new THREE.MeshBasicMaterial({ color: 0xffe0a8, toneMapped: false });
    this.mat.ocean = new THREE.MeshStandardMaterial({ color: 0x12324a, roughness: 0.12, metalness: 0.6, envMapIntensity: 1.4 });
    this.mat.glass = new THREE.MeshStandardMaterial({ color: 0xc4e3ec, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.3, envMapIntensity: 1.3, depthWrite: false });

    // facades
    const facadeDefs = [
      ['glassBlue', 1.15, 0.25, 0.45], ['glassTeal', 1.1, 0.25, 0.45], ['modernDark', 1.1, 0.3, 0.4],
      ['modernWhite', 1.05, 0.55, 0.12], ['concreteWarm', 1.0, 0.82, 0.04], ['concreteCool', 1.0, 0.82, 0.04],
      ['brickRed', 0.95, 0.88, 0.02], ['brickBrown', 0.95, 0.88, 0.02], ['warehouse', 0.7, 0.7, 0.25],
      // nouveaux styles d'architecture (quartiers avec identité propre)
      ['artDeco', 0.95, 0.8, 0.05], ['brownstone', 0.9, 0.86, 0.02], ['stucco', 0.9, 0.88, 0.02],
      ['brutalist', 0.85, 0.85, 0.05], ['redBrickLoft', 0.95, 0.86, 0.03], ['hotelCream', 1.05, 0.78, 0.04],
      ['glassSunset', 1.15, 0.24, 0.5], ['mediterranean', 0.92, 0.86, 0.03], ['modernConcrete', 1.0, 0.56, 0.12],
    ];
    this.facadeMats = {};
    for (const [name, maxE, rough, metal] of facadeDefs) {
      const set = createFacadeSet(name);
      aniso(set.map); if (set.emissiveMap) aniso(set.emissiveMap);
      const isGlassStyle = name.startsWith('glass') || name === 'modernDark';
      const mat = new THREE.MeshStandardMaterial({
        map: set.map, emissiveMap: set.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
        roughness: isGlassStyle ? 0.12 : rough, metalness: isGlassStyle ? 0.42 : metal,
        envMapIntensity: isGlassStyle ? 1.7 : (metal > 0.2 ? 0.5 : 0.3),
        bumpMap: set.map, bumpScale: isGlassStyle ? 0 : (rough > 0.7 ? 0.012 : 0),
      });
      // le verre reflète le ciel : on éclaircit légèrement les tours vitrées très sombres
      if (isGlassStyle) {
        const boost = name === 'glassTeal' ? 1.05 : name === 'glassSunset' ? 1.12 : 1.32;
        mat.color.setRGB(boost, boost * 1.02, boost * 1.08);
      }
      mat.userData.nightEmissive = maxE;
      this.facadeMats[name] = mat;
      this.windowMats.push(mat);
    }
    // bibliothèque de vitrines : chaque commerce a son propre dessin
    this.shopMats = [];
    for (let v = 0; v < SHOP_BAY_COUNT; v++) {
      const store = createStorefrontSet(v);
      aniso(store.map); aniso(store.emissiveMap);
      const storeMat = new THREE.MeshStandardMaterial({
        map: store.map, emissiveMap: store.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
        roughness: 0.58, metalness: 0.08, envMapIntensity: 0.35,
      });
      storeMat.userData.nightEmissive = 1.5;
      this.shopMats.push(storeMat);
      this.windowMats.push(storeMat);
    }
    this.facadeMats.storefront = this.shopMats[0];
    // atlas des enseignes : 64 enseignes différentes, un seul matériau
    const atlas = createSignAtlas();
    aniso(atlas.map);
    this.signAtlas = atlas;
    this.signAtlasMat = new THREE.MeshStandardMaterial({
      map: atlas.map, emissiveMap: atlas.map, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide, envMapIntensity: 0.4,
    });
    this.signAtlasMat.userData.nightEmissive = 1.32;
    this.signMats.push(this.signAtlasMat);

    // billboards & signs
    const billboardKinds = ['nova', 'lumen', 'orbit', 'electric', 'coliseum', 'atelier'];
    this.billboardMats = {};
    for (const k of billboardKinds) {
      const tex = createBillboardTexture(k);
      aniso(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0,
        roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide,
      });
      mat.userData.nightEmissive = 1.05;
      this.billboardMats[k] = mat;
      this.signMats.push(mat);
    }
    this.signTextureCache = new Map();
    this.glowTexture = createGlowTexture();
  }

  getSignMaterial(text, color, bg, sub) {
    const key = `${text}|${color}|${bg}|${sub || ''}`;
    if (this.signTextureCache.has(key)) return this.signTextureCache.get(key);
    const tex = createSignTexture(text, color, bg, sub);
    tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide,
    });
    mat.userData.nightEmissive = 1.15;
    this.signMats.push(mat);
    this.signTextureCache.set(key, mat);
    return mat;
  }

  _buildSkyAndLights() {
    const scene = this.scene;
    scene.fog = new THREE.Fog(0x9bb7cf, 80, 560);
    scene.background = new THREE.Color(0x0c142b);

    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        topColor: { value: new THREE.Color('#34356f') },
        horizonColor: { value: new THREE.Color('#ff7c52') },
        bottomColor: { value: new THREE.Color('#141b2b') },
        sunColor: { value: new THREE.Color('#ffa15e') },
        cloudColor: { value: new THREE.Color('#ffb391') },
        sunDir: { value: new THREE.Vector3(0, 0.3, 0.3) },
        moonDir: { value: this.moonDir.clone() },
        uNight: { value: 0 },
        uTime: { value: 0 },
        uCloudCover: { value: 0.45 },
      },
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), this.skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    scene.add(sky);
    this.sky = sky;

    // environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTex = pmrem.fromScene(envScene, 0.04).texture;
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.34;
    pmrem.dispose();

    this.hemi = new THREE.HemisphereLight(0x9bb9ff, 0x3a3228, 0.65);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffd6a0, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 320;
    this.sun.shadow.camera.left = -75;
    this.sun.shadow.camera.right = 75;
    this.sun.shadow.camera.top = 75;
    this.sun.shadow.camera.bottom = -75;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun);
    scene.add(this.sun.target);
  }

  _buildLampLights() {
    this.lampLights = [];
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffc98a, 0, 26, 1.8);
      l.position.set(0, 6, 0);
      this.scene.add(l);
      this.lampLights.push(l);
    }
    // lumières d'appoint partagées : [0] sirènes de police, [1] explosions
    this.fxLights = [];
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffa040, 0, 60, 1.6);
      l.position.set(0, 3, 0);
      this.scene.add(l);
      this.fxLights.push(l);
    }
    this.lampBoost = true;
  }

  pulseLight(index, x, y, z, r, g, b, intensity) {
    const l = this.fxLights && this.fxLights[index];
    if (!l) return;
    l.position.set(x, y, z);
    l.color.setRGB(r, g, b);
    l.intensity = intensity;
  }

  /* ------------------------------------------------------------------ */
  /* Ground, blocks, buildings                                           */
  /* ------------------------------------------------------------------ */

  _buildGround() {
    const scene = this.scene;
    const groundMat = this.mat.asphalt.clone();
    groundMat.map = this.textures.asphalt.clone();
    groundMat.map.repeat.set(64, 64);
    groundMat.map.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(626, 626), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);

    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), this.mat.ocean);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -1.8;
    scene.add(ocean);
    this.ocean = ocean;

    // outer promenade strips (city edge)
    for (const side of [-1, 1]) {
      this.sidewalkBucket.push(makeTiledBox(17, 0.1, 626, side * 321.5, 0.05, 0, 8, 8));
      this.sidewalkBucket.push(makeTiledBox(626, 0.1, 17, 0, 0.05, side * 321.5, 8, 8));
    }
    // edge plinth & low stone wall
    this.concreteBucket = this.concreteBucket || [];
    for (const side of [-1, 1]) {
      this.concreteBucket.push(makeTiledBox(2.2, 2.8, 662, side * 330.4, -0.9, 0, 8, 8));
      this.concreteBucket.push(makeTiledBox(662, 2.8, 2.2, 0, -0.9, side * 330.4, 8, 8));
      this.concreteBucket.push(makeTiledBox(0.5, 0.8, 657, side * 329.6, 0.5, 0, 4, 4));
      this.concreteBucket.push(makeTiledBox(657, 0.8, 0.5, 0, 0.5, side * 329.6, 4, 4));
    }
    // centre lines
    this._addRoadMarkings();
  }

  _addRoadMarkings() {
    const { ROADS, LANE } = GRID;
    // centre double yellow lines along every road segment
    for (let r = 0; r < ROADS.length; r++) {
      for (let s = 0; s < ROADS.length - 1; s++) {
        const a = ROADS[s] + 10.2;
        const b = ROADS[s + 1] - 10.2;
        const len = b - a;
        const mid = (a + b) / 2;
        // road along x, at z=ROADS[r]
        this._addFlat(this.yellowBucket, len, 0.12, mid, 0.021, ROADS[r] - 0.18);
        this._addFlat(this.yellowBucket, len, 0.12, mid, 0.021, ROADS[r] + 0.18);
        // road along z, at x=ROADS[r]
        this._addFlat(this.yellowBucket, 0.12, len, ROADS[r] - 0.18, 0.021, mid);
        this._addFlat(this.yellowBucket, 0.12, len, ROADS[r] + 0.18, 0.021, mid);
      }
    }
    // dashed white edge of travel lane / parking lane
    for (let r = 0; r < ROADS.length; r++) {
      for (let s = 0; s < ROADS.length - 1; s++) {
        for (let x = ROADS[s] + 11.5; x < ROADS[s + 1] - 10; x += 6.2) {
          for (const off of [-6.55, 6.55]) {
            this._addFlat(this.whiteBucket, 2.5, 0.1, x, 0.022, ROADS[r] + off);
            this._addFlat(this.whiteBucket, 0.1, 2.5, ROADS[r] + off, 0.022, x);
          }
        }
      }
    }
    // crosswalks at every intersection
    for (let ix = 0; ix < ROADS.length; ix++) {
      for (let iz = 0; iz < ROADS.length; iz++) {
        const rx = ROADS[ix], rz = ROADS[iz];
        for (const sx of [-6.4, 6.4]) {
          for (let z = rz - 7.8; z <= rz + 7.85; z += 1.3) {
            this._addFlat(this.whiteBucket, 3.0, 0.62, rx + sx, 0.024, z);
          }
        }
        for (const sz of [-6.4, 6.4]) {
          for (let x = rx - 7.8; x <= rx + 7.85; x += 1.3) {
            this._addFlat(this.whiteBucket, 0.62, 3.0, x, 0.024, rz + sz);
          }
        }
      }
    }
    // parking bay lines along parking lanes
    for (let r = 0; r < ROADS.length; r++) {
      for (let s = 0; s < ROADS.length - 1; s++) {
        for (let x = ROADS[s] + 15; x < ROADS[s + 1] - 14; x += 6.4) {
          for (const side of [-1, 1]) {
            const z = ROADS[r] + side * (GRID.ROAD_HALF - 0.35);
            this._addFlat(this.whiteBucket, 0.1, 2.3, x, 0.023, ROADS[r] + side * (GRID.ROAD_HALF - 1.45));
            // small tick
            void z;
          }
        }
      }
    }
  }

  _addFlat(bucket, w, d, x, y, z) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, y, z);
    bucket.push(g);
  }

  _buildRoadMarkings() {}

  _buildBlocks() {
    const { CENTERS, BLOCK_HALF } = GRID;
    for (let i = 0; i < CENTERS.length; i++) {
      for (let j = 0; j < CENTERS.length; j++) {
        const cx = CENTERS[i], cz = CENTERS[j];
        const key = `${i},${j}`;
        // sidewalk base for every block
        this.sidewalkBucket.push(makeTiledBox(BLOCK_HALF * 2, GRID.CURB, BLOCK_HALF * 2, cx, GRID.CURB / 2, cz, 8, 8));
        if (GRID.PARK_BLOCKS.includes(key)) {
          this._buildPark(i, j, cx, cz);
        } else if (key === GRID.LOT_BLOCK) {
          this._buildLot(i, j, cx, cz);
        } else if (key === GRID.BASE_BLOCK) {
          this._buildMilitaryBase(i, j, cx, cz);
        } else {
          this._buildRegularBlock(i, j, cx, cz);
        }
      }
    }
  }

  _addBucket(style, geo) {
    if (!this.buckets.has(style)) this.buckets.set(style, []);
    this.buckets.get(style).push(geo);
  }

  _addCollider(cx, cz, w, d, h = 80) {
    this.colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: 0, maxY: h,
      cx, cz, hw: w / 2, hd: d / 2,
    });
  }

  _addBuilding(spec) {
    const { cx, cz, w, d, h, style, podium = true, rng, roofStyle = 'flat' } = spec;
    const y0 = GRID.CURB;
    // décalages par multiples de 0,25 tuile : le quadrillage des fenêtres reste aligné sur le relief 3D
    const offU = Math.round(rng() * 16) / 4, offV = Math.round(rng() * 16) / 4;
    const tile = 13;
    const trim = TRIM_COLORS[style] ?? 0xb0a898;
    const roofCol = ROOF_COLORS[Math.floor(rng() * ROOF_COLORS.length)];
    const awning = AWNING_COLORS[Math.floor(rng() * AWNING_COLORS.length)];
    const isGlass = style.startsWith('glass') || style === 'modernDark';
    const isBrick = style.startsWith('brick') || style === 'brownstone' || style === 'redBrickLoft';
    let collW = w, collD = d;
    if (podium) {
      const pH = 5.2;
      const pw = w + 1.5, pd = d + 1.5;
      collW = pw; collD = pd;
      // corps du podium en béton : les vitrines (panneaux séparés) sont posées devant
      this.concreteBucket.push(makeTiledBox(pw, pH, pd, cx, y0 + pH / 2, cz, 10, 5.2));
      // bandeau de séparation entre les boutiques et les étages
      cBox(this.detailBucket, pw + 0.5, 0.45, pd + 0.5, cx, y0 + pH + 0.1, cz, trim);
      const bodyH = Math.max(1.5, h - pH);
      this._addBucket(style, makeTiledBox(w, bodyH, d, cx, y0 + pH + bodyH / 2, cz, tile, tile, offU, offV));
    } else {
      this._addBucket(style, makeTiledBox(w, h, d, cx, y0 + h / 2, cz, tile, tile, offU, offV));
      if (!isGlass && style !== 'warehouse') this.stoneBucket.push(makeTiledBox(w + 0.24, 0.75, d + 0.24, cx, y0 + 0.375, cz, 4, 4));
    }
    let top = y0 + h;

    // faces tournées vers la rue (les immeubles sont posés dans un quartier de bloc)
    const blockCx = spec.i !== undefined ? GRID.CENTERS[spec.i] : cx;
    const blockCz = spec.j !== undefined ? GRID.CENTERS[spec.j] : cz;
    const faceX = Math.abs(cx - blockCx) > 1 ? Math.sign(cx - blockCx) : 0;
    const faceZ = Math.abs(cz - blockCz) > 1 ? Math.sign(cz - blockCz) : 0;
    const sides = [];
    if (faceX !== 0) sides.push([faceX, 0]); else sides.push([1, 0], [-1, 0]);
    if (faceZ !== 0) sides.push([0, faceZ]); else sides.push([0, 1], [0, -1]);

    // corniche en haut du corps principal
    if (roofStyle !== 'pitched' && roofStyle !== 'mansard') {
      cBox(this.detailBucket, w + 0.7, 0.42, d + 0.7, cx, top - 0.18, cz, trim);
    }
    // chaînages d'angle (pierre de taille) sur les façades classiques
    if (!podium && ['brownstone', 'hotelCream', 'artDeco', 'stucco', 'mediterranean', 'brickRed', 'brickBrown', 'redBrickLoft'].includes(style)) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cBox(this.detailBucket, 0.72, h, 0.72, cx + sx * w / 2, y0 + h / 2, cz + sz * d / 2, trim);
    }

    // relief 3D des façades : piliers, bandeaux d'étage, appuis et linteaux de fenêtres
    this._addFacadeRelief(spec, { cx, cz, w, d, h, style, podium, rng, trim, awning, sides, isGlass });

    if (podium) {
      const pw = w + 1.5, pd = d + 1.5, pH = 5.2;
      // vitrines, enseignes en relief et auvents : un commerce différent par panneau de façade
      this._addShopFronts(cx, cz, pw / 2, pd / 2, y0, pH, rng, sides, trim, awning, style, offU, offV);
      // piliers d'angle du podium et corniche basse au-dessus des enseignes
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cBox(this.detailBucket, 0.72, pH + 0.2, 0.72, cx + sx * pw / 2, y0 + (pH + 0.2) / 2, cz + sz * pd / 2, trim);
      cBox(this.detailBucket, pw + 0.26, 0.2, pd + 0.26, cx, y0 + pH - 0.16, cz, trim);
    }

    // balcons avec garde-corps sur les étages (immeubles résidentiels et hôtels)
    if (!isGlass && h >= 19 && style !== 'warehouse' && style !== 'brutalist' && style !== 'redBrickLoft') {
      const startY = podium ? y0 + 5.2 + 2.2 : y0 + 3.3;
      const rows = Math.min(7, Math.floor((top - startY - 1.0) / 3.25));
      const railCol = ['artDeco', 'hotelCream', 'brownstone'].includes(style) ? 0x2a2d33 : trim;
      for (const [dx, dz] of sides) {
        const halfBody = (dx !== 0 ? w : d) / 2;
        const faceLen = dx !== 0 ? d : w;
        for (let f = 0; f < rows; f++) {
          const baseY = startY + f * 3.25;
          const bw = Math.min(3.4, faceLen * 0.3);
          const off = (f % 2 === 0 ? 0.24 : -0.24) * faceLen;
          const px = cx + dx * (halfBody + 0.55) + (dx !== 0 ? 0 : off);
          const pz = cz + dz * (halfBody + 0.55) + (dx !== 0 ? off : 0);
          cBox(this.detailBucket, dx !== 0 ? 1.1 : bw, 0.14, dx !== 0 ? bw : 1.1, px, baseY, pz, trim);
          cBox(this.detailBucket, dx !== 0 ? 0.07 : bw, 0.78, dx !== 0 ? bw : 0.07, cx + dx * (halfBody + 1.06) + (dx !== 0 ? 0 : off), baseY + 0.46, cz + dz * (halfBody + 1.06) + (dx !== 0 ? off : 0), railCol);
          for (const s of [-1, 1]) {
            if (dx !== 0) cBox(this.detailBucket, 1.06, 0.78, 0.07, px, baseY + 0.46, pz + s * bw / 2, railCol);
            else cBox(this.detailBucket, 0.07, 0.78, 1.06, px + s * bw / 2, baseY + 0.46, pz, railCol);
          }
        }
      }
    }

    // forme du toit selon le style
    let rH = 0;
    // dimensions du dernier niveau (le toit suit toujours ce niveau, il ne déborde jamais)
    let roofW = w, roofD = d;
    // Mur d'attique (parapet) continu, à fleur de façade, avec couronnement en pierre.
    // Réaliste : le toit-terrasse est encaissé derrière ce mur, jamais posé en plateau sur l'immeuble.
    const addParapet = (ew, ed, baseY) => {
      const pt = 0.36, ph = 0.95 + rng() * 0.3;
      const wallCol = 0x9a9da2;
      const ex = ew / 2 - pt / 2, ez = ed / 2 - pt / 2;
      for (const s of [-1, 1]) {
        cBox(this.detailBucket, ew, ph, pt, cx, baseY + ph / 2, cz + s * ez, wallCol);
        cBox(this.detailBucket, pt, ph, ed, cx + s * ex, baseY + ph / 2, cz, wallCol);
      }
      // couronnement (légère saillie de 6 cm)
      for (const s of [-1, 1]) {
        cBox(this.detailBucket, ew + 0.14, 0.11, pt + 0.14, cx, baseY + ph + 0.05, cz + s * ez, trim);
        cBox(this.detailBucket, pt + 0.14, 0.11, ed + 0.14, cx + s * ex, baseY + ph + 0.05, cz, trim);
      }
      return ph;
    };
    if (roofStyle === 'setback') {
      // terrasse technique au pied de l'étage en retrait : dalle d'étanchéité + parapet
      this.roofBucket.push(makeTiledBox(w + 0.04, 0.2, d + 0.04, cx, top + 0.04, cz, 9, 9));
      addParapet(w, d, top + 0.06);
      const t1w = w * (0.62 + rng() * 0.1), t1d = d * (0.62 + rng() * 0.1);
      const t1h = 8 + rng() * 16;
      this._addBucket(style, makeTiledBox(t1w, t1h, t1d, cx, top + t1h / 2, cz, tile, tile, offU + 1.7, offV + 0.9));
      cBox(this.detailBucket, t1w + 0.5, 0.38, t1d + 0.5, cx, top + t1h - 0.14, cz, trim);
      top += t1h; roofW = t1w; roofD = t1d;
      if (h > 95 && rng() > 0.35) {
        this.roofBucket.push(makeTiledBox(t1w + 0.04, 0.2, t1d + 0.04, cx, top + 0.04, cz, 9, 9));
        addParapet(t1w, t1d, top + 0.06);
        const t2w = t1w * 0.6, t2d = t1d * 0.6, t2h = 6 + rng() * 10;
        this._addBucket(style, makeTiledBox(t2w, t2h, t2d, cx, top + t2h / 2, cz, tile, tile, offU + 2.9, offV + 1.3));
        cBox(this.detailBucket, t2w + 0.4, 0.32, t2d + 0.4, cx, top + t2h - 0.1, cz, trim);
        top += t2h; roofW = t2w; roofD = t2d;
      }
    } else if (roofStyle === 'crown') {
      // art déco : terrasse périphérique encaissée derrière le parapet, puis étages de pierre en retrait
      this.roofBucket.push(makeTiledBox(Math.max(1, w - 0.7), 0.2, Math.max(1, d - 0.7), cx, top + 0.02, cz, 9, 9));
      addParapet(w, d, top);
      let baseY = top + 0.1;
      const cw = w * 0.56, ch = 5 + rng() * 4;
      this.stoneBucket.push(makeTiledBox(cw, ch, cw, cx, baseY + ch / 2, cz, 6, 6));
      // bandeau de pierre en couronnement du premier étage
      cBox(this.detailBucket, cw + 0.24, 0.32, cw + 0.24, cx, baseY + ch - 0.02, cz, 0xb8b0a0);
      baseY += ch;
      const cw2 = w * 0.34, ch2 = 4 + rng() * 4;
      this.stoneBucket.push(makeTiledBox(cw2, ch2, cw2, cx, baseY + ch2 / 2, cz, 6, 6));
      // couronnement en pierre de la lanterne (débord classique de 20 cm)
      this.stoneBucket.push(makeTiledBox(cw2 + 0.4, 0.3, cw2 + 0.4, cx, baseY + ch2 + 0.15, cz, 6, 6));
      const sh = 6 + rng() * 9;
      const spire = new THREE.CylinderGeometry(0.08, 0.3, sh, 8);
      spire.translate(cx, baseY + ch2 + 0.3 + sh / 2, cz);
      this.roofPropBucket.push(spire);
      top = baseY + ch2; roofW = cw2; roofD = cw2;
    }

    const flatRoof = roofStyle !== 'pitched' && roofStyle !== 'mansard' && roofStyle !== 'crown';
    let rInnerW = 0, rInnerD = 0, rDeckY = top + 0.12;
    if (flatRoof) {
      const pt = 0.36;
      // dalle d'étanchéité encaissée derrière le parapet
      this.roofBucket.push(makeTiledBox(Math.max(1, roofW - pt * 2 + 0.06), 0.2, Math.max(1, roofD - pt * 2 + 0.06), cx, top + 0.02, cz, 9, 9));
      const parH = addParapet(roofW, roofD, top);
      const innerW = Math.max(1, roofW - pt * 2 - 0.3), innerD = Math.max(1, roofD - pt * 2 - 0.3);
      const dTop = top + 0.12;
      rInnerW = innerW; rInnerD = innerD; rDeckY = dTop;
      const rx = (size) => cx + (rng() - 0.5) * Math.max(0, innerW - size);
      const rz = (size) => cz + (rng() - 0.5) * Math.max(0, innerD - size);
      // terrasse aménagée : garde-corps intérieur et bacs à plantes
      if (roofStyle === 'terrace' && innerW > 8 && innerD > 8) {
        for (const s of [-1, 1]) {
          cBox(this.detailBucket, innerW, 0.85, 0.06, cx, top + parH + 0.55, cz + s * (innerD / 2 - 0.1), 0x30363d);
          cBox(this.detailBucket, 0.06, 0.85, innerD, cx + s * (innerW / 2 - 0.1), top + parH + 0.55, cz, 0x30363d);
        }
        for (let k = 0; k < 3; k++) {
          const hw = Math.min(2.4 + rng() * 2.4, innerW - 1);
          cBox(this.detailBucket, hw, 0.7, 1.1, rx(hw), dTop + 0.35, cz + (rng() < 0.5 ? -1 : 1) * (innerD / 2 - 1.3), 0x356b33);
        }
        if (innerW > 12 && innerD > 10) {
          const px = rx(6), pz = rz(4);
          cBox(this.detailBucket, 6, 0.18, 4, px, top + 3.0, pz, 0x8a5f3c);
          for (const sx of [-2.7, 2.7]) for (const sz of [-1.7, 1.7]) cBox(this.detailBucket, 0.22, 2.8, 0.22, px + sx, top + 1.55, pz + sz, 0x6f4a2c);
        }
      }
      // panneaux solaires inclinés sur les immeubles modernes
      if (innerW > 7 && innerD > 6 && (isGlass || style === 'modernWhite' || style === 'modernConcrete' || style === 'brutalist')) {
        const rows = 1 + Math.floor(rng() * 2);
        for (let k = 0; k < rows; k++) {
          cBox(this.detailBucket, Math.min(3.6, innerW - 1), 0.1, Math.min(2.2, innerD - 1), rx(Math.min(3.6, innerW - 1)), dTop + 0.62, rz(Math.min(2.2, innerD - 1)), 0x1b3157, 0, 0.38, 0);
        }
      }
      // verrières sur les entrepôts et lofts
      if ((style === 'warehouse' || style === 'redBrickLoft') && innerW > 10 && innerD > 6) {
        for (let k = 0; k < 2; k++) cBox(this.detailBucket, 5.5, 0.18, 2.2, rx(5.5), dTop + 0.5, rz(2.2), 0x86b6d6, 0, 0, 0);
      }
    } else if (roofStyle === 'pitched' || roofStyle === 'mansard') {
      // toitures en pente : elles couvrent toute l'emprise, avec un simple débord d'égout de 0,25 m
      const isWh = style === 'warehouse';
      if (roofStyle === 'mansard') {
        // mansarde : pans raides en ardoise et sommet plat
        rH = 2.9 + rng() * 0.9;
        this.roofTileBucket.push(mansardGeo(w + 0.5, d + 0.5, rH, 0.68, cx, top, cz, 0x4b5058));
        // bandeau de rive en zinc entre le mur et l'ardoise
        cBox(this.detailBucket, w + 0.62, 0.18, d + 0.62, cx, top + 0.06, cz, 0x5d646c);
        // lucarnes sur les pans raides
        for (const s of [-0.28, 0.28]) {
          const dx = faceX || 1, dz = faceZ || 0;
          const lx = cx + dx * (w / 2 - 1.15) + (dx !== 0 ? 0 : s * w);
          const lz = cz + dz * (d / 2 - 1.15) + (dx !== 0 ? s * d : 0);
          cBox(this.detailBucket, dx !== 0 ? 1.2 : 1.5, 1.45, dx !== 0 ? 1.5 : 1.2, lx, top + rH * 0.46, lz, trim);
          cBox(this.detailBucket, dx !== 0 ? 0.08 : 0.85, 0.9, dx !== 0 ? 0.85 : 0.08, lx + dx * 0.32, top + rH * 0.44, lz + dz * 0.32, 0x22303a);
          cBox(this.detailBucket, dx !== 0 ? 0.5 : 1.75, 0.14, dx !== 0 ? 1.75 : 0.5, lx + dx * 0.2, top + rH * 0.46 + 0.8, lz + dz * 0.2, 0x5d646c);
        }
      } else {
        // toit en tuiles à deux pans et faîtage (ou toiture métallique pour les entrepôts)
        const span = Math.min(w, d);
        rH = isWh ? 3.0 + rng() * 1.0 : Math.max(2.8, Math.min(5.4, span * 0.3)) + rng() * 0.6;
        const rc = isWh ? 0x59636b : roofCol;
        this.roofTileBucket.push(hipRidgeGeo(w + 0.5, d + 0.5, rH, cx, top, cz, rc));
        // sous-face d'égout (corniche) sous le débord du toit
        cBox(this.detailBucket, w + 0.5, 0.12, d + 0.5, cx, top - 0.05, cz, trim);
        if (isWh) {
          // verrières en bande sur les deux pans de l'entrepôt
          const eave = (Math.min(w, d) + 0.5) / 2;
          const a = Math.atan2(rH, eave);
          const alongX = w >= d;
          const len = Math.max(w, d) * 0.34;
          for (const s of [-1, 1]) {
            for (const t of [0.38, 0.68]) {
              const off = eave * (1 - t) * s, sy = top + rH * t + 0.08;
              if (alongX) cBox(this.detailBucket, len, 0.12, 2.0, cx - len * 0.55, sy, cz + off, 0x86b6d6, 0, -s * a, 0);
              else cBox(this.detailBucket, 2.0, 0.12, len, cx + off, sy, cz - len * 0.55, 0x86b6d6, 0, s * a, 0);
            }
          }
        }
      }
      // cheminées en brique
      if (isBrick || style === 'hotelCream' || rng() > 0.55) {
        const chx = cx + (rng() - 0.5) * (w * 0.5), chz = cz + (rng() - 0.5) * (d * 0.5);
        cBox(this.detailBucket, 0.85, rH * 0.7 + 1.6, 0.85, chx, top + rH * 0.55 + 0.9, chz, 0x8a4a3a);
        cBox(this.detailBucket, 1.08, 0.2, 1.08, chx, top + rH * 0.55 + 1.75, chz, 0x4a4038);
      }
    }

    // toits plats : équipements techniques, antenne, château d'eau, héliport (tous posés sur la dalle, dans le parapet)
    if (flatRoof) {
      const rx = (size) => cx + (rng() - 0.5) * Math.max(0, rInnerW - size);
      const rz = (size) => cz + (rng() - 0.5) * Math.max(0, rInnerD - size);
      if (rInnerW > 7 && rInnerD > 7) {
        const nUnits = 1 + Math.floor(rng() * 3) + (h > 40 ? 1 : 0);
        for (let k = 0; k < nUnits; k++) {
          const uw = Math.min(1.8 + rng() * 2.8, rInnerW - 1), ud = Math.min(1.8 + rng() * 2.8, rInnerD - 1), uh = 0.9 + rng() * 1.5;
          const ux = rx(uw), uz = rz(ud);
          this.roofPropBucket.push(new THREE.BoxGeometry(uw, uh, ud).translate(ux, rDeckY + uh / 2, uz));
          cCyl(this.detailBucket, 0.55, 0.55, uh + 1.0, ux, rDeckY + (uh + 1.0) / 2, uz, 0x7d858c, 10);
        }
      }
      if (h > 55) {
        const ah = 7 + rng() * 11;
        const mast = new THREE.CylinderGeometry(0.12, 0.2, ah, 6);
        mast.translate(cx + (rng() - 0.5) * Math.max(0, rInnerW * 0.5), rDeckY + ah / 2, cz + (rng() - 0.5) * Math.max(0, rInnerD * 0.5));
        this.roofPropBucket.push(mast);
      }
      if (isBrick && rng() > 0.4 && rInnerW > 8 && rInnerD > 8) {
        const tx = rx(4), tz = rz(4);
        cCyl(this.detailBucket, 1.7, 1.7, 3.4, tx, rDeckY + 1.7, tz, 0x8a5f3c, 12);
        this.roofTileBucket.push(hipRoofGeo(3.6, 3.6, 1.2, tx, rDeckY + 3.4, tz, 0x4a3a2e));
        for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) cBox(this.detailBucket, 0.14, 1.2, 0.14, tx + ox, rDeckY + 0.6, tz + oz, 0x2b2f35);
      }
      if (h > 70 && rInnerW > 12 && rInnerD > 12 && spec.i !== undefined && spec.i >= 2 && spec.i <= 5 && rng() > 0.5) {
        // héliport sur une grande tour du centre
        cCyl(this.detailBucket, 5.2, 5.2, 0.12, cx, rDeckY + 0.06, cz, 0x3a4148, 24);
        cCyl(this.detailBucket, 4.6, 4.6, 0.14, cx, rDeckY + 0.08, cz, 0x565e66, 24);
        cBox(this.detailBucket, 2.6, 0.05, 0.5, cx, rDeckY + 0.18, cz, 0xe8e2d2);
        cBox(this.detailBucket, 0.5, 0.05, 1.8, cx - 0.85, rDeckY + 0.18, cz, 0xe8e2d2);
        cBox(this.detailBucket, 0.5, 0.05, 1.8, cx + 0.85, rDeckY + 0.18, cz, 0xe8e2d2);
      }
    }

    this._addCollider(cx, cz, collW, collD, top + rH + 0.8);
    this.buildings.push({ i: spec.i, j: spec.j, cx, cz, w, d, h, style, top, collW, collD, roofStyle });
  }

  /* Enseigne en relief prise dans l'atlas (64 commerces différents). */
  _addAtlasSign(x, y, z, w, h, ry, nx, nz, idx, frameCol = 0x1a1e24) {
    const A = this.signAtlas;
    const cols = A.cols, rows = A.rows;
    const col = ((idx % cols) + cols) % cols, row = Math.floor(idx / cols) % rows;
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (col + uv.getX(i)) / cols, 1 - (row + 1 - uv.getY(i)) / rows);
    }
    g.rotateY(ry);
    g.translate(x, y, z);
    this._addBucket('__signatlas', g);
    // caisson et cadre de l'enseigne, qui dépassent du mur
    const t = 0.12, dep = 0.26, off = 0.06;
    const bx = x + nx * off, bz = z + nz * off;
    cBox(this.detailBucket, nx !== 0 ? dep : w + t * 2, t, nx !== 0 ? w + t * 2 : dep, bx, y + h / 2 + t / 2, bz, frameCol);
    cBox(this.detailBucket, nx !== 0 ? dep : w + t * 2, t, nx !== 0 ? w + t * 2 : dep, bx, y - h / 2 - t / 2, bz, frameCol);
    cBox(this.detailBucket, nx !== 0 ? dep : t, h, nx !== 0 ? t : dep, bx + (nx !== 0 ? 0 : w / 2 + t / 2), y, bz + (nx !== 0 ? w / 2 + t / 2 : 0), frameCol);
    cBox(this.detailBucket, nx !== 0 ? dep : t, h, nx !== 0 ? t : dep, bx + (nx !== 0 ? 0 : -(w / 2 + t / 2)), y, bz + (nx !== 0 ? -(w / 2 + t / 2) : 0), frameCol);
  }

  /* Une seule boutique par façade d'immeuble : le reste du rez-de-chaussée est en pierre,
     avec l'entrée des étages. Chaque boutique a sa couleur, sa largeur et son plan. */
  _addShopFronts(cx, cz, halfW, halfD, y0, pH, rng, sides, trim, awning, style, offU, offV) {
    const D = this.detailBucket;
    let prev = -1;
    for (const [dx, dz] of sides) {
      const faceLen = dx !== 0 ? halfD * 2 : halfW * 2;
      const at = (sv, off) => [cx + dx * (halfW + off) + (dx !== 0 ? 0 : sv), cz + dz * (halfD + off) + (dx !== 0 ? sv : 0)];
      // choix d'une boutique parmi les plus larges (les autres ne servent que dans les zones étroites)
      const cands = [];
      for (let i = 0; i < SHOP_BAY_COUNT; i++) {
        if (SHOP_WIDTH[i] >= 7.0 && SHOP_WIDTH[i] <= faceLen - 1.8 && i !== prev) cands.push(i);
      }
      if (!cands.length) for (let i = 0; i < SHOP_BAY_COUNT; i++) if (SHOP_WIDTH[i] <= faceLen - 1.2 && i !== prev) cands.push(i);
      const v = cands.length ? cands[Math.floor(rng() * cands.length)] : 0;
      prev = v;
      const natW = SHOP_WIDTH[v];
      const w = Math.min(natW, faceLen - 1.4);
      const cropped = w < natW - 0.01;
      const room = faceLen - w;
      const start = 0.7 + rng() * Math.max(0, room - 1.4);
      const s0 = start - faceLen / 2;
      const along = s0 + w / 2;
      const px = cx + dx * (halfW + 0.03) + (dx !== 0 ? 0 : along);
      const pz = cz + dz * (halfD + 0.03) + (dx !== 0 ? along : 0);
      const ry = Math.atan2(dx, dz);
      const g = new THREE.PlaneGeometry(w, pH);
      if (cropped) {
        const uv = g.attributes.uv, fu = w / natW;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fu);
      }
      g.rotateY(ry);
      g.translate(px, y0 + pH / 2, pz);
      this._addBucket('shop' + v, g);
      // le reste du rez-de-chaussée garde la façade de l'immeuble (pierre / brique), pas du béton nu
      const putGap = (sa, sb) => {
        const gl = sb - sa;
        if (gl < 0.15) return;
        const mid = (sa + sb) / 2;
        if (dx !== 0) this._addBucket(style, makeTiledBox(0.12, pH, gl, cx + dx * (halfW - 0.03), y0 + pH / 2, cz + mid, 13, 13, offU, offV));
        else this._addBucket(style, makeTiledBox(gl, pH, 0.12, cx + mid, y0 + pH / 2, cz + dz * (halfD - 0.03), 13, 13, offU, offV));
      };
      putGap(-faceLen / 2, s0);
      putGap(s0 + w, faceLen / 2);
      // pilastres de pierre aux deux bords de la boutique
      for (const sp of [s0, s0 + w]) {
        const [ex, ez] = at(sp, 0.14);
        cBox(D, dx !== 0 ? 0.36 : 0.52, pH, dx !== 0 ? 0.52 : 0.36, ex, y0 + pH / 2, ez, trim);
      }
      // enseigne 3D au-dessus de la vitrine
      const signW = Math.min(4.8, w * 0.66), signH = signW * 0.42;
      this._addAtlasSign(px + dx * 0.16, y0 + pH - 0.6, pz + dz * 0.16, signW, signH, ry, dx, dz, Math.floor(rng() * 64), 0x1a1e24);
      // auvent ou enseigne drapeau selon la boutique
      const type = SHOP_AWN_TYPE[v] || 'slope';
      const awnCol = SHOP_AWNING[v] ?? AWNING_COLORS[v % AWNING_COLORS.length];
      const aw = Math.min(w * 0.86, 5.8);
      if (type === 'slope') {
        const ax = px + dx * 0.55, az = pz + dz * 0.55;
        if (dx !== 0) {
          cBox(D, 1.15, 0.12, aw, ax, y0 + 3.05, az, awnCol, 0, 0, -dx * 0.34);
          cBox(D, 0.06, 0.3, aw, ax + dx * 0.5, y0 + 2.7, az, awnCol);
        } else {
          cBox(D, aw, 0.12, 1.15, ax, y0 + 3.05, az, awnCol, 0, dz * 0.34, 0);
          cBox(D, aw, 0.3, 0.06, ax, y0 + 2.7, az + dz * 0.5, awnCol);
        }
      } else if (type === 'box') {
        const ax = px + dx * 0.62, az = pz + dz * 0.62;
        if (dx !== 0) {
          cBox(D, 1.3, 0.16, aw, ax, y0 + 3.16, az, awnCol);
          cBox(D, 0.1, 0.34, aw, ax + dx * 0.62, y0 + 2.94, az, awnCol);
          for (const sg of [-1, 1]) cBox(D, 1.26, 0.08, 0.06, ax, y0 + 3.35, az + sg * aw * 0.42, 0x2a2e33);
        } else {
          cBox(D, aw, 0.16, 1.3, ax, y0 + 3.16, az, awnCol);
          cBox(D, aw, 0.34, 0.1, ax, y0 + 2.94, az + dz * 0.62, awnCol);
          for (const sg of [-1, 1]) cBox(D, 0.06, 0.08, 1.26, ax + sg * aw * 0.42, y0 + 3.35, az, 0x2a2e33);
        }
      } else if (type === 'blade') {
        const tx = dx !== 0 ? 0 : 1, tz = dx !== 0 ? 1 : 0;
        const bx = px + dx * 0.74 + tx * (w / 2 - 0.9), bz = pz + dz * 0.74 + tz * (w / 2 - 0.9);
        const idx = Math.floor(rng() * 64);
        this._addAtlasSign(bx + tx * 0.07, y0 + 3.5, bz + tz * 0.07, 1.35, 0.58, Math.atan2(tx, tz), tx, tz, idx, 0x1a1e24);
        this._addAtlasSign(bx - tx * 0.07, y0 + 3.5, bz - tz * 0.07, 1.35, 0.58, Math.atan2(-tx, -tz), -tx, -tz, idx, 0x1a1e24);
        cBox(D, dx !== 0 ? 0.55 : 0.08, 0.08, dx !== 0 ? 0.08 : 0.55, px + dx * 0.28 + tx * (w / 2 - 0.9), y0 + 3.86, pz + dz * 0.28 + tz * (w / 2 - 0.9), 0x1a1e24);
      }
      // entrée des étages dans le plus grand espace libre du rez-de-chaussée
      const gapL = start, gapR = room - start;
      const gap = Math.max(gapL, gapR);
      if (gap >= 3.6) {
        const sC = gapL >= gapR ? (-faceLen / 2 + start / 2) : (s0 + w + gapR / 2);
        const [ex, ez] = at(sC, 0.08);
        // cadre en pierre
        cBox(D, dx !== 0 ? 0.26 : 2.3, 0.3, dx !== 0 ? 2.3 : 0.26, ex + dx * 0.06, y0 + 3.02, ez + dz * 0.06, trim);
        for (const sg of [-1, 1]) cBox(D, 0.26, 2.86, 0.26, ex + dx * 0.06 + (dx !== 0 ? 0 : sg * 0.91), y0 + 1.43, ez + dz * 0.06 + (dx !== 0 ? sg * 0.91 : 0), trim);
        // vantail et petits carreaux vitrés
        cBox(D, dx !== 0 ? 0.14 : 1.56, 2.7, dx !== 0 ? 1.56 : 0.14, ex + dx * 0.04, y0 + 1.35, ez + dz * 0.04, 0x2b2620);
        for (const sg of [-1, 1]) cBox(D, dx !== 0 ? 0.17 : 0.5, 0.9, dx !== 0 ? 0.5 : 0.17, ex + dx * 0.05 + (dx !== 0 ? 0 : sg * 0.36), y0 + 1.95, ez + dz * 0.05 + (dx !== 0 ? sg * 0.36 : 0), 0x6a8794);
        cBox(D, dx !== 0 ? 0.2 : 0.08, 0.36, dx !== 0 ? 0.08 : 0.2, ex + dx * 0.1 + (dx !== 0 ? 0 : -0.2), y0 + 1.35, ez + dz * 0.1 + (dx !== 0 ? -0.2 : 0), 0xb8903a);
        // auvent et marche
        const [cx2, cz2] = at(sC, 0.55);
        if (dx !== 0) cBox(D, 0.95, 0.12, 2.5, cx2, y0 + 3.3, cz2, awning, 0, 0, -dx * 0.3);
        else cBox(D, 2.5, 0.12, 0.95, cx2, y0 + 3.3, cz2, awning, 0, dz * 0.3, 0);
        cBox(D, dx !== 0 ? 0.6 : 2.6, 0.16, dx !== 0 ? 2.6 : 0.6, ex + dx * 0.3, y0 + 0.08, ez + dz * 0.3, 0xa9a49a);
        // lampe et boîte aux lettres
        const [lx2, lz2] = at(sC, 0.16);
        cBox(D, dx !== 0 ? 0.18 : 0.34, 0.22, dx !== 0 ? 0.34 : 0.18, lx2, y0 + 2.55, lz2, 0xffd9a0);
        cBox(D, dx !== 0 ? 0.16 : 0.36, 0.3, dx !== 0 ? 0.36 : 0.16, ex + dx * 0.08 + (dx !== 0 ? 0 : 1.05), y0 + 1.5, ez + dz * 0.08 + (dx !== 0 ? 1.05 : 0), 0x8a9096);
      }
    }
  }

  /* Relief géométrique des façades : piliers, bandeaux d'étage, appuis et linteaux. */
  _addFacadeRelief(spec, b) {
    const { cx, cz, w, d, h, style, podium, rng, trim, awning, sides, isGlass } = b;
    const y0 = GRID.CURB;
    const baseY = podium ? y0 + 5.2 : y0;
    const bodyH = h - (podium ? 5.2 : 0);
    if (bodyH < 2.5 || style === 'warehouse') return;
    const pitch = 3.25; // 4 fenêtres par tuile de 13 m
    const reliefCol = isGlass ? (style === 'glassSunset' ? 0x4a3624 : 0x27313a) : trim;
    const allSides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of allSides) {
      const faceLen = dx !== 0 ? d : w;
      const hw = dx !== 0 ? w / 2 : d / 2;
      const isStreet = sides.some(([sx, sz]) => sx === dx && sz === dz);
      const nBay = Math.floor((faceLen - 0.5) / pitch);
      // piliers verticaux en relief (montants de béton ou ailettes de verre)
      const pilW = isGlass ? 0.16 : 0.36, pilD = isGlass ? 0.3 : 0.2;
      for (let k = 1; k <= nBay; k++) {
        const along = -faceLen / 2 + k * pitch;
        cBox(this.detailBucket, dx !== 0 ? pilD : pilW, bodyH, dx !== 0 ? pilW : pilD,
          cx + dx * (hw + pilD / 2) + (dx !== 0 ? 0 : along), baseY + bodyH / 2,
          cz + dz * (hw + pilD / 2) + (dx !== 0 ? along : 0), reliefCol);
      }
      // bandeaux d'étage (nez de dalle) tous les 3,25 m
      const bandD = isGlass ? 0.16 : 0.22;
      const bandH = isGlass ? 0.14 : 0.18;
      for (let k = 1; k * pitch < bodyH - 0.6; k++) {
        const fy = baseY + k * pitch;
        cBox(this.detailBucket, dx !== 0 ? bandD : faceLen + 0.12, bandH, dx !== 0 ? faceLen + 0.12 : bandD,
          cx + dx * (hw + bandD / 2 - 0.04), fy, cz + dz * (hw + bandD / 2 - 0.04), reliefCol);
      }
      // appuis de fenêtres et linteaux en pierre (immeubles classiques, côté rue)
      if (isStreet && !isGlass && style !== 'brutalist' && style !== 'redBrickLoft' && nBay > 0) {
        const winH = { tall: [0.27, 0.09], piers: [0.37, 0.12], loft: [0.2, 0.12] }[style] || [0.25, 0.156];
        const [sillF, topF] = winH;
        const winW = Math.min(pitch - 0.7, 1.85);
        const nFloor = Math.min(9, Math.floor(bodyH / pitch));
        for (let f = 0; f < nFloor; f++) {
          const fb = baseY + f * pitch;
          for (let k = 0; k < nBay; k++) {
            const along = -faceLen / 2 + (k + 0.5) * pitch;
            const wx = cx + dx * (hw + 0.12) + (dx !== 0 ? 0 : along);
            const wz = cz + dz * (hw + 0.12) + (dx !== 0 ? along : 0);
            cBox(this.detailBucket, dx !== 0 ? 0.28 : winW + 0.24, 0.11, dx !== 0 ? winW + 0.24 : 0.28, wx, fb + sillF * pitch, wz, 0xb4a88f);
            cBox(this.detailBucket, dx !== 0 ? 0.22 : winW + 0.36, 0.17, dx !== 0 ? winW + 0.36 : 0.22, wx, fb + (1 - topF) * pitch + 0.08, wz, trim);
          }
        }
      }
    }
    // arêtes d'angle en pierre ou en métal
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cBox(this.detailBucket, 0.44, bodyH, 0.44, cx + sx * (w / 2 + 0.06), baseY + bodyH / 2, cz + sz * (d / 2 + 0.06), reliefCol);
    }
    // entrée d'immeuble : porte encadrée, auvent et marche (immeubles sans podium)
    if (!podium && !isGlass && bodyH > 5) {
      const [dx, dz] = sides[0];
      const hw = dx !== 0 ? w / 2 : d / 2;
      const dW = 1.8, dH = 2.8;
      const ex = cx + dx * (hw + 0.1), ez = cz + dz * (hw + 0.1);
      cBox(this.detailBucket, dx !== 0 ? 0.3 : dW + 0.7, 0.28, dx !== 0 ? dW + 0.7 : 0.3, ex + dx * 0.05, y0 + dH + 0.14, ez + dz * 0.05, trim);
      for (const s of [-1, 1]) {
        cBox(this.detailBucket, dx !== 0 ? 0.3 : 0.3, dH, dx !== 0 ? 0.3 : 0.3, ex + dx * 0.05 + (dx !== 0 ? 0 : s * (dW / 2 + 0.15)), y0 + dH / 2, ez + dz * 0.05 + (dx !== 0 ? s * (dW / 2 + 0.15) : 0), trim);
      }
      cBox(this.detailBucket, dx !== 0 ? 0.12 : dW, dH, dx !== 0 ? dW : 0.12, ex + dx * 0.03, y0 + dH / 2, ez + dz * 0.03, 0x2b2119);
      cBox(this.detailBucket, dx !== 0 ? 0.9 : dW + 0.9, 0.12, dx !== 0 ? dW + 0.9 : 0.9, ex + dx * 0.48, y0 + dH + 0.52, ez + dz * 0.48, awning, 0, dx !== 0 ? 0 : dz * 0.3, dx !== 0 ? -dx * 0.3 : 0);
      cBox(this.detailBucket, dx !== 0 ? 0.5 : dW + 0.9, 0.16, dx !== 0 ? dW + 0.9 : 0.5, ex + dx * 0.28, y0 + 0.08, ez + dz * 0.28, 0xa9a49a);
    }
    // escalier de secours métallique sur les immeubles en brique
    if (!isGlass && ['brickRed', 'brickBrown', 'brownstone', 'redBrickLoft'].includes(style) && bodyH > 13 && rng() > 0.4) {
      const [dx, dz] = sides[0];
      const hw = dx !== 0 ? w / 2 : d / 2;
      const fw = 1.9, fd = 1.05, steel = 0x262b31;
      const targets = [];
      for (let f = 1; f * pitch + 2.4 < bodyH; f++) targets.push(baseY + f * pitch + 0.12);
      const offA = dx !== 0 ? -w * 0.22 : -d * 0.22;
      targets.forEach((fy, idx) => {
        const px = cx + dx * (hw + fd / 2) + (dx !== 0 ? 0 : offA);
        const pz = cz + dz * (hw + fd / 2) + (dx !== 0 ? offA : 0);
        cBox(this.detailBucket, dx !== 0 ? fd : fw, 0.07, dx !== 0 ? fw : fd, px, fy, pz, steel);
        const rx2 = px + dx * fd / 2, rz2 = pz + dz * fd / 2;
        cBox(this.detailBucket, dx !== 0 ? 0.06 : fw, 0.06, dx !== 0 ? fw : 0.06, rx2, fy + 0.95, rz2, steel);
        for (const s of [-1, 0, 1]) {
          cBox(this.detailBucket, 0.05, 0.9, 0.05, rx2 + (dx !== 0 ? 0 : s * fw * 0.46), fy + 0.5, rz2 + (dx !== 0 ? s * fw * 0.46 : 0), steel);
        }
        if (idx < targets.length - 1) {
          const sg = idx % 2 ? 1 : -1;
          if (dx !== 0) cBox(this.detailBucket, 0.5, 3.7, 0.1, px + dx * 0.1, fy + 1.72, pz + sg * 0.26, steel, 0, sg * 0.5, 0);
          else cBox(this.detailBucket, 0.1, 3.7, 0.5, px + sg * 0.26, fy + 1.72, pz + dz * 0.1, steel, 0, 0, sg * 0.5);
        }
      });
    }
  }

  /* Tour circulaire vitrée : podium commerçant en couronne, anneaux, ailettes et couronnement. */
  _addRoundTower(spec) {
    const { i, j, cx, cz, r, h, style, rng } = spec;
    const y0 = GRID.CURB, tile = 13, trim = TRIM_COLORS[style] ?? 0xb0a898;
    const pH = 5.2, podR = r + 1.3;
    const pod = new THREE.CylinderGeometry(podR, podR, pH, 28, 1, false);
    pod.translate(cx, y0 + pH / 2, cz);
    this.concreteBucket.push(pod);
    // couronne de boutiques (16 panneaux, une vitrine différente par panneau)
    const nPan = 16, panR = podR + 0.04, panW = 2 * panR * Math.tan(Math.PI / nPan);
    let prev = -1;
    for (let k = 0; k < nPan; k++) {
      const a = (k / nPan) * Math.PI * 2;
      const nx = Math.sin(a), nz = Math.cos(a);
      if (k % 2 === 1) {
        // pilier de pierre : une seule boutique tous les deux panneaux
        cBox(this.detailBucket, 0.56, pH, 0.42, cx + nx * (podR + 0.04), y0 + pH / 2, cz + nz * (podR + 0.04), trim, a);
        cBox(this.detailBucket, 0.22, 0.22, 0.22, cx + nx * (podR + 0.16), y0 + 2.55, cz + nz * (podR + 0.16), 0xffd9a0);
        continue;
      }
      const cands = [];
      for (let i = 0; i < SHOP_BAY_COUNT; i++) {
        if (SHOP_WIDTH[i] >= panW - 0.05 && SHOP_WIDTH[i] <= panW + 2.5 && i !== prev && (SHOP_AWN_TYPE[i] === 'slope' || SHOP_AWN_TYPE[i] === 'box')) cands.push(i);
      }
      const v = cands.length ? cands[Math.floor(rng() * cands.length)] : 0;
      prev = v;
      const g = new THREE.PlaneGeometry(panW, pH);
      const fu = panW / SHOP_WIDTH[v];
      if (fu < 0.999) {
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fu);
      }
      g.rotateY(a);
      g.translate(cx + nx * panR, y0 + pH / 2, cz + nz * panR);
      this._addBucket('shop' + v, g);
      const sw = Math.min(2.9, panW * 0.72);
      this._addAtlasSign(cx + nx * (panR + 0.14), y0 + pH - 0.6, cz + nz * (panR + 0.14), sw, sw * 0.42, a, nx, nz, Math.floor(rng() * 64), 0x1a1e24);
      const awnCol = SHOP_AWNING[v] ?? AWNING_COLORS[k % AWNING_COLORS.length];
      cBox(this.detailBucket, panW * 0.86, 0.12, 1.1, cx + nx * (panR + 0.55), y0 + 3.05, cz + nz * (panR + 0.55), awnCol, a, 0.34, 0);
    }
    // corniche du podium
    cCyl(this.detailBucket, podR + 0.3, podR + 0.3, 0.3, cx, y0 + pH + 0.02, cz, trim, 28);
    const bodyH = Math.max(8, h - pH);
    const body = new THREE.CylinderGeometry(r, r, bodyH, 28, 1, false);
    const uv = body.attributes.uv;
    const uRep = Math.max(2, Math.round((2 * Math.PI * r) / tile));
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * uRep, uv.getY(k) * (bodyH / tile));
    body.translate(cx, y0 + pH + bodyH / 2, cz);
    this._addBucket(style, body);
    // ailettes verticales et anneaux tous les 3 étages
    const finCol = style === 'glassSunset' ? 0x4a3624 : 0x27313a;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.13;
      cBox(this.detailBucket, 0.34, bodyH, 0.26, cx + Math.sin(a) * (r + 0.08), y0 + pH + bodyH / 2, cz + Math.cos(a) * (r + 0.08), finCol, a);
    }
    for (let k = 1; k * 4 * 3.25 < bodyH - 0.5; k++) {
      cCyl(this.detailBucket, r + 0.18, r + 0.18, 0.2, cx, y0 + pH + k * 4 * 3.25, cz, trim, 28);
    }
    // couronnement : étage en retrait, chapeau, flèche et feu de balisage
    const topY = y0 + pH + bodyH;
    cCyl(this.detailBucket, r + 0.4, r + 0.4, 0.5, cx, topY + 0.25, cz, trim, 28);
    const cH = 5 + rng() * 5;
    const capR = r * 0.76;
    const cap = new THREE.CylinderGeometry(capR * 0.9, capR, cH, 24, 1, false);
    const cuv = cap.attributes.uv;
    const cRep = Math.max(2, Math.round((2 * Math.PI * capR) / tile));
    for (let k = 0; k < cuv.count; k++) cuv.setXY(k, cuv.getX(k) * cRep, cuv.getY(k) * (cH / tile));
    cap.translate(cx, topY + 0.5 + cH / 2, cz);
    this._addBucket(style, cap);
    const capTop = topY + 0.5 + cH;
    cCyl(this.detailBucket, capR * 0.94, capR * 0.94, 0.32, cx, capTop + 0.12, cz, 0x3a4148, 24);
    const mastH = 8 + rng() * 10;
    cCyl(this.detailBucket, 0.12, 0.22, mastH, cx, capTop + 0.28 + mastH / 2, cz, 0x454c55, 8);
    cBox(this.detailBucket, 0.34, 0.34, 0.34, cx, capTop + 0.28 + mastH, cz, 0xff5040);
    const collW = (r + 1.3) * 2;
    this._addCollider(cx, cz, collW, collW, capTop + 1);
    this.buildings.push({ i, j, cx, cz, w: r * 2, d: r * 2, h, style, top: capTop, collW, collD: collW, roofStyle: 'round' });
  }

  _buildRegularBlock(i, j, cx, cz) {
    const rng = makeRng(9001 + i * 131 + j * 977);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const dist = Math.hypot(i - 3.5, j - 3.5);
    const industrial = (i >= 6 && j >= 5) || (j >= 6 && i >= 5);
    // tour circulaire vitrée dans le centre d'affaires (silhouette unique)
    if (dist <= 1.85 && rng() < 0.32) {
      const style = pick(['glassBlue', 'glassTeal', 'modernDark', 'glassBlue', 'glassTeal']);
      this._addRoundTower({ i, j, cx, cz, r: 15.5 + rng() * 3.5, h: 86 + rng() * 68, style, rng });
      return;
    }
    if (industrial) {
      // Zone industrielle : entrepôts en tôle et lofts en brique rouge
      const horizontal = rng() > 0.5;
      for (let k = 0; k < 2; k++) {
        const off = (k === 0 ? -1 : 1) * 12;
        const style = rng() < 0.6 ? 'warehouse' : 'redBrickLoft';
        const h = (style === 'warehouse' ? 9 : 13) + rng() * 6;
        const roofStyle = style === 'warehouse' ? 'pitched' : (rng() < 0.4 ? 'terrace' : 'flat');
        if (horizontal) {
          this._addBuilding({ i, j, cx, cz: cz + off, w: 44, d: 21, h, style, podium: false, rng, roofStyle });
        } else {
          this._addBuilding({ i, j, cx: cx + off, cz, w: 21, d: 44, h, style, podium: false, rng, roofStyle });
        }
      }
      return;
    }
    if (dist <= 1.85) {
      // Centre d'affaires : tours de verre, art déco et béton brut, avec étages en retrait
      const towerStyles = ['glassBlue', 'glassTeal', 'glassSunset', 'modernDark', 'artDeco', 'brutalist', 'modernWhite', 'modernConcrete', 'glassBlue', 'glassTeal'];
      const pickTower = () => {
        const st = pick(towerStyles);
        const rs = st === 'artDeco' ? (rng() < 0.55 ? 'crown' : 'setback') : st === 'brutalist' ? 'flat' : st === 'modernWhite' || st === 'modernConcrete' ? 'setback' : 'setback';
        return [st, rs];
      };
      const mode = rng();
      if (mode < 0.3) {
        const w = 40 + rng() * 5, d = 40 + rng() * 5;
        const h = 92 + rng() * 62;
        const [st, rs] = pickTower();
        this._addBuilding({ i, j, cx, cz, w, d, h, style: st, podium: true, rng, roofStyle: rs });
      } else {
        const alongX = rng() > 0.5;
        for (let a = 0; a < 2; a++) {
          for (let b = 0; b < 2; b++) {
            if (mode > 0.7 || (a === 0 && b === 0)) {
              const w = 20.5, d = 20.5;
              const off = 11.6;
              const bx = alongX ? cx + (b === 0 ? -off : off) : cx + (a === 0 ? -off : off);
              const bz = alongX ? cz + (a === 0 ? -off : off) : cz + (b === 0 ? -off : off);
              const h = 58 + rng() * 74 + (b === 0 ? 0 : 12);
              const [st, rs] = pickTower();
              this._addBuilding({ i, j, cx: bx, cz: bz, w, d, h, style: st, podium: true, rng, roofStyle: rs });
            }
          }
        }
        if (mode <= 0.7) {
          // immeuble à deux ailes : la seconde moitié reçoit une autre tour
          const off = 11.6;
          for (let k = 0; k < 2; k++) {
            const bx = alongX ? cx + (k === 0 ? -off : off) : cx;
            const bz = alongX ? cz : cz + (k === 0 ? -off : off);
            const already = this.buildings.some((b) => b.i === i && b.j === j && Math.hypot(b.cx - bx, b.cz - bz) < 4);
            if (!already) {
              const w = alongX ? 20.5 : 44;
              const d = alongX ? 44 : 20.5;
              const h = 70 + rng() * 62;
              const [st, rs] = pickTower();
              this._addBuilding({ i, j, cx: bx, cz: bz, w, d, h, style: st, podium: true, rng, roofStyle: rs });
            }
          }
        }
      }
      return;
    }
    if (dist <= 3.25) {
      // Centre-ville : hôtels particuliers, immeubles en brique, art déco et contemporain
      const styles = ['concreteWarm', 'concreteCool', 'brownstone', 'brickBrown', 'brickRed', 'hotelCream', 'artDeco', 'modernWhite', 'glassTeal', 'modernConcrete', 'stucco', 'redBrickLoft'];
      const off = 11.6;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          const style = pick(styles);
          const w = 20.5 + rng() * 1.4, d = 20.5 + rng() * 1.4;
          const h = 19 + rng() * 25 + (style.startsWith('glass') ? 8 : 0);
          const podium = !style.startsWith('brick') || rng() > 0.5;
          let roofStyle = 'flat';
          if (style === 'hotelCream' || style === 'brownstone') roofStyle = rng() < 0.55 ? 'mansard' : 'flat';
          else if (style === 'artDeco') roofStyle = rng() < 0.35 ? 'crown' : 'terrace';
          else if (style === 'modernWhite' || style === 'modernConcrete') roofStyle = rng() < 0.55 ? 'terrace' : 'flat';
          this._addBuilding({ i, j, cx: cx + (b === 0 ? -off : off), cz: cz + (a === 0 ? -off : off), w, d, h, style, podium, rng, roofStyle });
        }
      }
      return;
    }
    // Quartiers périphériques : chaque secteur a son identité architecturale
    let styles, roofFor, minH, maxH;
    if (i <= 1 && j <= 1) {
      // Nord-ouest : quartier résidentiel ancien (briques, pierre brune, toits en pente)
      styles = ['brickRed', 'brickBrown', 'brownstone', 'stucco', 'brickRed', 'hotelCream'];
      roofFor = () => (rng() < 0.78 ? 'pitched' : 'flat');
      minH = 9.5; maxH = 17.5;
    } else if (i <= 2 && j >= 5) {
      // Sud : quartier traditionnel méditerranéen (enduits clairs, tuiles terre cuite)
      styles = ['mediterranean', 'stucco', 'mediterranean', 'concreteWarm', 'brownstone'];
      roofFor = () => (rng() < 0.7 ? 'pitched' : 'flat');
      minH = 9.5; maxH = 16;
    } else if (i >= 6 && j <= 2) {
      // Est : quartier contemporain (immeubles bas de verre et de béton clair, terrasses)
      styles = ['modernWhite', 'modernConcrete', 'glassTeal', 'brutalist', 'artDeco'];
      roofFor = () => (rng() < 0.5 ? 'terrace' : 'flat');
      minH = 14; maxH = 30;
    } else {
      // Autres quartiers : petits immeubles mixtes
      styles = ['brickRed', 'brickBrown', 'stucco', 'hotelCream', 'concreteWarm', 'brownstone'];
      roofFor = () => (rng() < 0.5 ? 'pitched' : 'flat');
      minH = 9.5; maxH = 18;
    }
    const off = 11.8;
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        const style = pick(styles);
        const w = 18.5 + rng() * 2.5, d = 18.5 + rng() * 2.5;
        const h = minH + rng() * (maxH - minH) + (style.startsWith('glass') ? 8 : 0);
        this._addBuilding({ i, j, cx: cx + (b === 0 ? -off : off), cz: cz + (a === 0 ? -off : off), w, d, h, style, podium: false, rng, roofStyle: roofFor() });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Base militaire « Fort Nova » (bloc 7,7)                            */
  /* ------------------------------------------------------------------ */
  _buildMilitaryBase(i, j, cx, cz) {
    const y0 = GRID.CURB;
    const D = this.detailBucket;
    const WB = this.whiteBucket;
    const HW = 28.4; // demi-largeur de l'enceinte
    const olive = 0x55613f, oliveDark = 0x3c4632, concreteCol = 0x9b9a90, warn = 0xd9c23a;
    this.base = { i, j, cx, cz, half: HW, inner: 27 };

    // dalle béton sur tout le bloc
    this.concreteBucket.push(makeTiledBox(57, 0.08, 57, cx, y0 + 0.04, cz, 10, 10));
    // piste d'atterrissage en asphalte
    const rwMat = this.mat.asphalt.clone();
    rwMat.map = this.textures.asphalt.clone();
    rwMat.map.repeat.set(14, 3);
    rwMat.map.needsUpdate = true;
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(52, 10), rwMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(cx, y0 + 0.09, cz + 7);
    runway.receiveShadow = true;
    this.scene.add(runway);
    // marquages de la piste : axe central, seuils, numéros de seuil
    for (let k = -6; k <= 6; k++) this._addFlat(WB, 2.2, 0.36, cx + k * 3.8, y0 + 0.095, cz + 7);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 5; k++) this._addFlat(WB, 0.42, 0.95, cx + sx * 24.3, y0 + 0.095, cz + 7 - 3.4 + k * 1.7);
      this._addFlat(WB, 0.42, 6.2, cx + sx * 25.6, y0 + 0.095, cz + 7);
    }
    // bandes d'arrêt le long des bords
    for (const sz of [-1, 1]) this._addFlat(WB, 48, 0.16, cx, y0 + 0.095, cz + 7 + sz * 4.6);

    // enceinte : murs béton avec ouverture au nord pour le portail
    const wh = 3.2, wt = 0.45;
    const wall = (w, d, x, z, cw, cd) => {
      this.concreteBucket.push(makeTiledBox(w, wh, d, x, y0 + wh / 2, z, 6, 3));
      cBox(D, w + 0.14, 0.14, d + 0.14, x, y0 + wh + 0.07, z, 0xd6d3c6);
      this._addCollider(x, z, cw ?? w, cd ?? d, wh);
    };
    const gateHalf = 5.6;
    const sideLen = HW - gateHalf;
    wall(sideLen, wt, cx - gateHalf - sideLen / 2, cz - HW, sideLen, wt);
    wall(sideLen, wt, cx + gateHalf + sideLen / 2, cz - HW, sideLen, wt);
    wall(wt, HW * 2, cx - HW, cz, wt, HW * 2);
    wall(wt, HW * 2, cx + HW, cz, wt, HW * 2);
    wall(HW * 2, wt, cx, cz + HW, HW * 2, wt);

    // portail : piliers, barrière levée, panneau « FORT NOVA »
    for (const sx of [-1, 1]) {
      this.concreteBucket.push(makeTiledBox(1.0, 4.8, 1.0, cx + sx * gateHalf, y0 + 2.4, cz - HW, 3, 3));
      cBox(D, 1.3, 0.2, 1.3, cx + sx * gateHalf, y0 + 4.9, cz - HW, 0xd6d3c6);
      cBox(D, 0.18, 4.4, 0.18, cx + sx * gateHalf, y0 + 2.2, cz - HW - 0.55, oliveDark);
    }
    const signMat = this.getSignMaterial('FORT NOVA', '#dfe6c8', '#26311f', 'ZONE MILITAIRE · ACCÈS INTERDIT');
    const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 1.9), signMat);
    gateSign.position.set(cx, y0 + 6.1, cz - HW - 0.05);
    gateSign.rotation.y = Math.PI;
    this.scene.add(gateSign);
    // barrière levée (rayée jaune / noir)
    for (let k = 0; k < 6; k++) {
      cBox(D, 0.12, 0.12, 0.8, cx - 1.6, y0 + 1.3 + k * 0.05, cz - HW - 0.3 - k * 0.78, k % 2 ? 0x1c1f22 : warn, 0, -1.12, 0);
    }
    cBox(D, 0.35, 1.3, 0.35, cx - 1.6, y0 + 0.65, cz - HW - 0.3, 0x33393d);

    // guérite à gauche du portail
    {
      const gx = cx - 10, gz = cz - 25;
      this.concreteBucket.push(makeTiledBox(3.2, 2.9, 3.2, gx, y0 + 1.45, gz, 3, 3));
      cBox(D, 3.3, 0.95, 3.3, gx, y0 + 1.95, gz, 0x263740);
      cBox(D, 4.0, 0.22, 4.0, gx, y0 + 3.0, gz, oliveDark);
      cBox(D, 0.9, 2.1, 0.12, gx + 0.4, y0 + 1.05, gz + 1.64, 0x2b3036);
      this._addCollider(gx, gz, 3.2, 3.2, 3.2);
    }

    // tour de contrôle à droite du portail
    {
      const tx = cx + 19.5, tz = cz - 19.5;
      this.concreteBucket.push(makeTiledBox(5.2, 9.0, 5.2, tx, y0 + 4.5, tz, 4, 4));
      cBox(D, 6.6, 2.7, 6.6, tx, y0 + 10.35, tz, 0x2a3c47);
      for (const [ox, oz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) cBox(D, 0.55, 2.9, 0.55, tx + ox * 3.1, y0 + 10.35, tz + oz * 3.1, 0x3e4636);
      cBox(D, 7.4, 0.32, 7.4, tx, y0 + 11.85, tz, oliveDark);
      cBox(D, 7.0, 1.0, 0.14, tx, y0 + 12.5, tz - 3.5, 0xb9b7ad);
      cBox(D, 7.0, 1.0, 0.14, tx, y0 + 12.5, tz + 3.5, 0xb9b7ad);
      cBox(D, 0.14, 1.0, 7.0, tx - 3.5, y0 + 12.5, tz, 0xb9b7ad);
      cBox(D, 0.14, 1.0, 7.0, tx + 3.5, y0 + 12.5, tz, 0xb9b7ad);
      cCyl(D, 0.09, 0.13, 5.0, tx + 2.2, y0 + 15.5, tz + 2.2, 0x4a4f55, 6);
      cBox(D, 0.3, 0.3, 0.3, tx + 2.2, y0 + 18.1, tz + 2.2, 0xff5040);
      this._addCollider(tx, tz, 5.2, 5.2, 12);
    }

    // casernes (murs olive, toit sombre, fenêtres et porte)
    const barracks = (bx, bz) => {
      const bw = 12, bd = 8, bh = 4.4;
      cBox(D, bw, bh, bd, bx, y0 + bh / 2, bz, olive);
      cBox(D, bw + 0.5, 0.28, bd + 0.5, bx, y0 + bh + 0.14, bz, oliveDark);
      cBox(D, 1.5, 2.4, 0.16, bx + bw / 2 + 0.04, y0 + 1.2, bz + 1.8, 0x2b3036);
      for (let k = 0; k < 3; k++) {
        cBox(D, 0.12, 1.0, 0.9, bx + bw / 2 + 0.03, y0 + 2.5, bz - 2.4 + k * 1.8, 0x2a3a44);
      }
      for (let k = 0; k < 4; k++) {
        cBox(D, 1.0, 1.0, 0.12, bx - 3.6 + k * 2.4, y0 + 2.5, bz + bd / 2 + 0.03, 0x2a3a44);
      }
      this._addCollider(bx, bz, bw, bd, bh);
    };
    barracks(cx - 20.5, cz - 16);
    barracks(cx - 20.5, cz - 4.5);

    // dépôt de munitions + caisses
    {
      const dx = cx + 16.5, dz = cz - 5.5;
      this.concreteBucket.push(makeTiledBox(9, 3.8, 9, dx, y0 + 1.9, dz, 4, 2));
      cBox(D, 9.5, 0.3, 9.5, dx, y0 + 3.95, dz, oliveDark);
      cBox(D, 2.6, 2.8, 0.18, dx, y0 + 1.4, dz - 4.56, 0x33383c);
      cBox(D, 2.8, 0.2, 0.3, dx, y0 + 2.9, dz - 4.62, warn);
      const depSign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.1), this.getSignMaterial('DÉPÔT DE MUNITIONS', '#f0e4b0', '#3a2c16', 'ACCÈS RÉSERVÉ'));
      depSign.position.set(dx, y0 + 5.0, dz - 4.62);
      depSign.rotation.y = Math.PI;
      this.scene.add(depSign);
      cBox(D, 0.14, 2.0, 0.14, dx - 2.6, y0 + 4.0, dz - 4.7, 0x3e4636);
      cBox(D, 0.14, 2.0, 0.14, dx + 2.6, y0 + 4.0, dz - 4.7, 0x3e4636);
      this._addCollider(dx, dz, 9, 9, 4.2);
      // caisses de munitions et de ravitaillement
      let n = 0;
      for (const [ox, oz, col] of [[-1.6, -2.2, 0x4f5c3c], [0.2, -2.5, 0x8a7c58], [1.8, -1.9, 0x4f5c3c], [-0.8, -6.4, 0x8a7c58], [0.9, -6.7, 0x4f5c3c]]) {
        cBox(D, 1.15, 1.0, 1.15, dx + ox, y0 + 0.55, dz + oz, col);
        cBox(D, 1.18, 0.14, 1.18, dx + ox, y0 + 1.12, dz + oz, 0x3a3f34);
        if (n === 0) cBox(D, 1.15, 1.0, 1.15, dx + ox, y0 + 1.57, dz + oz, 0x4f5c3c);
        n++;
      }
    }

    // cuves de carburant
    for (const oz of [-3.2, 1.4]) {
      const fx = cx + 23.6, fz = cz + oz;
      cCyl(D, 1.55, 1.55, 3.6, fx, y0 + 1.8, fz, 0xb3b6ab, 16);
      cCyl(D, 1.6, 1.6, 0.3, fx, y0 + 3.5, fz, 0x8d9086, 16);
      cBox(D, 3.2, 0.35, 3.2, fx, y0 + 0.18, fz, 0x777a70);
      this._addCollider(fx, fz, 3.2, 3.2, 3.8);
    }

    // radar
    {
      const rx = cx + 24.2, rz = cz - 25;
      cCyl(D, 0.16, 0.22, 7.2, rx, y0 + 3.6, rz, 0x4a4f55, 8);
      cBox(D, 0.9, 0.5, 0.9, rx, y0 + 7.3, rz, 0x3e4636);
      const dish = new THREE.CylinderGeometry(0.12, 2.1, 0.55, 16, 1, true);
      dish.rotateX(1.05);
      dish.translate(rx - 0.5, y0 + 8.4, rz - 0.6);
      D.push(paintGeo(dish, 0xd4d6cf));
      this._addCollider(rx, rz, 1.0, 1.0, 8);
    }

    // mâts de projecteurs aux quatre coins
    for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
      const px = cx + sx * 26, pz = cz + sz * 26;
      cCyl(D, 0.12, 0.18, 6.4, px, y0 + 3.2, pz, 0x3e4636, 6);
      cBox(D, 0.9, 0.16, 1.5, px, y0 + 6.5, pz - sz * 0.6, 0x2f352c);
      cBox(D, 0.75, 0.5, 0.35, px, y0 + 6.35, pz - sz * 1.2, 0xfff4cf);
      this._addCollider(px, pz, 0.5, 0.5, 6);
    }

    // murets de sacs de sable devant le portail et le long du dépôt
    const sandbags = (sx0, sz0, count, ry) => {
      for (let k = 0; k < count; k++) {
        const off = (k - (count - 1) / 2) * 0.95;
        const x = sx0 + (ry === 0 ? off : 0), z = sz0 + (ry === 0 ? 0 : off);
        cBox(D, ry === 0 ? 0.9 : 0.5, 0.42, ry === 0 ? 0.5 : 0.9, x, y0 + 0.21, z, 0xbfae82);
        if (k % 2 === 0) cBox(D, ry === 0 ? 0.88 : 0.5, 0.42, ry === 0 ? 0.5 : 0.88, x + (ry === 0 ? 0.12 : 0), y0 + 0.63, z + (ry === 0 ? 0 : 0.12), 0xb3a277);
      }
    };
    sandbags(cx - 8.6, cz - 22.5, 6, 0);
    sandbags(cx + 8.6, cz - 22.5, 6, 0);
    sandbags(cx + 11.6, cz - 5.5, 7, 1);

    // deux hangars au sud, portes ouvertes vers la piste
    const hangar = (hx, hz) => {
      const hw = 9.5, hd = 6.5, hh = 6.2;
      cBox(D, hw * 2, hh, hd * 2, hx, y0 + hh / 2, hz, 0x858b7b);
      cBox(D, hw * 2 + 0.8, 0.5, hd * 2 + 0.8, hx, y0 + hh + 0.25, hz, 0x4c5448);
      cBox(D, hw * 2 - 1.2, 0.9, hd * 2 - 1.2, hx, y0 + hh + 0.9, hz, 0x3f473d);
      // grande ouverture sombre et cadre de porte
      cBox(D, 11.5, hh - 1.2, 0.2, hx, y0 + (hh - 1.2) / 2, hz - hd + 0.06, 0x1c2228);
      for (const s of [-1, 1]) cBox(D, 0.6, hh, 0.5, hx + s * 6.0, y0 + hh / 2 - 0.2, hz - hd + 0.1, 0x5c6354);
      cBox(D, 12.6, 0.7, 0.5, hx, y0 + hh - 1.15, hz - hd + 0.1, 0x5c6354);
      // numéro de hangar
      cBox(D, 2.2, 0.9, 0.12, hx - 6.4, y0 + hh + 0.9, hz - hd - 0.2, warn);
      this._addCollider(hx, hz, hw * 2, hd * 2, hh + 1.2);
    };
    hangar(cx - 13.5, cz + 20.5);
    hangar(cx + 13.5, cz + 20.5);

    // drapeaux près du portail
    for (const sx of [-1, 1]) {
      const fx = cx + sx * 8.6, fz = cz - 26.1;
      cCyl(D, 0.07, 0.1, 7.2, fx, y0 + 3.6, fz, 0xcfd2c8, 6);
      cBox(D, 2.2, 1.35, 0.06, fx + 1.15, y0 + 6.45, fz, 0x4d5a3a);
      cBox(D, 2.2, 0.45, 0.07, fx + 1.15, y0 + 6.45, fz, 0x66744a);
    }
  }

  _buildPark(i, j, cx, cz) {
    // grass and paths
    const grass = makeTiledPlane(50.5, 50.5, cx, GRID.CURB + 0.012, cz, 9, 9);
    this._addBucket('__grass', grass);
    const paths = [
      makeTiledPlane(3.2, 50, cx, GRID.CURB + 0.02, cz, 4, 4),
      makeTiledPlane(50, 3.2, cx, GRID.CURB + 0.021, cz, 4, 4),
    ];
    for (const p of paths) this._addBucket('__gravel', p);
    // circular plaza
    const plaza = new THREE.CircleGeometry(8.2, 36);
    plaza.rotateX(-Math.PI / 2);
    const uv = plaza.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 5, uv.getY(k) * 5);
    plaza.translate(cx, GRID.CURB + 0.025, cz);
    this._addBucket('__gravel', plaza);

    // fountain
    const y0 = GRID.CURB + 0.025;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.6, 0.8, 32), this.mat.stoneLight);
    basin.position.set(cx, y0 + 0.4, cz);
    basin.castShadow = true; basin.receiveShadow = true;
    this.scene.add(basin);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.1, 32), this.mat.fountainWater);
    water.position.set(cx, y0 + 0.76, cz);
    this.scene.add(water);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.8, 16), this.mat.stoneLight);
    pedestal.position.set(cx, y0 + 1.5, cz);
    pedestal.castShadow = true;
    this.scene.add(pedestal);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.5, 0.4, 24), this.mat.stoneLight);
    bowl.position.set(cx, y0 + 2.45, cz);
    bowl.castShadow = true;
    this.scene.add(bowl);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8, 12), this.mat.stoneLight);
    spire.position.set(cx, y0 + 3.4, cz);
    spire.castShadow = true;
    this.scene.add(spire);
    const jetMat = new THREE.MeshBasicMaterial({ color: 0xc9efff, transparent: true, opacity: 0.55, toneMapped: false });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 2.4, 10, 1, true), jetMat);
    jet.position.set(cx, y0 + 3.6, cz);
    this.scene.add(jet);
    this.fountainWater = water;
    this.circles.push({ x: cx, z: cz, r: 4.8, h: 3.2 });

    // benches around plaza
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const bx = cx + Math.cos(a) * 9.8, bz = cz + Math.sin(a) * 9.8;
      const rot = -a + Math.PI / 2; // face centre
      this._addBench(bx, bz, GRID.CURB + 0.02, rot);
    }
    // hedges at corners
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const hx = cx + sx * 13.2, hz = cz + sz * 20.8;
        const hedge = new THREE.BoxGeometry(8.5, 1.15, 1.4).translate(hx, GRID.CURB + 0.6, hz);
        this.hedgeBucket.push(hedge);
        this.hedgeBucket.push(new THREE.BoxGeometry(1.4, 1.15, 8.5).translate(cx + sx * 20.8, GRID.CURB + 0.6, cz + sz * 13.2));
      }
    }
    // trees in park
    const r = makeRng(4400 + i * 57 + j * 91);
    for (let k = 0; k < 16; k++) {
      const qx = 7 + r() * 13.5, qz = 7 + r() * 13.5;
      if (Math.abs(qx - qz) < 3) continue;
      const sx = r() > 0.5 ? 1 : -1, sz = r() > 0.5 ? 1 : -1;
      this.treeSpots.push({ x: cx + sx * qx, z: cz + sz * qz, y: GRID.CURB + 0.02, s: 0.9 + r() * 0.45, hue: r() });
    }
    // extra park lamps (inside)
    for (const [ox, oz] of [[-8.5, 0], [8.5, 0], [0, -8.5], [0, 8.5]]) {
      this._addLamp(cx + ox, cz + oz, 0, 0, GRID.CURB + 0.02, false);
    }
  }

  _addBench(x, z, y, rot) {
    const seat = new THREE.BoxGeometry(2.4, 0.12, 0.62).translate(0, 0.52, 0);
    const back = new THREE.BoxGeometry(2.4, 0.55, 0.1).translate(0, 0.92, -0.3);
    seat.rotateY(rot); back.rotateY(rot);
    seat.translate(x, y, z); back.translate(x, y, z);
    this.benchWoodBucket.push(seat, back);
    for (const sx of [-0.95, 0.95]) {
      const leg = new THREE.BoxGeometry(0.12, 0.52, 0.56).translate(sx, 0.26, 0);
      leg.rotateY(rot); leg.translate(x, y, z);
      this.benchMetalBucket.push(leg);
    }
  }

  _buildLot(i, j, cx, cz) {
    const rng = makeRng(777 + i * 13 + j * 17);
    const y0 = GRID.CURB;
    // warehouse at north side
    const whZ = cz - 19.5;
    const w = 42, d = 15.5, h = 10.5;
    this._addBuilding({ i, j, cx, cz: whZ, w, d, h, style: 'warehouse', podium: false, rng });
    // big dark garage door + neon sign on the south facade
    const door = new THREE.Mesh(new THREE.BoxGeometry(11, 5.6, 0.25), this.mat.door);
    door.position.set(cx, y0 + 2.85, whZ + d / 2 + 0.16);
    this.scene.add(door);
    for (let k = 0; k < 6; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.1, 0.06), this.mat.roofProp);
      slat.position.set(cx, y0 + 0.7 + k * 0.9, whZ + d / 2 + 0.31);
      this.scene.add(slat);
    }
    const signMat = this.getSignMaterial('GARAGE NOVA', '#ffc857', '#17120a', 'RÉPARATION · LIVRAISON');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), signMat);
    sign.position.set(cx, y0 + 8.0, whZ + d / 2 + 0.35);
    this.scene.add(sign);
    // parking bay lines
    for (let k = -3; k <= 3; k++) {
      this._addFlat(this.whiteBucket, 0.12, 5.0, cx + k * 4.9, GRID.CURB + 0.032, cz + 13.6);
      this._addFlat(this.whiteBucket, 5.0, 0.12, cx + k * 4.9, GRID.CURB + 0.032, cz + 0.2);
    }
    this._addFlat(this.whiteBucket, 33.5, 0.14, cx, GRID.CURB + 0.033, cz + 15.8);
    this.lot = { i, j, cx, cz, hw: 24, hd: 24 };
  }

  _buildMergedCity() {
    // Découpage en morceaux (130 m) : le moteur ne dessine que les morceaux visibles
    // (champ de vision de la caméra et zone des ombres), au lieu de toute la ville à chaque image.
    this.chunkMeshes = [];
    const CHUNK = 130;
    const addMesh = (geos, mat, cast = true, receive = true, key = '') => {
      if (!geos || geos.length === 0) return null;
      const groups = new Map();
      for (const g of geos) {
        if (!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox;
        const sx = bb.max.x - bb.min.x, sz = bb.max.z - bb.min.z;
        const k = (sx > CHUNK || sz > CHUNK || !isFinite(sx))
          ? 'big'
          : Math.floor((bb.min.x + bb.max.x) * 0.5 / CHUNK) + ',' + Math.floor((bb.min.z + bb.max.z) * 0.5 / CHUNK);
        let arr = groups.get(k);
        if (!arr) { arr = []; groups.set(k, arr); }
        arr.push(g);
      }
      for (const [k, arr] of groups) {
        const merged = arr.length === 1 ? arr[0] : mergeGeometries(arr, false);
        if (!merged) { console.warn('merge failed'); continue; }
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        mesh.matrixAutoUpdate = false;
        this.scene.add(mesh);
        this.chunkMeshes.push({ mesh, key, big: k === 'big' });
      }
      return null;
    };
    for (const [style, geos] of this.buckets) {
      if (style === '__grass') { addMesh(geos, this.mat.grass, false, true, 'ground'); continue; }
      if (style === '__gravel') { addMesh(geos, this.mat.gravel, false, true, 'ground'); continue; }
      if (style === '__signatlas') { addMesh(geos, this.signAtlasMat, false, false, 'sign'); continue; }
      if (style.startsWith('shop')) { addMesh(geos, this.shopMats[+style.slice(4)], false, true, 'shop'); continue; }
      addMesh(geos, this.facadeMats[style], true, true, 'facade');
    }
    addMesh(this.roofBucket, this.mat.roof, false, true, 'roof');
    addMesh(this.roofPropBucket, this.mat.roofProp, true, false, 'prop');
    addMesh(this.sidewalkBucket, this.mat.sidewalk, false, true, 'ground');
    addMesh(this.yellowBucket, this.mat.yellow, false, false, 'ground');
    addMesh(this.whiteBucket, this.mat.white, false, false, 'ground');
    addMesh(this.concreteBucket, this.mat.concrete, false, true, 'ground');
    addMesh(this.benchWoodBucket, this.mat.wood, true, true, 'prop');
    addMesh(this.benchMetalBucket, this.mat.darkMetal, true, false, 'prop');
    addMesh(this.hedgeBucket, this.mat.hedge, true, true, 'prop');
    addMesh(this.detailBucket, this.mat.detail, true, true, 'detail');
    addMesh(this.stoneBucket, this.mat.stone, false, true, 'facade');
    addMesh(this.brickBucket, this.mat.brickWall, true, true, 'facade');
    addMesh(this.roofTileBucket, this.mat.roofTile, true, true, 'roof');
    addMesh(this.glassBucket, this.mat.glass, false, false, 'facade');

    this._placeBillboardsAndSigns();
  }

  _placeBillboardsAndSigns() {
    const r = makeRng(5150);
    const kinds = ['nova', 'lumen', 'orbit', 'electric', 'coliseum', 'atelier'];
    const tall = this.buildings.filter((b) => b.h > 30 && b.style !== 'warehouse');
    const used = new Set();
    let count = 0;
    const candidates = tall.slice().sort((a, b) => b.h - a.h);
    for (const b of candidates) {
      if (count >= 10) break;
      const key = `${Math.round(b.cx / 50)},${Math.round(b.cz / 50)}`;
      if (used.has(key) && r() > 0.2) continue;
      if (r() > 0.55) continue;
      used.add(key);
      // choose a face direction toward the nearest road
      const nx = Math.abs(b.cx - Math.round(b.cx / 76) * 76);
      const nz = Math.abs(b.cz - Math.round(b.cz / 76) * 76);
      let dirX = 0, dirZ = 1;
      if (nx > nz) { dirX = b.cx > 0 ? 1 : -1; dirZ = 0; } else { dirZ = b.cz > 0 ? 1 : -1; dirX = 0; }
      const kind = kinds[count % kinds.length];
      const mat = this.billboardMats[kind];
      const bw = 15, bh = 7.5;
      const out = Math.max(b.collW, b.collD) / 2 - 1.5;
      const px = b.cx + dirX * out, pz = b.cz + dirZ * out;
      const py = b.top + 4.9;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
      plane.position.set(px, py, pz);
      plane.rotation.y = Math.atan2(dirX, dirZ);
      this.scene.add(plane);
      const frameMat = this.mat.darkMetal;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.7, bh + 0.7, 0.35), frameMat);
      frame.position.set(px - dirX * 0.26, py, pz - dirZ * 0.26);
      frame.rotation.y = Math.atan2(dirX, dirZ);
      frame.castShadow = true;
      this.scene.add(frame);
      const latX = -dirZ, latZ = dirX;
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 0.35), frameMat);
        post.position.set(px - dirX * 0.65 + latX * s * 4.6, b.top + 1.55, pz - dirZ * 0.65 + latZ * s * 4.6);
        post.castShadow = true;
        this.scene.add(post);
      }
      count++;
    }

    // Landmark wall signs
    const landmark = (i, j, text, color, bg, sub) => {
      const b = this.buildings.filter((x) => x.i === i && x.j === j).sort((a, c) => c.h - a.h)[0];
      if (!b) return;
      const mat = this.getSignMaterial(text, color, bg, sub);
      const sw = Math.min(13, b.collW - 4);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.31), mat);
      plane.position.set(b.cx, GRID.CURB + 7.6, b.cz + b.collD / 2 + 0.4);
      this.scene.add(plane);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.4, sw * 0.31 + 0.4, 0.25), this.mat.darkMetal);
      frame.position.set(b.cx, GRID.CURB + 7.6, b.cz + b.collD / 2 + 0.25);
      this.scene.add(frame);
    };
    landmark(4, 2, 'POLICE', '#67c7ff', '#0a1826', 'POSTE CENTRAL');
    landmark(2, 4, 'HÔPITAL NOVA', '#ff6b6b', '#1f0b0d', 'URGENCES 24H');
    landmark(4, 4, 'BANQUE NATIONALE', '#ffd166', '#16130a', 'PLACE CENTRALE');
    landmark(4, 3, 'HÔTEL MERIDIAN', '#f4efe2', '#181a22', '★★★');
  }

  _addLamp(x, z, sx, sz, y, corner = true) {
    const rot = corner ? Math.atan2(-sz, sx) : 0;
    this.lamps.push({ x, z, y, sx, sz, rot, corner });
  }

  _buildStreetFurniture() {
    const { CENTERS, BLOCK_HALF, PARK_BLOCKS, LOT_BLOCK } = GRID;
    const r = makeRng(1234);
    const treeSpots = this.treeSpots;

    // corner street lamps & sidewalk trees
    for (let i = 0; i < CENTERS.length; i++) {
      for (let j = 0; j < CENTERS.length; j++) {
        const cx = CENTERS[i], cz = CENTERS[j];
        const key = `${i},${j}`;
        if (key === GRID.BASE_BLOCK) continue; // la base militaire a son propre éclairage
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            if (key === GRID.LOT_BLOCK && sz === -1) continue; // keep garage entrance clear
            this._addLamp(cx + sx * 26.8, cz + sz * 26.8, sx, sz, GRID.CURB, true);
          }
        }
        if (PARK_BLOCKS.includes(key) || key === LOT_BLOCK) {
          // trees around edges
          for (const [ox, oz] of [[-25.6, -13], [-25.6, 13], [25.6, -13], [25.6, 13], [-13, -25.6], [13, -25.6], [-13, 25.6], [13, 25.6]]) {
            if (key === LOT_BLOCK && oz < 0) continue;
            treeSpots.push({ x: cx + ox, z: cz + oz, y: GRID.CURB + 0.02, s: 0.85 + r() * 0.35, hue: r() });
          }
        } else {
          for (const side of [0, 1, 2, 3]) {
            if (r() < 0.22) continue;
            let tx, tz;
            if (side === 0) { tx = cx - 26.1; tz = cz + (r() - 0.5) * 16; }
            else if (side === 1) { tx = cx + 26.1; tz = cz + (r() - 0.5) * 16; }
            else if (side === 2) { tx = cx + (r() - 0.5) * 16; tz = cz - 26.1; }
            else { tx = cx + (r() - 0.5) * 16; tz = cz + 26.1; }
            treeSpots.push({ x: tx, z: tz, y: GRID.CURB, s: 0.8 + r() * 0.4, hue: r() });
          }
        }
      }
    }
    // promenade lamps and trees
    for (let k = 0; k < 8; k++) {
      const along = -266 + k * 76;
      for (const side of [-1, 1]) {
        this.lamps.push({ x: along + 20, z: side * 321.5, y: 0.1, sx: 0, sz: side, rot: side > 0 ? -Math.PI / 2 : Math.PI / 2, corner: true, promenade: true });
        this.palmSpots.push({ x: along - 18, z: side * 322.5, y: 0.1, s: 0.95 + r() * 0.35, hue: r() });
        this.lamps.push({ x: side * 321.5, z: along + 20, y: 0.1, sx: side, sz: 0, rot: side > 0 ? 0 : Math.PI, corner: true, promenade: true });
        this.palmSpots.push({ x: side * 322.5, z: along - 18, y: 0.1, s: 0.95 + r() * 0.35, hue: r() });
      }
    }

    // Arbres instanciés : plusieurs espèces (chêne, érable, bouleau, pin, cyprès), chacune avec son feuillage animé par le vent
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const bySpecies = new Map();
    for (const t of treeSpots) {
      const sp = treeSpeciesFor(t);
      if (!bySpecies.has(sp)) bySpecies.set(sp, []);
      bySpecies.get(sp).push(t);
    }
    this.treeSpeciesCounts = {};
    for (const [sp, list] of bySpecies) {
      const geos = makeTreeGeos(sp);
      const tint = TREE_TINTS[sp];
      const n = list.length;
      const trunks = new THREE.InstancedMesh(geos.trunk, this.mat.trunk, n);
      const leavesA = geos.leafA ? new THREE.InstancedMesh(geos.leafA, this.mat.leaf, n) : null;
      const leavesB = geos.leafB ? new THREE.InstancedMesh(geos.leafB, this.mat.leafDark, n) : null;
      trunks.castShadow = true;
      if (leavesA) { leavesA.castShadow = true; leavesA.receiveShadow = false; }
      if (leavesB) { leavesB.castShadow = true; leavesB.receiveShadow = false; }
      list.forEach((t, idx) => {
        const sc = t.s * (sp === 'pine' ? 0.85 : sp === 'cypress' ? 0.9 : 1.0);
        q.setFromAxisAngle(up, t.hue * Math.PI * 2);
        m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(sc, sc * (0.92 + t.hue * 0.16), sc));
        trunks.setMatrixAt(idx, m);
        // tronc : teinte par espèce (blanc pour le bouleau)
        col.set(tint.trunk).lerp(this._tmpColor.set(0x6b5138), (t.hue - 0.5) * 0.25);
        trunks.setColorAt(idx, col);
        if (leavesA) {
          leavesA.setMatrixAt(idx, m);
          col.setHSL(tint.hue + (t.hue - 0.5) * 0.04, tint.sat + (t.hue - 0.5) * 0.12, tint.lum + (t.hue - 0.5) * 0.09);
          leavesA.setColorAt(idx, col);
        }
        if (leavesB) {
          const m2 = new THREE.Matrix4().compose(
            new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(up, t.hue * 5.1),
            new THREE.Vector3(sc * 1.06, sc * 1.02, sc * 1.06),
          );
          leavesB.setMatrixAt(idx, m2);
          col.setHSL(tint.hue - 0.02 + (t.hue - 0.5) * 0.03, tint.sat * 0.95, tint.lum * 0.72);
          leavesB.setColorAt(idx, col);
        }
      });
      trunks.instanceMatrix.needsUpdate = true;
      if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
      if (leavesA) { leavesA.instanceMatrix.needsUpdate = true; if (leavesA.instanceColor) leavesA.instanceColor.needsUpdate = true; }
      if (leavesB) { leavesB.instanceMatrix.needsUpdate = true; if (leavesB.instanceColor) leavesB.instanceColor.needsUpdate = true; }
      this.scene.add(trunks);
      if (leavesA) this.scene.add(leavesA);
      if (leavesB) this.scene.add(leavesB);
      this.treeSpeciesCounts[sp] = n;
    }

    // Palmiers instanciés le long de la promenade (façon avenue côtière de GTA)
    if (this.palmSpots.length > 0) {
      const trunkParts = [];
      let crownX = 0, crownY = 0;
      for (let k = 0; k < 6; k++) {
        const hSeg = 1.45 - k * 0.06;
        const lean = k * k * 0.045;
        const seg = new THREE.CylinderGeometry(0.2 - k * 0.018, 0.24 - k * 0.016, hSeg, 7);
        seg.translate(lean, crownY + hSeg / 2, 0);
        trunkParts.push(seg);
        crownX = lean; crownY += hSeg - 0.02;
      }
      const palmTrunkGeo = mergeGeometries(trunkParts, false);
      const fronds = [];
      for (let k = 0; k < 11; k++) {
        const long = k % 2 === 0;
        const len = long ? 3.5 : 2.9;
        const droop = long ? 0.5 : 0.95;
        const f = new THREE.ConeGeometry(0.36, len, 4, 1, false);
        f.rotateX(Math.PI / 2 + droop);
        f.translate(0, 0, len * 0.48);
        f.rotateY((k / 11) * Math.PI * 2 + 0.2);
        f.translate(crownX, crownY, 0);
        fronds.push(f);
      }
      const core = new THREE.SphereGeometry(0.36, 8, 6);
      core.translate(crownX, crownY, 0);
      fronds.push(core);
      const palmLeafGeo = mergeGeometries(fronds, false);
      const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, flatShading: true });
      applyWind(palmLeafMat, this.windUniforms, 1.5, 5.2);
      const pn = this.palmSpots.length;
      const pTrunks = new THREE.InstancedMesh(palmTrunkGeo, this.mat.trunk, pn);
      const pLeaves = new THREE.InstancedMesh(palmLeafGeo, palmLeafMat, pn);
      pTrunks.castShadow = true; pLeaves.castShadow = true;
      this.palmSpots.forEach((t, idx) => {
        q.setFromAxisAngle(up, t.hue * Math.PI * 2);
        m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
        pTrunks.setMatrixAt(idx, m);
        pLeaves.setMatrixAt(idx, m);
        col.setHSL(0.27 + t.hue * 0.06, 0.42 + t.hue * 0.1, 0.3 + t.hue * 0.08);
        pLeaves.setColorAt(idx, col);
      });
      pTrunks.instanceMatrix.needsUpdate = true;
      pLeaves.instanceMatrix.needsUpdate = true;
      this.scene.add(pTrunks, pLeaves);
    }

    // Instanced street lamps
    const poleParts = [
      new THREE.CylinderGeometry(0.085, 0.14, 7.3, 8).translate(0, 3.65, 0),
      new THREE.BoxGeometry(2.0, 0.09, 0.09).translate(1.0, 7.22, 0),
      new THREE.BoxGeometry(0.5, 0.11, 0.3).translate(1.85, 7.17, 0),
    ];
    const poleGeo = mergeGeometries(poleParts, false);
    const lampMesh = new THREE.InstancedMesh(poleGeo, this.mat.darkMetal, this.lamps.length);
    const bulbGeo = new THREE.SphereGeometry(0.21, 8, 6);
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, this.mat.bulb, this.lamps.length);
    lampMesh.castShadow = true;
    const dummy = new THREE.Object3D();
    this.lampBulbPositions = [];
    this.lamps.forEach((L, idx) => {
      dummy.position.set(L.x, L.y, L.z);
      dummy.rotation.set(0, L.corner ? L.rot : 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampMesh.setMatrixAt(idx, dummy.matrix);
      const ax = L.corner ? Math.cos(L.rot) * 1.85 : 1.85;
      const az = L.corner ? -Math.sin(L.rot) * 1.85 : 0;
      dummy.position.set(L.x + ax, L.y + 7.05, L.z + az);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(idx, dummy.matrix);
      this.lampBulbPositions.push(new THREE.Vector3(L.x + ax, L.y + 6.9, L.z + az));
    });
    lampMesh.instanceMatrix.needsUpdate = true;
    bulbMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(lampMesh, bulbMesh);
    this.lampMesh = lampMesh;

    // a few fire hydrants and bins for street detail
    this._addStreetProps();
    this._buildVegetationDetails();
  }

  /* Buissons, herbes hautes et fleurs : la végétation des parcs et des pieds d'immeubles. */
  _buildVegetationDetails() {
    const r = makeRng(8080);
    const { CENTERS, BLOCK_HALF } = GRID;
    const col = new THREE.Color();
    const d = new THREE.Object3D();

    // --- buissons : amas de 3 boules de feuillage, matériau animé par le vent ---
    const bushGeos = [];
    for (const [bx, by, bz, br, sy] of [[0, 0.38, 0, 0.62, 0.85], [0.46, 0.32, 0.22, 0.46, 0.8], [-0.42, 0.3, -0.18, 0.44, 0.82], [0.05, 0.5, -0.35, 0.4, 0.9]]) {
      const g = new THREE.IcosahedronGeometry(br, 1);
      g.scale(1, sy, 1); g.translate(bx, by, bz); bushGeos.push(g);
    }
    const bushGeo = mergeGeometries(bushGeos, false);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
    applyWind(bushMat, this.windUniforms, 2.6, 0.0);
    const bushSpots = [];
    for (const key of GRID.PARK_BLOCKS) {
      const [bi, bj] = key.split(',').map(Number);
      const cx = CENTERS[bi], cz = CENTERS[bj];
      for (let k = 0; k < 34; k++) {
        const sx = r() > 0.5 ? 1 : -1, sz = r() > 0.5 ? 1 : -1;
        const ox = 9 + r() * 17, oz = 9 + r() * 17;
        if (Math.abs(ox - oz) < 3.6) continue;
        bushSpots.push({ x: cx + sx * ox, z: cz + sz * oz, y: GRID.CURB + 0.02, s: 0.8 + r() * 0.65, hue: r() });
      }
    }
    // buissons dans les jardinières des trottoirs
    for (const p of this.planterSpots || []) bushSpots.push({ x: p.x, z: p.z, y: GRID.CURB + 0.5, s: 0.52 + r() * 0.16, hue: r() });
    // buissons le long des façades et sur la promenade
    for (let k = 0; k < 46; k++) {
      const bi = Math.floor(r() * CENTERS.length), bj = Math.floor(r() * CENTERS.length);
      const cx = CENTERS[bi], cz = CENTERS[bj];
      if (GRID.PARK_BLOCKS.includes(`${bi},${bj}`) || `${bi},${bj}` === GRID.LOT_BLOCK || `${bi},${bj}` === GRID.BASE_BLOCK) continue;
      const side = Math.floor(r() * 4);
      const along = (r() - 0.5) * 44;
      const out = 26.4 + r() * 0.8;
      const x = side === 0 ? cx - out : side === 1 ? cx + out : cx + along;
      const z = side === 2 ? cz - out : side === 3 ? cz + out : cz + along;
      bushSpots.push({ x, z, y: GRID.CURB + 0.02, s: 0.55 + r() * 0.35, hue: r() });
    }
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
    bushes.castShadow = true; bushes.receiveShadow = true;
    bushSpots.forEach((b, i) => {
      d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.hue * Math.PI * 2, 0); d.scale.setScalar(b.s); d.updateMatrix();
      bushes.setMatrixAt(i, d.matrix);
      col.setHSL(0.26 + b.hue * 0.09, 0.4 + b.hue * 0.15, 0.24 + b.hue * 0.12);
      bushes.setColorAt(i, col);
    });
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    this.scene.add(bushes);

    // --- herbes hautes / touffes de feuilles : plans croisés avec texture alpha ---
    const bladeGeos = [];
    for (const a of [0, Math.PI / 2]) {
      const p = new THREE.PlaneGeometry(1.15, 0.72);
      p.translate(0, 0.35, 0); p.rotateY(a); bladeGeos.push(p);
    }
    const bladeGeo = mergeGeometries(bladeGeos, false);
    const bladeMat = new THREE.MeshStandardMaterial({ map: this.textures.leaf, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, metalness: 0, color: 0xffffff });
    applyWind(bladeMat, this.windUniforms, 9.0, 0.0);
    const bladeSpots = [];
    for (const key of GRID.PARK_BLOCKS) {
      const [bi, bj] = key.split(',').map(Number);
      const cx = CENTERS[bi], cz = CENTERS[bj];
      for (let k = 0; k < 300; k++) {
        const ox = (r() - 0.5) * 50, oz = (r() - 0.5) * 50;
        if (Math.abs(ox) < 3.0 || Math.abs(oz) < 3.0) continue;
        if (Math.hypot(ox, oz) < 9.2) continue;
        bladeSpots.push({ x: cx + ox, z: cz + oz, y: GRID.CURB + 0.02, s: 0.75 + r() * 0.75, hue: r() });
      }
    }
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeSpots.length);
    blades.receiveShadow = true;
    bladeSpots.forEach((b, i) => {
      d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.hue * Math.PI * 2, 0); d.scale.set(b.s, b.s * (0.9 + b.hue * 0.4), b.s); d.updateMatrix();
      blades.setMatrixAt(i, d.matrix);
      col.setHSL(0.25 + b.hue * 0.07, 0.46 + b.hue * 0.14, 0.36 + b.hue * 0.12);
      blades.setColorAt(i, col);
    });
    blades.instanceMatrix.needsUpdate = true;
    if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
    this.scene.add(blades);

    // --- fleurs : tiges et corolles colorées dans les parcs ---
    const stemGeo = new THREE.ConeGeometry(0.035, 0.42, 5); stemGeo.translate(0, 0.21, 0);
    const headGeo = new THREE.IcosahedronGeometry(0.085, 0); headGeo.translate(0, 0.44, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const flowerSpots = [];
    const petalCols = [0xffd84a, 0xff6b7a, 0xfff3e0, 0xb987ff, 0xff9b45, 0x7ac7ff];
    for (const key of GRID.PARK_BLOCKS) {
      const [bi, bj] = key.split(',').map(Number);
      const cx = CENTERS[bi], cz = CENTERS[bj];
      for (let bed = 0; bed < 12; bed++) {
        const bx = cx + (r() > 0.5 ? 1 : -1) * (8 + r() * 17), bz = cz + (r() > 0.5 ? 1 : -1) * (8 + r() * 17);
        if (Math.abs(bx - cx) < 4 || Math.abs(bz - cz) < 4) continue;
        const pc = petalCols[Math.floor(r() * petalCols.length)];
        for (let k = 0; k < 7; k++) {
          flowerSpots.push({ x: bx + (r() - 0.5) * 2.2, z: bz + (r() - 0.5) * 2.2, y: GRID.CURB + 0.02, s: 0.8 + r() * 0.7, c: pc, h: r() * 6 });
        }
      }
    }
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, flowerSpots.length);
    const heads = new THREE.InstancedMesh(headGeo, headMat, flowerSpots.length);
    flowerSpots.forEach((f, i) => {
      d.position.set(f.x, f.y, f.z); d.rotation.set(0, f.h, 0); d.scale.setScalar(f.s); d.updateMatrix();
      stems.setMatrixAt(i, d.matrix);
      d.position.y = f.y + 0.28 * f.s; d.updateMatrix();
      heads.setMatrixAt(i, d.matrix);
      col.set(f.c); heads.setColorAt(i, col);
    });
    stems.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    this.scene.add(stems, heads);
  }

  _addStreetProps() {
    const r = makeRng(5511);
    const { CENTERS } = GRID;
    const d = new THREE.Object3D();
    const placeInstances = (geo, mat, list, cast = true) => {
      if (!list.length) return null;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.castShadow = cast;
      list.forEach((s, i) => {
        d.position.set(s.x, s.y ?? GRID.CURB, s.z);
        d.rotation.set(0, s.rot ?? 0, 0);
        const sc = s.sc ?? 1; d.scale.set(sc, sc, sc);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      return mesh;
    };

    // --- bornes d'incendie ---
    const hydrantGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.2, 0.72, 8).translate(0, 0.36, 0),
      new THREE.SphereGeometry(0.17, 8, 6).translate(0, 0.76, 0),
      new THREE.CylinderGeometry(0.08, 0.08, 0.56, 6).rotateZ(Math.PI / 2).translate(0, 0.5, 0),
    ], false);
    const hydMat = new THREE.MeshStandardMaterial({ color: 0xb6332c, roughness: 0.55, metalness: 0.4 });
    const spots = [];
    for (const cx of CENTERS) {
      for (const cz of CENTERS) {
        if (Math.abs(cx - 266) < 31 && Math.abs(cz - 266) < 31) continue; // pas de borne dans la base militaire
        if (r() > 0.45) spots.push({ x: cx + 26.6 * (r() > 0.5 ? 1 : -1), z: cz + 25.0 * (r() > 0.5 ? 1 : -1) + (r() - 0.5) * 6, rot: r() * Math.PI });
      }
    }
    placeInstances(hydrantGeo, hydMat, spots);

    // --- poubelles publiques ---
    const binGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.29, 0.25, 0.8, 10).translate(0, 0.4, 0),
      new THREE.CylinderGeometry(0.33, 0.33, 0.08, 10).translate(0, 0.84, 0),
      new THREE.CylinderGeometry(0.18, 0.18, 0.06, 10).translate(0, 0.9, 0),
    ], false);
    const binMat = new THREE.MeshStandardMaterial({ map: this.textures.metal, color: 0x3f5a4a, roughness: 0.6, metalness: 0.45 });
    const binSpots = [];
    for (const cx of CENTERS) for (const cz of CENTERS) {
      if (Math.abs(cx - 266) < 31 && Math.abs(cz - 266) < 31) continue; // pas de poubelle dans la base militaire
      if (r() < 0.6) binSpots.push({ x: cx + 26.7 * (r() > 0.5 ? 1 : -1), z: cz + 24.2 * (r() > 0.5 ? 1 : -1) + (r() - 0.5) * 4, rot: r() * 6 });
      if (r() < 0.35) binSpots.push({ x: cx + 24.4 * (r() > 0.5 ? 1 : -1) + (r() - 0.5) * 4, z: cz + 26.7 * (r() > 0.5 ? 1 : -1), rot: r() * 6 });
    }
    placeInstances(binGeo, binMat, binSpots);

    // --- boîtes aux lettres bleues ---
    const mailGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.07, 0.09, 0.95, 8).translate(0, 0.47, 0),
      new THREE.BoxGeometry(0.52, 0.62, 0.44).translate(0, 1.24, 0),
      new THREE.BoxGeometry(0.56, 0.1, 0.48).translate(0, 1.58, 0),
    ], false);
    const mailMat = new THREE.MeshStandardMaterial({ color: 0x1f4f8f, roughness: 0.45, metalness: 0.5, envMapIntensity: 0.7 });
    const mailSpots = [];
    for (let k = 0; k < 18; k++) {
      const bi = Math.floor(r() * CENTERS.length), bj = Math.floor(r() * CENTERS.length);
      if (bi === 7 && bj === 7) continue; // pas de boîte aux lettres dans la base militaire
      const cx = CENTERS[bi], cz = CENTERS[bj];
      mailSpots.push({ x: cx + 26.5 * (r() > 0.5 ? 1 : -1), z: cz + (r() - 0.5) * 28, rot: r() > 0.5 ? 0 : Math.PI });
    }
    placeInstances(mailGeo, mailMat, mailSpots);

    // --- cônes de chantier près du garage et de la zone industrielle ---
    const coneGeo = mergeGeometries([
      new THREE.BoxGeometry(0.46, 0.06, 0.46).translate(0, 0.03, 0),
      new THREE.ConeGeometry(0.2, 0.62, 10).translate(0, 0.36, 0),
    ], false);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: 0.55, metalness: 0.05, emissive: 0x2a0d00, emissiveIntensity: 0.4 });
    const coneSpots = [];
    const lot = this.lot;
    if (lot) {
      for (let k = 0; k < 9; k++) coneSpots.push({ x: lot.cx - 16 + k * 4, z: lot.cz + 19.5 + (k % 2) * 1.8, rot: r() * 3 });
      for (let k = 0; k < 5; k++) coneSpots.push({ x: lot.cx + 22.5, z: lot.cz + 4 + k * 3.4, rot: r() * 3 });
    }
    for (let k = 0; k < 16; k++) {
      const bi = 6 + Math.floor(r() * 2), bj = 5 + Math.floor(r() * 2);
      if (bi === 7 && bj === 7) continue; // pas de cônes dans la base militaire
      const cx = CENTERS[bi], cz = CENTERS[bj];
      coneSpots.push({ x: cx - 26.1 + r() * 2, z: cz + (r() - 0.5) * 18, rot: r() * 3 });
    }
    placeInstances(coneGeo, coneMat, coneSpots);

    // --- panneaux de nom de rue aux coins ---
    const streetSignGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.05, 0.06, 3.0, 6).translate(0, 1.5, 0),
      new THREE.BoxGeometry(1.5, 0.3, 0.05).translate(0.5, 2.85, 0),
      new THREE.BoxGeometry(0.05, 0.28, 1.2).translate(0, 2.55, 0.42),
    ], false);
    const streetSignMat = new THREE.MeshStandardMaterial({ color: 0x1e6b4a, roughness: 0.5, metalness: 0.3, emissive: 0x06180f, emissiveIntensity: 0.5 });
    const signSpots = [];
    for (let i = 0; i < CENTERS.length; i++) for (let j = 0; j < CENTERS.length; j++) {
      if (i === 7 && j === 7) continue; // pas de panneau de rue dans la base militaire
      if (r() < 0.55) continue;
      const sx = r() > 0.5 ? 1 : -1, sz = r() > 0.5 ? 1 : -1;
      signSpots.push({ x: CENTERS[i] + sx * 27.2, z: CENTERS[j] + sz * 27.2, rot: Math.atan2(sx, sz) });
    }
    placeInstances(streetSignGeo, streetSignMat, signSpots);

    // --- abribus : armature, toit, vitres et banc ---
    const busStops = [
      [2, 3, 1, 1], [4, 2, -1, 1], [3, 5, 1, -1], [5, 4, -1, -1], [3, 2, -1, 1], [4, 5, 1, -1], [1, 3, 1, -1], [6, 4, -1, 1],
    ];
    this.glassBucket = this.glassBucket || [];
    for (const [bi, bj, sx, sz] of busStops) {
      const cx = CENTERS[bi], cz = CENTERS[bj];
      const px = cx + sx * 26.4, pz = cz + sz * 15.5;
      const rot = Math.atan2(-sz, sx); // l'ouverture regarde la rue
      const cos = Math.cos(rot), sin = Math.sin(rot);
      const tx = (lx, lz) => px + lx * cos + lz * sin;
      const tz = (lx, lz) => pz - lx * sin + lz * cos;
      const y = GRID.CURB + 0.02;
      // poteaux
      for (const [lx, lz] of [[-0.62, -1.9], [-0.62, 1.9], [0.66, -1.9], [0.66, 1.9]]) cBox(this.detailBucket, 0.1, 2.55, 0.1, tx(lx, lz), y + 1.27, tz(lx, lz), 0x2b3036);
      // toit légèrement incliné
      cBox(this.detailBucket, 1.9, 0.12, 4.5, tx(0.05, 0), y + 2.62, tz(0.05, 0), 0x333a42, rot);
      // panneau publicitaire sur le côté
      const signMatB = this.getSignMaterial('NOVA BUS', '#ffe08a', '#101820', 'LIGNES 1 · 4 · 9');
      const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.8), signMatB);
      ad.position.set(tx(-0.62, 2.05), y + 1.45, tz(-0.62, 2.05));
      ad.rotation.y = rot + Math.PI / 2;
      this.scene.add(ad);
      // vitres (paroi arrière et côté opposé à l'affiche)
      const back = new THREE.BoxGeometry(0.05, 2.0, 3.7); back.rotateY(rot); back.translate(tx(-0.62, 0), y + 1.42, tz(-0.62, 0));
      const sideG = new THREE.BoxGeometry(1.25, 2.0, 0.05); sideG.rotateY(rot); sideG.translate(tx(0.02, -1.9), y + 1.42, tz(0.02, -1.9));
      this.glassBucket.push(back, sideG);
      // banc
      cBox(this.detailBucket, 0.5, 0.08, 3.0, tx(-0.28, 0), y + 0.56, tz(-0.28, 0), 0x8a5f3c, rot);
      for (const lz of [-1.2, 1.2]) cBox(this.detailBucket, 0.45, 0.54, 0.08, tx(-0.28, lz), y + 0.27, tz(-0.28, lz), 0x30363d, rot);
      // abribus = zone à éviter pour les piétons
      this.circles.push({ x: px, z: pz, r: 0.9, h: 2.4 });
    }

    // --- bancs le long de la promenade ---
    for (let x = -266; x <= 266; x += 38) {
      for (const side of [-1, 1]) {
        this._addBench(x + 8, side * 316.2, 0.12, side > 0 ? 0 : Math.PI);
        this._addBench(x + 22, side * 316.2, 0.12, side > 0 ? 0 : Math.PI);
      }
    }

    // --- jardinières en pierre le long des trottoirs (remplies de buissons plus loin) ---
    this.planterSpots = [];
    for (let k = 0; k < 34; k++) {
      const bi = Math.floor(r() * CENTERS.length), bj = Math.floor(r() * CENTERS.length);
      const cx = CENTERS[bi], cz = CENTERS[bj];
      if (GRID.PARK_BLOCKS.includes(`${bi},${bj}`) || `${bi},${bj}` === GRID.LOT_BLOCK || `${bi},${bj}` === GRID.BASE_BLOCK) continue;
      const side = Math.floor(r() * 4);
      const along = (r() - 0.5) * 30;
      const out = 26.3;
      const x = side === 0 ? cx - out : side === 1 ? cx + out : cx + along;
      const z = side === 2 ? cz - out : side === 3 ? cz + out : cz + along;
      const rot = side === 0 || side === 1 ? 0 : Math.PI / 2;
      cBox(this.detailBucket, side === 0 || side === 1 ? 0.75 : 2.2, 0.55, side === 0 || side === 1 ? 2.2 : 0.75, x, GRID.CURB + 0.27, z, 0xb9b3a6, rot);
      this.planterSpots.push({ x, z });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Environment update                                                  */
  /* ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------ */
  /* Météo : pluie, brouillard, nuages, sol mouillé                      */
  /* ------------------------------------------------------------------ */

  _buildWeather() {
    const r = makeRng(24680);
    // flaques d'eau : disques sombres très réfléchissants, visibles seulement quand il pleut
    const puddleGeo = new THREE.CircleGeometry(1, 18);
    puddleGeo.rotateX(-Math.PI / 2);
    this.puddleMat = new THREE.MeshStandardMaterial({ color: 0x0d141b, roughness: 0.04, metalness: 0.85, envMapIntensity: 1.8, transparent: true, opacity: 0, depthWrite: false });
    const n = 130;
    const puddles = new THREE.InstancedMesh(puddleGeo, this.puddleMat, n);
    puddles.receiveShadow = true;
    puddles.visible = false;
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      let x, z, y;
      if (i % 2 === 0) {
        // sur la chaussée
        const axis = r() > 0.5;
        const road = GRID.ROADS[Math.floor(r() * GRID.ROADS.length)];
        const along = (r() - 0.5) * 610;
        const off = (r() - 0.5) * 15;
        x = axis ? along : road + off; z = axis ? road + off : along;
        y = 0.032;
      } else {
        // sur les trottoirs et les places
        const bi = Math.floor(r() * GRID.CENTERS.length), bj = Math.floor(r() * GRID.CENTERS.length);
        x = GRID.CENTERS[bi] + (r() - 0.5) * 54; z = GRID.CENTERS[bj] + (r() - 0.5) * 54;
        y = GRID.CURB + 0.045;
        if (!this.isFree(x, z, 1.4)) { x = GRID.CENTERS[bi] + 26.4 * (r() > 0.5 ? 1 : -1); z = GRID.CENTERS[bj] + (r() - 0.5) * 20; }
      }
      const sx = 0.8 + r() * 2.2, sz = 0.6 + r() * 1.6;
      d.position.set(x, y, z); d.rotation.set(0, r() * Math.PI, 0); d.scale.set(sx, 1, sz); d.updateMatrix();
      puddles.setMatrixAt(i, d.matrix);
    }
    puddles.instanceMatrix.needsUpdate = true;
    this.scene.add(puddles);
    this.puddles = puddles;

    // pluie : points GPU qui tombent autour du joueur (aucun calcul par image côté JS)
    const RN = 2100;
    const pos = new Float32Array(RN * 3);
    const spd = new Float32Array(RN);
    for (let i = 0; i < RN; i++) {
      pos[i * 3] = r() * 80; pos[i * 3 + 1] = r() * 26; pos[i * 3 + 2] = r() * 80;
      spd[i] = r();
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rainGeo.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1));
    rainGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.rainUniforms = { uTime: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uRain: { value: 0 }, uWind: { value: 1 } };
    const rainMat = new THREE.ShaderMaterial({
      uniforms: this.rainUniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        uniform float uTime; uniform vec3 uFocus; uniform float uRain; uniform float uWind;
        attribute float aSpeed;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float hw = 40.0;
          p.x = mod(p.x - uFocus.x + hw, 80.0) + uFocus.x - hw;
          p.z = mod(p.z - uFocus.z + hw, 80.0) + uFocus.z - hw;
          float fall = 17.0 + aSpeed * 15.0;
          p.y = mod(p.y - uTime * fall, 26.0) + 0.15;
          p.x -= (26.0 - p.y) * 0.055 * uWind;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(300.0 / max(1.0, -mv.z), 1.6, 7.5) * (0.7 + aSpeed * 0.55) * (0.45 + uRain * 0.55);
          vAlpha = min(1.0, uRain) * (0.5 + aSpeed * 0.45);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          c.x *= 2.6;
          float d = length(c);
          if (d > 0.5) discard;
          gl_FragColor = vec4(0.8, 0.88, 1.0, (1.0 - d * 2.0) * vAlpha);
        }`,
    });
    const rain = new THREE.Points(rainGeo, rainMat);
    rain.frustumCulled = false;
    rain.visible = false;
    rain.renderOrder = 20;
    this.scene.add(rain);
    this.rain = rain;

    // matériaux dont l'aspect change quand le sol est mouillé
    this._wetMats = [
      { mat: this.mat.asphalt, rough: 0.86, col: this.mat.asphalt.color.clone() },
      { mat: this.mat.sidewalk, rough: 0.92, col: this.mat.sidewalk.color.clone() },
      { mat: this.mat.roof, rough: 0.92, col: this.mat.roof.color.clone() },
      { mat: this.mat.concrete, rough: 0.9, col: this.mat.concrete.color.clone() },
    ];
    this._c8 = new THREE.Color();
  }

  // mode : 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog'
  setWeather(mode, immediate = false) {
    const targets = {
      clear: { rain: 0, fog: 0, clouds: 0.0, wind: 0.55 },
      cloudy: { rain: 0, fog: 0.18, clouds: 0.62, wind: 0.95 },
      rain: { rain: 1, fog: 0.36, clouds: 0.95, wind: 1.25 },
      storm: { rain: 1.6, fog: 0.48, clouds: 1.0, wind: 1.7 },
      fog: { rain: 0.04, fog: 1, clouds: 0.55, wind: 0.3 },
    }[mode] || null;
    if (!targets) return false;
    this.weather.mode = mode;
    this.weather.tRain = targets.rain; this.weather.tFog = targets.fog;
    this.weather.tClouds = targets.clouds; this.weather.tWind = targets.wind;
    if (immediate) {
      this.weather.rain = targets.rain; this.weather.fog = targets.fog;
      this.weather.clouds = targets.clouds; this.weather.wind = targets.wind;
      this.weather.wet = targets.rain > 0.3 ? 1 : 0;
    }
    return true;
  }

  _updateWeather(dt) {
    const w = this.weather;
    const k = 1 - Math.exp(-dt * 0.35);
    w.rain += (w.tRain - w.rain) * k;
    w.fog += (w.tFog - w.fog) * k;
    w.clouds += (w.tClouds - w.clouds) * k;
    w.wind += (w.tWind - w.wind) * k;
    // le sol se mouille vite sous la pluie et sèche lentement ensuite
    const wetTarget = w.rain > 0.25 ? Math.min(1, w.rain) : 0;
    w.wet += (wetTarget - w.wet) * (1 - Math.exp(-dt * (wetTarget > w.wet ? 0.5 : 0.07)));
    const wet = w.wet;
    for (const m of this._wetMats) {
      m.mat.roughness = m.rough + (0.22 - m.rough) * wet;
      m.mat.color.copy(m.col).multiplyScalar(1 - wet * 0.32);
      m.mat.envMapIntensity = 0.3 + wet * 0.9;
    }
    this.puddleMat.opacity = wet * 0.8;
    this.puddles.visible = wet > 0.02;
    this.rain.visible = w.rain > 0.02;
    this.rainUniforms.uRain.value = Math.min(1.4, w.rain);
    this.rainUniforms.uWind.value = w.wind;
    this.windUniforms.uWind.value = w.wind;
  }

  setTime(hours) {
    this.time = ((hours % 24) + 24) % 24;
    const frames = ENV_FRAMES;
    let a = frames[0], b = frames[frames.length - 1], t = 0;
    for (let i = 0; i < frames.length - 1; i++) {
      if (this.time >= frames[i].h && this.time <= frames[i + 1].h) {
        a = frames[i]; b = frames[i + 1];
        t = (this.time - a.h) / (b.h - a.h);
        break;
      }
    }
    if (this.time < frames[0].h) { a = frames[frames.length - 1]; b = frames[0]; t = 0; }
    const lerp = (x, y) => x + (y - x) * t;
    const col = (key, target) => target.copy(a[key]).lerp(b[key], t);
    const top = this._c1 || (this._c1 = new THREE.Color());
    const horizon = this._c2 || (this._c2 = new THREE.Color());
    const fog = this._c3 || (this._c3 = new THREE.Color());
    const sunCol = this._c4 || (this._c4 = new THREE.Color());
    const cloud = this._c5 || (this._c5 = new THREE.Color());
    const hemiSky = this._c6 || (this._c6 = new THREE.Color());
    const hemiGround = this._c7 || (this._c7 = new THREE.Color());
    col('top', top); col('horizon', horizon); col('fog', fog); col('sun', sunCol); col('cloud', cloud);
    col('hemiSky', hemiSky); col('hemiGround', hemiGround);
    const sunI = lerp(a.sunI, b.sunI), moonI = lerp(a.moonI, b.moonI);
    const hemiI = lerp(a.hemiI, b.hemiI), env = lerp(a.env, b.env), cover = lerp(a.cover, b.cover);
    const exposure = lerp(a.exposure, b.exposure);
    const h = this.time;
    // sun path: rises east (+x) at 6h, sets west (-x) at 19h
    const theta = ((h - 6) / 13) * Math.PI;
    if (h >= 6 && h <= 19) {
      this.sunDir.set(Math.cos(theta) * 0.82, Math.sin(theta), 0.36).normalize();
    } else {
      this.sunDir.set(Math.cos(theta) * 0.82, Math.sin(theta), 0.36).normalize();
    }
    const elev = this.sunDir.y;
    const night = smoothstep(0.22, -0.04, elev);
    this.night = night;

    const u = this.skyMat.uniforms;
    u.topColor.value.copy(top);
    u.horizonColor.value.copy(horizon);
    u.bottomColor.value.copy(horizon).multiplyScalar(0.45);
    u.sunColor.value.copy(sunCol);
    u.cloudColor.value.copy(cloud);
    u.sunDir.value.copy(this.sunDir);
    u.moonDir.value.copy(this.moonDir);
    u.uNight.value = night;
    // la météo ajoute des nuages et rapproche le brouillard
    const wf = this.weather.fog, wr = Math.min(1.4, this.weather.rain), wc = this.weather.clouds;
    u.uCloudCover.value = clamped01(cover + wc * 0.55);

    // couleur du brouillard : plus grise sous la pluie et le brouillard
    fog.lerp(this._c8.set(0x7d8894), clamped01(wf * 0.42 + wr * 0.32));
    this.scene.fog.color.copy(fog);
    this.scene.fog.near = Math.max(4, 95 - wf * 82 - wr * 30 - night * 10);
    this.scene.fog.far = Math.max(55, 660 - wf * 480 - wr * 180 - night * 70);
    this.scene.background.copy(fog);

    this.hemi.color.copy(hemiSky);
    this.hemi.groundColor.copy(hemiGround);
    this.hemi.intensity = hemiI * (1 - wc * 0.18 - wr * 0.22);

    // directional light: sun during the day, moon at night
    let lightDir, lightInt;
    if (elev > 0.015) {
      lightDir = this.sunDir;
      lightInt = sunI * smoothstep(0.0, 0.14, elev);
      this.sun.color.copy(sunCol);
    } else {
      lightDir = this.moonDir;
      lightInt = moonI * smoothstep(0.0, 0.16, -elev);
      this.sun.color.set(0x9fb8ff);
    }
    // les nuages et la pluie atténuent le soleil et la lune
    lightInt *= 1 - wc * 0.34 - wr * 0.24;
    this._lightDir = lightDir;
    this.sun.intensity = lightInt;
    this.sun.userData.dir = lightDir.clone();
    this.sun.shadow.camera.updateProjectionMatrix();

    this.scene.environmentIntensity = env * (1 - wc * 0.12);
    this.renderer.toneMappingExposure = exposure;

    for (const m of this.windowMats) {
      m.emissiveIntensity = night * m.userData.nightEmissive;
    }
    for (const m of this.signMats) {
      m.emissiveIntensity = night * m.userData.nightEmissive;
    }
    // lamp bulbs
    const bulb = 0.32 + night * 1.25;
    this.mat.bulb.color.copy(this._tmpColor.setRGB(1.0, 0.86, 0.62)).multiplyScalar(bulb);
    // ocean tint
    this.mat.ocean.color.copy(this._tmpColor.setRGB(0.05 + 0.03 * (1 - night), 0.14 + 0.08 * (1 - night), 0.24 + 0.11 * (1 - night)));
  }

  update(dt, focus, advanceTime = true) {
    if (focus) this.focus.copy(focus);
    this._updateWeather(dt);
    this.setTime(this.time + (advanceTime ? dt / this.secondsPerHour : 0));
    this.skyMat.uniforms.uTime.value += dt;
    this.windUniforms.uTime.value += dt;
    this.rainUniforms.uTime.value += dt;
    this.rainUniforms.uFocus.value.set(this.focus.x, 0, this.focus.z);
    // shadow light follows focus (snap to 2m grid to reduce shimmer)
    if (this._lightDir) {
      const fx = Math.round(this.focus.x / 2) * 2;
      const fz = Math.round(this.focus.z / 2) * 2;
      this.sun.target.position.set(fx, 0, fz);
      this.sun.position.set(fx + this._lightDir.x * 130, Math.max(20, this._lightDir.y * 130), fz + this._lightDir.z * 130);
      this.sun.target.updateMatrixWorld();
    }
    // pooled lamp lights near the player (2 lampes les plus proches, sans tri)
    if (this.lampBoost) {
      this.lampTimer -= dt;
      if (this.lampTimer <= 0 && this.lampBulbPositions) {
        this.lampTimer = 0.35;
        let p1 = null, d1 = Infinity, p2 = null, d2 = Infinity;
        for (const p of this.lampBulbPositions) {
          const dx = p.x - this.focus.x, dz = p.z - this.focus.z, d = dx * dx + dz * dz;
          if (d < d1) { p2 = p1; d2 = d1; p1 = p; d1 = d; }
          else if (d < d2) { p2 = p; d2 = d; }
        }
        for (let i = 0; i < this.lampLights.length; i++) {
          const L = this.lampLights[i];
          const near = i === 0 ? p1 : p2;
          if (near) { L.position.copy(near); L.intensity = this.night * 60; }
          else L.intensity = 0;
        }
      }
    }
    // les lumières d'appoint s'éteignent toutes seules
    if (this.fxLights) {
      const k = Math.exp(-dt * 5.5);
      for (const L of this.fxLights) if (L.intensity > 0.05) L.intensity *= k; else L.intensity = 0;
    }
    if (this.fountainWater) {
      const t = performance.now() * 0.001;
      this.fountainWater.position.y += Math.sin(t * 2.4) * 0.0004;
    }
  }

  setQuality(high) {
    const size = high ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    const cam = this.sun.shadow.camera;
    const ext = high ? 80 : 60;
    cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext;
    cam.far = high ? 320 : 240;
    cam.updateProjectionMatrix();
    this.sun.shadow.normalBias = high ? 0.05 : 0.07;
    this.sun.castShadow = true;
    // En mode fluide : les petits reliefs (corniches, auvents, appuis) ne projettent plus d'ombre.
    if (this.chunkMeshes) for (const c of this.chunkMeshes) if (c.key === 'detail') c.mesh.castShadow = high;
    // En mode fluide : 3 lumières seulement (ciel, soleil, phares).
    this.lampBoost = high;
    this.lampLights.forEach((l) => { l.visible = high; if (!high) l.intensity = 0; });
    this.fxLights.forEach((l) => { l.visible = high; if (!high) l.intensity = 0; });
  }

  /* ------------------------------------------------------------------ */
  /* Queries, collisions                                                 */
  /* ------------------------------------------------------------------ */

  surfaceHeight(x, z) {
    const { CENTERS, BLOCK_HALF } = GRID;
    for (const cx of CENTERS) {
      if (Math.abs(x - cx) > BLOCK_HALF) continue;
      for (const cz of CENTERS) {
        if (Math.abs(z - cz) <= BLOCK_HALF) return GRID.CURB;
      }
    }
    if (Math.abs(x) > 313 || Math.abs(z) > 313) return 0.1;
    return 0;
  }

  isOnRoad(x, z) {
    if (Math.abs(x) > 313 || Math.abs(z) > 313) return false;
    for (const r of GRID.ROADS) {
      if (Math.abs(z - r) <= 9.05) return true;
      if (Math.abs(x - r) <= 9.05) return true;
    }
    return false;
  }

  nearestIntersection(x, z) {
    let bx = 0, bz = 0, bd = Infinity;
    for (const rx of GRID.ROADS) {
      for (const rz of GRID.ROADS) {
        const d = (rx - x) ** 2 + (rz - z) ** 2;
        if (d < bd) { bd = d; bx = rx; bz = rz; }
      }
    }
    return { x: bx, z: bz, ix: GRID.ROADS.indexOf(bx), iz: GRID.ROADS.indexOf(bz) };
  }

  zoneName(x, z) {
    const { CENTERS, PARK_BLOCKS, LOT_BLOCK } = GRID;
    let bi = -1, bj = -1;
    for (let i = 0; i < CENTERS.length; i++) {
      if (Math.abs(x - CENTERS[i]) <= GRID.BLOCK_HALF) bi = i;
      if (Math.abs(z - CENTERS[i]) <= GRID.BLOCK_HALF) bj = i;
    }
    if (bi >= 0 && bj >= 0) {
      const key = `${bi},${bj}`;
      if (PARK_BLOCKS.includes(key)) return 'PARC NOVA';
      if (key === LOT_BLOCK) return 'GARAGE NOVA';
      if (key === GRID.BASE_BLOCK) return 'FORT NOVA';
      if (bi >= 6 && bj >= 5) return 'ZONE INDUSTRIELLE';
      if (bi <= 1 && bj <= 1) return 'QUARTIER NORD-OUEST';
      if (bi >= 6 && bj <= 2) return 'QUARTIER EST';
      if (bi <= 2 && bj >= 5) return 'QUARTIER SUD';
      if (bi >= 2 && bi <= 5 && bj >= 2 && bj <= 5) return 'CENTRE-VILLE';
    }
    if (Math.abs(x) > 288 || Math.abs(z) > 288) return 'FRONT DE MER';
    return 'NOVA CITY';
  }

  isFree(x, z, radius = 1) {
    if (Math.abs(x) > GRID.BOUNDS - radius - 1 || Math.abs(z) > GRID.BOUNDS - radius - 1) return false;
    for (const c of this.colliders) {
      if (x > c.minX - radius && x < c.maxX + radius && z > c.minZ - radius && z < c.maxZ + radius) return false;
    }
    for (const c of this.circles) {
      if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + radius) ** 2) return false;
    }
    return true;
  }

  freeSpot(x, z, radius = 1, preferBlock = true) {
    for (let ring = 0; ring <= 28; ring++) {
      const n = ring === 0 ? 1 : Math.min(28, 6 + ring * 3);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.67;
        const rad = ring * 0.55;
        const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (!this.isFree(px, pz, radius)) continue;
        if (preferBlock && this.surfaceHeight(px, pz) < 0.09) continue;
        return { x: px, z: pz };
      }
    }
    for (let ring = 0; ring <= 20; ring++) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * ring * 0.6, pz = z + Math.sin(a) * ring * 0.6;
        if (this.isFree(px, pz, radius)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  resolveCircle(pos, radius) {
    let hit = false, depthMax = 0, nxAcc = 0, nzAcc = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        let dx = pos.x - nx, dz = pos.z - nz;
        let d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        hit = true;
        let depth;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          depth = radius - d;
          dx /= d; dz /= d;
        } else {
          // centre is inside the box: push out along the nearest face
          const left = pos.x - c.minX, right = c.maxX - pos.x;
          const top = pos.z - c.minZ, bottom = c.maxZ - pos.z;
          const m = Math.min(left, right, top, bottom);
          if (m === left) { dx = -1; dz = 0; depth = left + radius; }
          else if (m === right) { dx = 1; dz = 0; depth = right + radius; }
          else if (m === top) { dx = 0; dz = -1; depth = top + radius; }
          else { dx = 0; dz = 1; depth = bottom + radius; }
        }
        pos.x += dx * depth;
        pos.z += dz * depth;
        if (depth > depthMax) { depthMax = depth; nxAcc = dx; nzAcc = dz; }
      }
      for (const c of this.circles) {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const rr = radius + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.001;
        const depth = rr - d;
        const nx = dx / d, nz = dz / d;
        pos.x += nx * depth;
        pos.z += nz * depth;
        hit = true;
        if (depth > depthMax) { depthMax = depth; nxAcc = nx; nzAcc = nz; }
      }
    }
    const lim = GRID.BOUNDS - radius;
    if (pos.x > lim) { pos.x = lim; hit = true; nxAcc = -1; nzAcc = 0; }
    if (pos.x < -lim) { pos.x = -lim; hit = true; nxAcc = 1; nzAcc = 0; }
    if (pos.z > lim) { pos.z = lim; hit = true; nxAcc = 0; nzAcc = -1; }
    if (pos.z < -lim) { pos.z = -lim; hit = true; nxAcc = 0; nzAcc = 1; }
    return { hit, depth: depthMax, nx: nxAcc, nz: nzAcc };
  }

  hasLineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    for (const c of this.colliders) {
      let tmin = 0, tmax = 1;
      if (Math.abs(dx) < 1e-6) {
        if (ax < c.minX || ax > c.maxX) continue;
      } else {
        let t1 = (c.minX - ax) / dx, t2 = (c.maxX - ax) / dx;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-6) {
        if (az < c.minZ || az > c.maxZ) continue;
      } else {
        let t1 = (c.minZ - az) / dz, t2 = (c.maxZ - az) / dz;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmax >= 0.02 && tmin <= 0.98) return false;
    }
    return true;
  }

  // Random lane pose on the road grid, at least minDist from ref and at most maxDist.
  randomRoadPose(refX, refZ, minDist = 55, maxDist = 125, rng = Math.random) {
    const { ROADS, LANE } = GRID;
    let best = null, bestScore = -Infinity;
    for (let attempt = 0; attempt < 22; attempt++) {
      const horizontal = rng() > 0.5;
      const r = Math.floor(rng() * ROADS.length);
      const e = Math.floor(rng() * (ROADS.length - 1));
      const dir = rng() > 0.5 ? 1 : -1;
      const t = 0.12 + rng() * 0.76;
      const along = ROADS[e + (dir > 0 ? 0 : 1)] + t * 76 * dir;
      let x, z, heading, ci, cj, ni, nj, dx = 0, dz = 0;
      if (horizontal) {
        x = along; z = ROADS[r] + dir * LANE; heading = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        ci = dir > 0 ? e : e + 1; cj = r; ni = dir > 0 ? e + 1 : e; nj = r; dx = dir;
      } else {
        x = ROADS[r] - dir * LANE; z = along; heading = dir > 0 ? 0 : Math.PI;
        ci = r; cj = dir > 0 ? e : e + 1; ni = r; nj = dir > 0 ? e + 1 : e; dz = dir;
      }
      const d = Math.hypot(x - refX, z - refZ);
      if (d < minDist || d > maxDist) { if (d > bestScore && d >= minDist) { bestScore = d; best = { x, z, heading, dx, dz, cx: { ix: ci, iz: cj }, nx: { ix: ni, iz: nj }, horizontal }; } continue; }
      return { x, z, heading, dx, dz, cx: { ix: ci, iz: cj }, nx: { ix: ni, iz: nj }, horizontal };
    }
    if (best) return best;
    // fallback: outer ring
    const x = ROADS[8] - LANE, z = 0;
    return { x, z, heading: 0, dx: 0, dz: -1, cx: { ix: 8, iz: 4 }, nx: { ix: 8, iz: 3 }, horizontal: false };
  }
}
