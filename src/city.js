import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  makeRng, createAsphaltTexture, createSidewalkTexture, createConcreteTexture, createGrassTexture,
  createGravelTexture, createFacadeSet, createStorefrontSet, createBillboardTexture, normalMapFromTexture,
  createSignTexture, createGlowTexture,
} from './textures.js';
import { Nature } from './nature.js';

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
    this.time = 17.6;
    this.secondsPerHour = 26;
    this.night = 0;
    this.focus = new THREE.Vector3();
    this.lampTimer = 0;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.moonDir = new THREE.Vector3(-0.4, 0.78, 0.48).normalize();
    this._tmpColor = new THREE.Color();
    // météo (rempli par WeatherSystem via setWeather)
    this.weather = { cloud: 0, rain: 0, wet: 0, storm: 0, flash: 0 };
    this.weatherWet = 0;
    this.groundMat = null;
    this._buildMaterials();
    this._buildSkyAndLights();
    this._buildGround();
    this._buildBlocks();
    this._buildRoadMarkings();
    this._buildMergedCity();
    // l'île : montagnes, lac, forêt, village, phare, plage, éoliennes
    this.nature = new Nature(this.scene, this);
    this._buildStreetFurniture();
    this._buildLampLights();
    this.setTime(this.time);
    // les décors ne bougent pas : on fige leurs matrices (sauf objets animés)
    this.scene.traverse((o) => {
      if (o.isLight || o === this.fountainWater || o === this.sky) return;
      let p = o, dyn = false;
      while (p) { if (p.userData && p.userData.dynamic) { dyn = true; break; } p = p.parent; }
      if (dyn) { o.matrixAutoUpdate = true; return; }
      if (o.isMesh || o.isGroup) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Materials                                                           */
  /* ------------------------------------------------------------------ */

  _buildMaterials() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const aniso = (t) => { t.anisotropy = Math.min(4, maxAniso); return t; };
    this.textures = {
      asphalt: aniso(createAsphaltTexture()),
      sidewalk: aniso(createSidewalkTexture()),
      concrete: aniso(createConcreteTexture()),
      grass: aniso(createGrassTexture()),
      gravel: aniso(createGravelTexture()),
    };
    const T = this.textures;
    T.asphaltN = aniso(normalMapFromTexture(T.asphalt, 2.6));
    T.sidewalkN = aniso(normalMapFromTexture(T.sidewalk, 2.8));
    T.concreteN = aniso(normalMapFromTexture(T.concrete, 2.2));
    T.grassN = aniso(normalMapFromTexture(T.grass, 3.0));
    T.gravelN = aniso(normalMapFromTexture(T.gravel, 3.0));
    this.mat = {};
    this.mat.asphalt = new THREE.MeshStandardMaterial({ map: T.asphalt, normalMap: T.asphaltN, normalScale: new THREE.Vector2(0.85, 0.85), color: 0xb9bcc2, roughness: 0.84, metalness: 0.08, envMapIntensity: 0.35 });
    this.mat.sidewalk = new THREE.MeshStandardMaterial({ map: T.sidewalk, normalMap: T.sidewalkN, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xd8d5cd, roughness: 0.92, metalness: 0.02 });
    this.mat.concrete = new THREE.MeshStandardMaterial({ map: T.concrete, normalMap: T.concreteN, normalScale: new THREE.Vector2(0.7, 0.7), color: 0xc6c9cb, roughness: 0.9, metalness: 0.02 });
    this.mat.roof = new THREE.MeshStandardMaterial({ map: T.concrete, normalMap: T.concreteN, color: 0x686c70, roughness: 0.92, metalness: 0.05 });
    this.mat.roofProp = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.82, metalness: 0.3 });
    this.mat.grass = new THREE.MeshStandardMaterial({ map: T.grass, normalMap: T.grassN, normalScale: new THREE.Vector2(0.8, 0.8), color: 0xc9d8b8, roughness: 0.96, metalness: 0 });
    this.mat.gravel = new THREE.MeshStandardMaterial({ map: T.gravel, normalMap: T.gravelN, normalScale: new THREE.Vector2(1.0, 1.0), color: 0xe0d2b8, roughness: 0.95, metalness: 0 });
    this.mat.yellow = new THREE.MeshStandardMaterial({ color: 0xe2b23a, roughness: 0.62, metalness: 0.1, emissive: 0x3a2a05, emissiveIntensity: 0.25 });
    this.mat.white = new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.66, metalness: 0.08 });
    this.mat.water = new THREE.MeshStandardMaterial({ color: 0x0e2a3e, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.2 });
    this.mat.fountainWater = new THREE.MeshStandardMaterial({ color: 0x2b8ea8, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.6 });
    this.mat.stoneLight = new THREE.MeshStandardMaterial({ color: 0xb9b3a6, roughness: 0.85, metalness: 0.02 });
    this.mat.wood = new THREE.MeshStandardMaterial({ color: 0x7c5534, roughness: 0.82, metalness: 0.02 });
    this.mat.darkMetal = new THREE.MeshStandardMaterial({ color: 0x22272d, roughness: 0.55, metalness: 0.65 });
    this.mat.hedge = new THREE.MeshStandardMaterial({ color: 0x2d5a2b, roughness: 0.95, metalness: 0 });
    this.mat.trunk = new THREE.MeshStandardMaterial({ color: 0x4e3725, roughness: 0.95, metalness: 0 });
    this.mat.leaf = new THREE.MeshStandardMaterial({ color: 0x3e7a3c, roughness: 0.9, metalness: 0, flatShading: false });
    this.mat.leafDark = new THREE.MeshStandardMaterial({ color: 0x2f6334, roughness: 0.92, metalness: 0 });
    this.mat.door = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.55 });
    this.mat.bulb = new THREE.MeshBasicMaterial({ color: 0xffe0a8, toneMapped: false });
    this.mat.ocean = new THREE.MeshStandardMaterial({ color: 0x12324a, roughness: 0.12, metalness: 0.6, envMapIntensity: 1.4 });

    // facades
    const facadeDefs = [
      ['glassBlue', 1.15, 0.25, 0.45], ['glassTeal', 1.1, 0.25, 0.45], ['modernDark', 1.1, 0.3, 0.4],
      ['modernWhite', 1.05, 0.55, 0.12], ['concreteWarm', 1.0, 0.82, 0.04], ['concreteCool', 1.0, 0.82, 0.04],
      ['brickRed', 0.95, 0.88, 0.02], ['brickBrown', 0.95, 0.88, 0.02], ['warehouse', 0.7, 0.7, 0.25],
    ];
    this.facadeMats = {};
    for (const [name, maxE, rough, metal] of facadeDefs) {
      const set = createFacadeSet(name);
      aniso(set.map); if (set.emissiveMap) aniso(set.emissiveMap);
      const mat = new THREE.MeshStandardMaterial({
        map: set.map, emissiveMap: set.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
        roughness: rough, metalness: metal, envMapIntensity: name.startsWith('glass') ? 0.75 : 0.25,
      });
      mat.userData.nightEmissive = maxE;
      this.facadeMats[name] = mat;
      this.windowMats.push(mat);
    }
    const store = createStorefrontSet();
    aniso(store.map); aniso(store.emissiveMap);
    const storeMat = new THREE.MeshStandardMaterial({
      map: store.map, emissiveMap: store.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 0.62, metalness: 0.08, envMapIntensity: 0.3,
    });
    storeMat.userData.nightEmissive = 1.45;
    this.facadeMats.storefront = storeMat;
    this.windowMats.push(storeMat);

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
    const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), this.skyMat);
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
    this.groundMat = groundMat;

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
    // rebord de la ville : l'île commence juste derrière le front de mer
    this.concreteBucket = this.concreteBucket || [];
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
    const { cx, cz, w, d, h, style, podium = true, rng } = spec;
    const y0 = GRID.CURB;
    const offU = rng() * 4, offV = rng() * 4;
    const set = this.facadeMats[style];
    const tile = 13;
    let collW = w, collD = d;
    if (podium) {
      const pH = 5.2;
      const pw = w + 1.5, pd = d + 1.5;
      collW = pw; collD = pd;
      const pg = makeTiledBox(pw, pH, pd, cx, y0 + pH / 2, cz, 12, 5.2, rng() * 2, 0);
      this._addBucket('storefront', pg);
      const bodyH = Math.max(1.5, h - pH);
      this._addBucket(style, makeTiledBox(w, bodyH, d, cx, y0 + pH + bodyH / 2, cz, tile, tile, offU, offV));
    } else {
      this._addBucket(style, makeTiledBox(w, h, d, cx, y0 + h / 2, cz, tile, tile, offU, offV));
    }
    const top = y0 + h;
    this._addCollider(cx, cz, collW, collD, top + 0.8);
    // roof slab
    this.roofBucket.push(makeTiledBox(collW + 0.5, 0.3, collD + 0.5, cx, top + 0.02, cz, 9, 9));
    // parapet strips front/back
    const parH = 0.7;
    for (const s of [-1, 1]) {
      this.roofPropBucket.push(new THREE.BoxGeometry(collW + 0.25, parH, 0.35).translate(cx, top + parH / 2, cz + s * (collD / 2 + 0.05)));
      this.roofPropBucket.push(new THREE.BoxGeometry(0.35, parH, collD + 0.25).translate(cx + s * (collW / 2 + 0.05), top + parH / 2, cz));
    }
    // rooftop clutter
    const nUnits = 1 + Math.floor(rng() * 3) + (h > 40 ? 1 : 0);
    for (let k = 0; k < nUnits; k++) {
      const uw = 1.8 + rng() * 2.8, ud = 1.8 + rng() * 2.8, uh = 0.9 + rng() * 1.5;
      const ux = cx + (rng() - 0.5) * (w - uw - 5);
      const uz = cz + (rng() - 0.5) * (d - ud - 5);
      this.roofPropBucket.push(new THREE.BoxGeometry(uw, uh, ud).translate(ux, top + 0.17 + uh / 2, uz));
    }
    if (h > 55) {
      const ah = 7 + rng() * 11;
      const mast = new THREE.CylinderGeometry(0.12, 0.2, ah, 6);
      mast.translate(cx + (rng() - 0.5) * (w * 0.4), top + 0.2 + ah / 2, cz + (rng() - 0.5) * (d * 0.4));
      this.roofPropBucket.push(mast);
    }
    if (style.startsWith('brick') && rng() > 0.45) {
      const tank = new THREE.CylinderGeometry(1.7, 1.7, 3.6, 10);
      tank.translate(cx + (rng() - 0.5) * (w - 8), top + 2.0, cz + (rng() - 0.5) * (d - 8));
      this.roofPropBucket.push(tank);
    }
    this.buildings.push({ i: spec.i, j: spec.j, cx, cz, w, d, h, style, top, collW, collD });
  }

  _buildRegularBlock(i, j, cx, cz) {
    const rng = makeRng(9001 + i * 131 + j * 977);
    const dist = Math.hypot(i - 3.5, j - 3.5);
    const industrial = (i >= 6 && j >= 5) || (j >= 6 && i >= 5);
    if (industrial) {
      const styles = ['warehouse'];
      const horizontal = rng() > 0.5;
      for (let k = 0; k < 2; k++) {
        const off = (k === 0 ? -1 : 1) * 12;
        const h = 9 + rng() * 5;
        if (horizontal) {
          this._addBuilding({ i, j, cx, cz: cz + off, w: 44, d: 21, h, style: styles[0], podium: false, rng });
        } else {
          this._addBuilding({ i, j, cx: cx + off, cz, w: 21, d: 44, h, style: styles[0], podium: false, rng });
        }
      }
      return;
    }
    if (dist <= 1.85) {
      // downtown towers
      const glassStyles = ['glassBlue', 'glassTeal', 'modernDark', 'modernWhite', 'concreteCool', 'glassBlue', 'glassTeal'];
      const pick = () => glassStyles[Math.floor(rng() * glassStyles.length)];
      const mode = rng();
      if (mode < 0.3) {
        const w = 40 + rng() * 5, d = 40 + rng() * 5;
        const h = 92 + rng() * 62;
        this._addBuilding({ i, j, cx, cz, w, d, h, style: pick(), podium: true, rng });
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
              this._addBuilding({ i, j, cx: bx, cz: bz, w, d, h, style: pick(), podium: true, rng });
            }
          }
        }
        if (mode <= 0.7) {
          // two-tower block: the other half gets a second tall slab
          const off = 11.6;
          for (let k = 0; k < 2; k++) {
            const bx = alongX ? cx + (k === 0 ? -off : off) : cx;
            const bz = alongX ? cz : cz + (k === 0 ? -off : off);
            const already = this.buildings.some((b) => b.i === i && b.j === j && Math.hypot(b.cx - bx, b.cz - bz) < 4);
            if (!already) {
              const w = alongX ? 20.5 : 44;
              const d = alongX ? 44 : 20.5;
              const h = 70 + rng() * 62;
              this._addBuilding({ i, j, cx: bx, cz: bz, w, d, h, style: pick(), podium: true, rng });
            }
          }
        }
      }
      return;
    }
    if (dist <= 3.25) {
      // midtown mixed-use
      const styles = ['concreteWarm', 'concreteCool', 'brickBrown', 'brickRed', 'modernWhite', 'glassTeal', 'modernDark'];
      const off = 11.6;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          const style = styles[Math.floor(rng() * styles.length)];
          const w = 20.5 + rng() * 1.4, d = 20.5 + rng() * 1.4;
          const h = 19 + rng() * 25 + (style.startsWith('glass') ? 8 : 0);
          const podium = !style.startsWith('brick') || rng() > 0.5;
          this._addBuilding({ i, j, cx: cx + (b === 0 ? -off : off), cz: cz + (a === 0 ? -off : off), w, d, h, style, podium, rng });
        }
      }
      return;
    }
    // outer residential / low commercial
    const styles = ['brickRed', 'brickBrown', 'concreteWarm', 'brickBrown', 'modernWhite'];
    const off = 11.8;
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        const style = styles[Math.floor(rng() * styles.length)];
        const w = 18.5 + rng() * 2.5, d = 18.5 + rng() * 2.5;
        const h = 9.5 + rng() * 8.5;
        this._addBuilding({ i, j, cx: cx + (b === 0 ? -off : off), cz: cz + (a === 0 ? -off : off), w, d, h, style, podium: false, rng });
      }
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
    const addMesh = (geos, mat, cast = true, receive = true) => {
      if (!geos || geos.length === 0) return null;
      const merged = mergeGeometries(geos, false);
      if (!merged) { console.warn('merge failed'); return null; }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      this.scene.add(mesh);
      return mesh;
    };
    for (const [style, geos] of this.buckets) {
      if (style === '__grass') { addMesh(geos, this.mat.grass, false, true); continue; }
      if (style === '__gravel') { addMesh(geos, this.mat.gravel, false, true); continue; }
      addMesh(geos, this.facadeMats[style], true, true);
    }
    addMesh(this.roofBucket, this.mat.roof, false, true);
    addMesh(this.roofPropBucket, this.mat.roofProp, true, false);
    addMesh(this.sidewalkBucket, this.mat.sidewalk, false, true);
    addMesh(this.yellowBucket, this.mat.yellow, false, false);
    addMesh(this.whiteBucket, this.mat.white, false, false);
    addMesh(this.concreteBucket, this.mat.concrete, false, true);
    addMesh(this.benchWoodBucket, this.mat.wood, true, true);
    addMesh(this.benchMetalBucket, this.mat.darkMetal, true, false);
    addMesh(this.hedgeBucket, this.mat.hedge, true, true);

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
        treeSpots.push({ x: along - 18, z: side * 322.5, y: 0.1, s: 0.95 + r() * 0.4, hue: r() });
        this.lamps.push({ x: side * 321.5, z: along + 20, y: 0.1, sx: side, sz: 0, rot: side > 0 ? 0 : Math.PI, corner: true, promenade: true });
        treeSpots.push({ x: side * 322.5, z: along - 18, y: 0.1, s: 0.95 + r() * 0.4, hue: r() });
      }
    }

    // Instanced trees
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.27, 3.4, 7);
    trunkGeo.translate(0, 1.7, 0);
    const leafGeoA = new THREE.IcosahedronGeometry(1.75, 1);
    leafGeoA.scale(1.15, 1.2, 1.15);
    leafGeoA.translate(0, 4.55, 0);
    const leafGeoB = new THREE.IcosahedronGeometry(1.35, 1);
    leafGeoB.scale(1.05, 0.95, 1.05);
    leafGeoB.translate(0.65, 3.7, 0.25);
    const n = treeSpots.length;
    const trunks = new THREE.InstancedMesh(trunkGeo, this.mat.trunk, n);
    const leavesA = new THREE.InstancedMesh(leafGeoA, this.mat.leaf, n);
    const leavesB = new THREE.InstancedMesh(leafGeoB, this.mat.leafDark, n);
    trunks.castShadow = true; leavesA.castShadow = true; leavesB.castShadow = true;
    leavesA.receiveShadow = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    treeSpots.forEach((t, idx) => {
      q.setFromAxisAngle(up, t.hue * Math.PI * 2);
      m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      trunks.setMatrixAt(idx, m);
      leavesA.setMatrixAt(idx, m);
      const m2 = new THREE.Matrix4().compose(
        new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromAxisAngle(up, t.hue * 5.1),
        new THREE.Vector3(t.s * 0.95, t.s, t.s * 0.95),
      );
      leavesB.setMatrixAt(idx, m2);
      col.setHSL(0.27 + t.hue * 0.07, 0.34 + t.hue * 0.12, 0.28 + t.hue * 0.1);
      leavesA.setColorAt(idx, col);
      col.setHSL(0.28 + t.hue * 0.05, 0.32, 0.22 + t.hue * 0.08);
      leavesB.setColorAt(idx, col);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leavesA.instanceMatrix.needsUpdate = true;
    leavesB.instanceMatrix.needsUpdate = true;
    this.scene.add(trunks, leavesA, leavesB);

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
  }

  _addStreetProps() {
    const hydrantGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.2, 0.72, 8).translate(0, 0.36, 0),
      new THREE.SphereGeometry(0.17, 8, 6).translate(0, 0.76, 0),
      new THREE.CylinderGeometry(0.08, 0.08, 0.56, 6).rotateZ(Math.PI / 2).translate(0, 0.5, 0),
    ], false);
    const hydMat = new THREE.MeshStandardMaterial({ color: 0xb6332c, roughness: 0.55, metalness: 0.4 });
    const spots = [];
    const r = makeRng(5511);
    const { CENTERS } = GRID;
    for (const cx of CENTERS) {
      for (const cz of CENTERS) {
        if (r() > 0.45) spots.push({ x: cx + 26.9 * (r() > 0.5 ? 1 : -1), z: cz + 25.0 * (r() > 0.5 ? 1 : -1) + (r() - 0.5) * 6 });
      }
    }
    const hyd = new THREE.InstancedMesh(hydrantGeo, hydMat, spots.length);
    hyd.castShadow = true;
    const d = new THREE.Object3D();
    spots.forEach((s, i) => {
      d.position.set(s.x, GRID.CURB, s.z);
      d.rotation.set(0, r() * Math.PI, 0);
      d.updateMatrix();
      hyd.setMatrixAt(i, d.matrix);
    });
    this.scene.add(hyd);
  }

  /* ------------------------------------------------------------------ */
  /* Environment update                                                  */
  /* ------------------------------------------------------------------ */

  /** Reçoit l'état météo lissé de WeatherSystem (0..1 pour chaque composante). */
  setWeather(w = {}) {
    const c = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
    this.weather = { cloud: c(w.cloud), rain: c(w.rain), wet: c(w.wet), storm: c(w.storm), flash: c(w.flash) };
    this.weatherWet = this.weather.wet;
    // applique tout de suite (utile quand la météo change après l'update de la ville)
    this.setTime(this.time);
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
    const astroNight = smoothstep(0.22, -0.04, elev);

    // ---- météo : nuages, pluie, orage, éclairs, routes mouillées ----
    const W = this.weather || { cloud: 0, rain: 0, wet: 0, storm: 0, flash: 0 };
    const wc = smoothstep(0, 1, W.cloud), wr = W.rain, ww = W.wet, ws = W.storm, wf = W.flash;
    const overcast = Math.max(wc * 0.72, wr * 0.94);
    const coverW = Math.min(1, cover + (1 - cover) * wc * 0.88 + wr * 0.12);
    const grey = this._wGrey || (this._wGrey = new THREE.Color(0.52, 0.57, 0.64));
    const greyDark = this._wGreyDark || (this._wGreyDark = new THREE.Color(0.34, 0.38, 0.45));
    const white = this._wWhite || (this._wWhite = new THREE.Color(1, 1, 1));
    if (overcast > 0.0005) {
      top.lerp(greyDark, overcast * 0.78);
      horizon.lerp(grey, overcast * 0.72);
      fog.lerp(grey, overcast * 0.8);
      sunCol.lerp(grey, overcast * 0.65);
      cloud.lerp(greyDark, overcast * 0.8);
      hemiSky.lerp(grey, overcast * 0.55);
      hemiGround.lerp(greyDark, overcast * 0.4);
    }
    const sunW = sunI * (1 - 0.7 * overcast) * (1 - ws * 0.18);
    const moonW = moonI * (1 - 0.5 * overcast);
    const hemiW = hemiI * (1 - 0.26 * overcast) * (1 - 0.1 * ws);
    const envW = env * (1 - 0.32 * overcast);
    let exposureW = exposure * (1 - 0.08 * overcast);
    if (wf > 0.001) {
      const f = Math.min(1, wf);
      top.lerp(white, f * 0.8); horizon.lerp(white, f * 0.8); cloud.lerp(white, f * 0.85);
      fog.lerp(white, f * 0.55); hemiSky.lerp(white, f * 0.75);
      exposureW += f * 0.22;
    }
    // la pénombre arrive plus tôt sous la pluie : fenêtres, enseignes et lampadaires s'allument
    const night = Math.min(1, Math.max(astroNight, wr * 0.35 + ws * 0.12));
    this.night = night;

    const u = this.skyMat.uniforms;
    u.topColor.value.copy(top);
    u.horizonColor.value.copy(horizon);
    u.bottomColor.value.copy(horizon).multiplyScalar(0.45);
    u.sunColor.value.copy(sunCol);
    u.cloudColor.value.copy(cloud);
    u.sunDir.value.copy(this.sunDir);
    u.moonDir.value.copy(this.moonDir);
    u.uNight.value = astroNight;
    u.uCloudCover.value = coverW;

    this.scene.fog.color.copy(fog);
    this.scene.fog.near = Math.max(22, 95 - overcast * 48 - wr * 12);
    this.scene.fog.far = Math.max(130, 1500 - astroNight * 260 - overcast * 520 - wr * 360 - ws * 140);
    this.scene.background.copy(fog);

    this.hemi.color.copy(hemiSky);
    this.hemi.groundColor.copy(hemiGround);
    this.hemi.intensity = hemiW + wf * 1.4;

    // directional light: sun during the day, moon at night
    let lightDir, lightInt;
    if (elev > 0.015) {
      lightDir = this.sunDir;
      lightInt = sunW * smoothstep(0.0, 0.14, elev);
      this.sun.color.copy(sunCol);
    } else {
      lightDir = this.moonDir;
      lightInt = moonW * smoothstep(0.0, 0.16, -elev);
      this.sun.color.set(0x9fb8ff);
    }
    if (wf > 0.001) {
      lightInt += wf * (elev > 0.015 ? 4.2 : 3.0);
      this.sun.color.lerp(white, Math.min(1, wf * 0.85));
    }
    this._lightDir = lightDir;
    this.sun.intensity = lightInt;
    this.sun.userData.dir = lightDir.clone();
    this.sun.shadow.camera.updateProjectionMatrix();

    this.scene.environmentIntensity = envW;
    this.renderer.toneMappingExposure = exposureW;

    for (const m of this.windowMats) {
      m.emissiveIntensity = night * m.userData.nightEmissive;
    }
    for (const m of this.signMats) {
      m.emissiveIntensity = night * m.userData.nightEmissive;
    }
    // lamp bulbs
    const bulb = 0.32 + night * 1.25;
    this.mat.bulb.color.copy(this._tmpColor.setRGB(1.0, 0.86, 0.62)).multiplyScalar(bulb);
    // ocean tint (plus sombre sous la pluie)
    const seaDark = 1 - overcast * 0.28;
    this.mat.ocean.color.copy(this._tmpColor.setRGB(0.05 + 0.03 * (1 - night), 0.14 + 0.08 * (1 - night), 0.24 + 0.11 * (1 - night))).multiplyScalar(seaDark);
    // routes mouillées : surface lisse et réfléchissante (valeurs de base à wet = 0)
    const wetRough = 0.84 - 0.58 * ww;
    const wetMetal = 0.08 + 0.24 * ww;
    const wetEnv = 0.35 + 0.8 * ww;
    this.mat.asphalt.roughness = wetRough;
    this.mat.asphalt.metalness = wetMetal;
    this.mat.asphalt.envMapIntensity = wetEnv;
    if (this.groundMat) {
      this.groundMat.roughness = wetRough;
      this.groundMat.metalness = wetMetal;
      this.groundMat.envMapIntensity = wetEnv;
    }
  }

  update(dt, focus, advanceTime = true) {
    if (focus) this.focus.copy(focus);
    if (advanceTime) {
      this.setTime(this.time + dt / this.secondsPerHour);
    }
    this.skyMat.uniforms.uTime.value += dt;
    // shadow light follows focus (snap to 2m grid to reduce shimmer)
    if (this._lightDir) {
      const fx = Math.round(this.focus.x / 2) * 2;
      const fz = Math.round(this.focus.z / 2) * 2;
      const fy = Math.round(this.focus.y / 2) * 2;
      this.sun.target.position.set(fx, fy, fz);
      this.sun.position.set(fx + this._lightDir.x * 130, fy + Math.max(20, this._lightDir.y * 130), fz + this._lightDir.z * 130);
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
    if (this.nature) this.nature.update(dt, this.night);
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
    // En mode fluide : 3 lumières seulement (ciel, soleil, phares).
    this.lampBoost = high;
    this.lampLights.forEach((l) => { l.visible = high; if (!high) l.intensity = 0; });
    this.fxLights.forEach((l) => { l.visible = high; if (!high) l.intensity = 0; });
  }

  /* ------------------------------------------------------------------ */
  /* Queries, collisions                                                 */
  /* ------------------------------------------------------------------ */

  surfaceHeight(x, z) {
    if (this.nature && (Math.abs(x) > 330 || Math.abs(z) > 330)) return this.nature.height(x, z);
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
    if (Math.abs(x) > 313 || Math.abs(z) > 313) return this.nature ? this.nature.onRoad(x, z) : false;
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
    if (this.nature && (Math.abs(x) > 330 || Math.abs(z) > 330)) return this.nature.zone(x, z);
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
    const inCity = Math.abs(x) <= 340 && Math.abs(z) <= 340;
    if (inCity) {
      if (Math.abs(x) > GRID.BOUNDS - radius - 1 || Math.abs(z) > GRID.BOUNDS - radius - 1) return false;
    } else {
      if (Math.abs(x) > 1130 - radius || Math.abs(z) > 1130 - radius) return false;
      if (this.nature && this.surfaceHeight(x, z) < 0.5) return false;
    }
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
        if (preferBlock && Math.abs(px) < 330 && Math.abs(pz) < 330 && this.surfaceHeight(px, pz) < 0.09) continue;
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
    const inCity = Math.abs(pos.x) <= 330 && Math.abs(pos.z) <= 330;
    const lim = inCity ? GRID.BOUNDS - radius : 1125 - radius;
    if (pos.x > lim) { pos.x = lim; hit = true; nxAcc = -1; nzAcc = 0; }
    if (pos.x < -lim) { pos.x = -lim; hit = true; nxAcc = 1; nzAcc = 0; }
    if (pos.z > lim) { pos.z = lim; hit = true; nxAcc = 0; nzAcc = -1; }
    if (pos.z < -lim) { pos.z = -lim; hit = true; nxAcc = 0; nzAcc = 1; }
    // hors ville : l'eau profonde repousse doucement vers la terre
    if (!inCity && this.nature && !this.nature.terrain.onPier(pos.x, pos.z)) {
      const h = this.nature.height(pos.x, pos.z);
      if (h < -0.55) {
        const d = Math.hypot(pos.x, pos.z) || 1;
        const push = Math.min(2.5, (-0.55 - h) * 0.8 + 0.3);
        pos.x -= (pos.x / d) * push; pos.z -= (pos.z / d) * push;
        hit = true; nxAcc = -pos.x / d; nzAcc = -pos.z / d;
      }
    }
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
