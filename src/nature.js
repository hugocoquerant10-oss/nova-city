/* NOVA CITY — décor de l'île : terrain, routes, lac, village, montagne, phare, plage, forêt. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD, createTerrain, fbm, smoothstep, lerp, islandRadius } from './terrain.js';
import { createRoadTexture, createBarkTexture, createFoliageTexture, createTerrainDetailTexture, normalMapFromTexture } from './textures.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* Couleur sRGB (#rrggbb) → triplets linéaires pour les couleurs de sommets. */
const srgbLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
function lin(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [srgbLin(((n >> 16) & 255) / 255), srgbLin(((n >> 8) & 255) / 255), srgbLin((n & 255) / 255)];
}

/* Bruit déterministe par position (même valeur pour les sommets confondus). */
function hash3f(x, y, z, k = 0) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 19.19) * 43758.5453;
  return v - Math.floor(v);
}

/* Déforme une géométrie pour un aspect organique (sans fissures ni coutures). */
function organic(geo, amp, ampY = 0.55) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    pos.setXYZ(i,
      x + (hash3f(x, y, z, 1) - 0.5) * amp,
      y + (hash3f(x, y, z, 2) - 0.5) * amp * ampY,
      z + (hash3f(x, y, z, 3) - 0.5) * amp);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Ombrage de sommet : plus sombre en bas, plus clair en haut, avec variation. */
function paintAO(geo, y0, y1, lo, hi) {
  const pos = geo.attributes.position, n = pos.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = clamp((y - y0) / (y1 - y0), 0, 1);
    const c = lerp(lo, hi, Math.pow(t, 0.8)) * (0.9 + 0.2 * hash3f(x, y, z, 7));
    arr[i * 3] = c; arr[i * 3 + 1] = c; arr[i * 3 + 2] = c;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function paint(geo, r, g, b) {
  if (geo.index) geo = geo.toNonIndexed();
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/* Géométries élémentaires centrées / translatées. */
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const cone = (r, h, seg, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, seg).translate(x, y, z);

export class Nature {
  constructor(scene, city) {
    this.scene = scene;
    this.city = city;
    this.terrain = createTerrain();
    this.t = 0;
    this.updaters = [];
    this.fireGroups = [];
    this.beamMat = null;
    this.splitMats = []; // matériaux dont on suit l'émission du soleil/étoiles
    this.fragmentSpots = [
      { x: 252, z: -775, name: 'Mont Nova' },
      { x: -150, z: -890, name: "Pic des Aigles" },
      { x: -908, z: 132, name: 'Phare' },
      { x: -494, z: -486, name: 'Lac Miroir' },
      { x: -470, z: -420, name: 'Village du lac' },
      { x: 640, z: -214, name: 'Parc éolien' },
      { x: 36, z: 758, name: 'Jetée' },
      { x: 200, z: 470, name: 'Plage' },
      { x: 860, z: -160, name: 'Monts de l’Est' },
      { x: 370, z: 24, name: 'Rallye' },
      { x: 700, z: -520, name: 'Pics de l’Est' },
      { x: -760, z: 520, name: 'Collines du Sud' },
    ];
    this._materials();
    this._buildTerrain();
    this._buildRoads();
    this._buildWater();
    this._buildVillage();
    this._buildObservatory();
    this._buildLighthouse();
    this._buildWindmills();
    this._buildBeach();
    this._buildRally();
    this._buildForest();
    this._buildBirds();
    this._buildSigns();
    this._buildCampfires();
  }

  /* ------------------------------------------------------------------ */
  /* Matériaux                                                           */
  /* ------------------------------------------------------------------ */
  _materials() {
    const T = this.city.textures;
    const m = this.mats = {};
    const tex = this.tex = {
      detail: createTerrainDetailTexture(),
      road: createRoadTexture(),
      bark: createBarkTexture(),
      needles: createFoliageTexture(7, true),
      leaves: createFoliageTexture(23, false),
    };
    tex.bark.repeat.set(2, 2);
    // cartes de relief (normales) calculées depuis chaque texture
    tex.detailN = normalMapFromTexture(tex.detail, 3.4);
    tex.roadN = normalMapFromTexture(tex.road, 2.8);
    tex.barkN = normalMapFromTexture(tex.bark, 4.0);
    tex.needlesN = normalMapFromTexture(tex.needles, 3.2);
    tex.leavesN = normalMapFromTexture(tex.leaves, 3.2);
    tex.barkN.repeat.set(2, 2);
    m.terrain = new THREE.MeshStandardMaterial({
      map: tex.detail, normalMap: tex.detailN, normalScale: new THREE.Vector2(1.15, 1.15), vertexColors: true, roughness: 0.97, metalness: 0,
    });
    m.road = new THREE.MeshStandardMaterial({
      map: tex.road, normalMap: tex.roadN, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xe9ebee, roughness: 0.88, metalness: 0.04,
    });
    m.dirt = new THREE.MeshStandardMaterial({ map: T.gravel, color: 0x9a7f58, roughness: 0.98 });
    m.shoulder = new THREE.MeshStandardMaterial({ map: T.gravel, color: 0x83745c, roughness: 0.98 });
    m.line = new THREE.MeshStandardMaterial({ color: 0xe9e3cf, roughness: 0.7 });
    m.water = new THREE.MeshStandardMaterial({ color: 0x1d6f93, roughness: 0.07, metalness: 0.5, envMapIntensity: 1.6, transparent: true, opacity: 0.93 });
    m.wood = new THREE.MeshStandardMaterial({ color: 0x6d4a2c, roughness: 0.86 });
    m.woodDark = new THREE.MeshStandardMaterial({ color: 0x47301e, roughness: 0.9 });
    m.log = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, color: 0xa58566, roughness: 0.95 });
    m.roofRed = new THREE.MeshStandardMaterial({ color: 0x8c3a2b, roughness: 0.8 });
    m.roofDark = new THREE.MeshStandardMaterial({ color: 0x383d45, roughness: 0.8 });
    m.stone = new THREE.MeshStandardMaterial({ color: 0xa39d90, roughness: 0.93 });
    m.plaster = new THREE.MeshStandardMaterial({ color: 0xe9e2d1, roughness: 0.86 });
    m.red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.72 });
    m.white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.72 });
    m.metal = this.city.mat.darkMetal;
    m.dome = new THREE.MeshStandardMaterial({ color: 0x3f8f7a, roughness: 0.36, metalness: 0.55, envMapIntensity: 1.2 });
    m.turbine = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.5, metalness: 0.15 });
    m.win = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffc36b, emissiveIntensity: 0.3, roughness: 0.4 });
    m.lampGlow = new THREE.MeshBasicMaterial({ color: 0xfff1c2, toneMapped: false });
    m.flame = new THREE.MeshBasicMaterial({ color: 0xff9a3c, toneMapped: false });
    m.asphaltHut = this.city.mat.asphalt;
    // forêt : écorce texturée, feuillages texturés et ombrés
    m.trunk = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, normalScale: new THREE.Vector2(1.3, 1.3), color: 0xd8cbb8, roughness: 0.95, metalness: 0 });
    m.pine = new THREE.MeshStandardMaterial({
      map: tex.needles, normalMap: tex.needlesN, normalScale: new THREE.Vector2(1.25, 1.25), vertexColors: true, roughness: 0.93, metalness: 0,
    });
    m.leaf = new THREE.MeshStandardMaterial({
      map: tex.leaves, normalMap: tex.leavesN, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: 0.9, metalness: 0,
    });
    m.palm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
    m.bush = new THREE.MeshStandardMaterial({
      map: tex.leaves, normalMap: tex.leavesN, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: 0.95, metalness: 0,
    });
    m.rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    m.bird = new THREE.MeshBasicMaterial({ color: 0x1d222a, side: THREE.DoubleSide });
    m.beam = new THREE.MeshBasicMaterial({
      color: 0xfff0c0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    this.beamMat = m.beam;
    // parasols / serviettes
    m.parasolRed = new THREE.MeshStandardMaterial({ color: 0xd6493c, roughness: 0.8 });
    m.parasolBlue = new THREE.MeshStandardMaterial({ color: 0x2f7fb8, roughness: 0.8 });
    m.parasolYellow = new THREE.MeshStandardMaterial({ color: 0xe7b93c, roughness: 0.8 });
    m.parasolWhite = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.8 });
    m.towelA = new THREE.MeshStandardMaterial({ color: 0xef6f5a, roughness: 0.9 });
    m.towelB = new THREE.MeshStandardMaterial({ color: 0x53b6c9, roughness: 0.9 });
    m.towelC = new THREE.MeshStandardMaterial({ color: 0xf2d16b, roughness: 0.9 });
  }

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */
  _dyn(obj) { obj.userData.dynamic = true; return obj; }

  _addMesh(geos, mat, cast = true, receive = true, dynamic = false) {
    if (!geos || !geos.length) return null;
    const merged = mergeGeometries(geos, false);
    if (!merged) { console.warn('[NOVA] fusion impossible'); return null; }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast; mesh.receiveShadow = receive;
    if (dynamic) this._dyn(mesh);
    this.scene.add(mesh);
    return mesh;
  }

  _collider(cx, cz, w, d, y0, h) {
    this.city.colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2,
      minY: y0, maxY: y0 + h, cx, cz, hw: w / 2, hd: d / 2,
    });
  }

  _circle(x, z, r, h) {
    this.city.circles.push({ x, z, r, h: h || 6 });
  }

  /* ------------------------------------------------------------------ */
  /* Terrain                                                             */
  /* ------------------------------------------------------------------ */
  _buildTerrain() {
    const T = this.terrain, F = T.field, N = F.n;
    const geo = new THREE.PlaneGeometry(F.size, F.size, N, N);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    const n = pos.count, S = F.S;
    const colors = new Float32Array(n * 3);
    const L = WORLD.LAKE;
    // palette sRGB → linéaire
    const C = {
      gA: lin('#3c6424'), gB: lin('#5b8933'), gC: lin('#8aa54c'),
      dry: lin('#ad9d62'), rock: lin('#8f8a80'), snow: lin('#f3f6fa'),
      sand: lin('#e3d2a8'), bed: lin('#3e5c50'), sea: lin('#2c4b4d'),
    };
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const ix = clamp(Math.round((x + F.ext) / F.seg), 0, N), iz = clamp(Math.round((z + F.ext) / F.seg), 0, N);
      const h = F.data[iz * S + ix];
      pos.setY(i, h);
      uv.setXY(i, x / 9, z / 9);
      const e = 5;
      const sx = (T.rawHeight(x + e, z) - T.rawHeight(x - e, z)) / (2 * e);
      const sz = (T.rawHeight(x, z + e) - T.rawHeight(x, z - e)) / (2 * e);
      const slope = Math.hypot(sx, sz);
      // prairies : grandes taches + micro-variations organiques
      const patch = fbm(x * 0.011 + 4.2, z * 0.011 - 7.1, 3);
      const fine = fbm(x * 0.052 + 1.3, z * 0.052 + 9.7, 3);
      const micro = fbm(x * 0.23 + 0.5, z * 0.23 + 2.9, 2);
      const t1 = smoothstep(0.30, 0.58, patch);
      const t2 = smoothstep(0.46, 0.78, patch * 0.55 + fine * 0.45);
      const jit = 0.88 + 0.24 * micro;
      let cr = lerp(lerp(C.gA[0], C.gB[0], t1), C.gC[0], t2) * jit;
      let cgL = lerp(lerp(C.gA[1], C.gB[1], t1), C.gC[1], t2) * jit;
      let cb = lerp(lerp(C.gA[2], C.gB[2], t1), C.gC[2], t2) * jit;
      // herbes sèches en altitude (teinte plus dorée sur les crêtes)
      const dry = smoothstep(55, 108, h) * (0.55 + 0.2 * fine);
      cr = lerp(cr, C.dry[0] * jit, dry); cgL = lerp(cgL, C.dry[1] * jit, dry); cb = lerp(cb, C.dry[2] * jit, dry);
      // roche (pente ou altitude)
      const rock = Math.max(smoothstep(0.52, 0.92, slope), smoothstep(98, 134, h) * 0.85);
      const rv = 0.78 + 0.4 * fbm(x * 0.05, z * 0.05, 2);
      cr = lerp(cr, C.rock[0] * rv, rock); cgL = lerp(cgL, C.rock[1] * rv, rock); cb = lerp(cb, C.rock[2] * rv, rock);
      // neige
      const snow = smoothstep(140, 157, h) * (1 - smoothstep(0.86, 1.15, slope) * 0.8);
      cr = lerp(cr, C.snow[0], snow); cgL = lerp(cgL, C.snow[1], snow); cb = lerp(cb, C.snow[2], snow);
      // sable du littoral
      const dl = Math.hypot(x - L.x, z - L.z);
      if (dl > 142) {
        const sand = smoothstep(3.5, 1.5, h);
        cr = lerp(cr, C.sand[0] * jit, sand); cgL = lerp(cgL, C.sand[1] * jit, sand); cb = lerp(cb, C.sand[2] * jit, sand);
      }
      // fond du lac
      if (dl < 126) {
        const wet = smoothstep(12.3, 10.4, h);
        cr = lerp(cr, C.bed[0], wet); cgL = lerp(cgL, C.bed[1], wet); cb = lerp(cb, C.bed[2], wet);
      }
      // fond marin
      if (h < -0.4) {
        const w = smoothstep(-0.4, -3.5, h);
        cr = lerp(cr, C.sea[0], w); cgL = lerp(cgL, C.sea[1], w); cb = lerp(cb, C.sea[2], w);
      }
      colors[i * 3] = cr; colors[i * 3 + 1] = cgL; colors[i * 3 + 2] = cb;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.mats.terrain);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrainMesh = mesh;
  }

  /* ------------------------------------------------------------------ */
  /* Routes                                                              */
  /* ------------------------------------------------------------------ */
  /* Cadre local d'un point de route : normale latérale lissée. */
  _frame(pts, i, closed) {
    const n = pts.length;
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    return { tx, tz, nx: -tz, nz: tx };
  }

  /* Hauteur du tablier : profil de la route, jamais sous le maillage visible. */
  _roadY(p, x, z) {
    return Math.max(p.h + 0.12, this.terrain.gridHeight(x, z) + 0.07);
  }

  /* Tablier de route : ruban en 3 rangées (gauche, axe, droite) qui ne passe jamais sous le terrain. */
  _ribbon(pts, closed, hw) {
    const n = pts.length, K = 3;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i < n; i++) {
      const f = this._frame(pts, i, closed), p = pts[i];
      const offs = [-hw, 0, hw];
      for (let k = 0; k < K; k++) {
        const x = p.x + f.nx * offs[k], z = p.z + f.nz * offs[k];
        pos.push(x, this._roadY(p, x, z), z);
        uvs.push(k * 0.5, p.d / 7);
      }
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const b = ((i + 1) % n) * K;
      for (let k = 0; k < K - 1; k++) {
        const a = i * K + k, a1 = a + 1, c = b + k, c1 = c + 1;
        idx.push(a, a1, c, a1, c1, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  /* Accotement en 3 rangées qui épouse le relief visible. */
  _shoulder(pts, closed, hw, shoulder, side) {
    const n = pts.length, K = 3;
    const offs = [hw - 0.06, hw + shoulder * 0.45, hw + shoulder];
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i < n; i++) {
      const f = this._frame(pts, i, closed), p = pts[i];
      for (let k = 0; k < K; k++) {
        const off = side * offs[k];
        const x = p.x + f.nx * off, z = p.z + f.nz * off;
        const gy = this.terrain.gridHeight(x, z);
        const y = k === 0 ? Math.max(p.h + 0.1, gy + 0.05) : gy + 0.035 - k * 0.012;
        pos.push(x, y, z);
        uvs.push(k * shoulder / 2.6, p.d / 2.6);
      }
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const b = ((i + 1) % n) * K;
      for (let k = 0; k < K - 1; k++) {
        const a = i * K + k, a1 = a + 1, c = b + k, c1 = c + 1;
        if (side > 0) idx.push(a, a1, c, a1, c1, c);
        else idx.push(a, c, a1, a1, c, c1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  /* Ligne centrale pointillée, calée sur l'axe exact de la route. */
  _roadDashes(road) {
    const pts = road.pts, total = road.length, geos = [];
    const STEP = 9, LEN = 2.8;
    for (let s = 5; s + LEN < total - 5; s += STEP) {
      let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid].d <= s) lo = mid; else hi = mid; }
      const a = pts[lo], b = pts[hi];
      const t = (s - a.d) / Math.max(1e-6, b.d - a.d);
      const x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t), h = lerp(a.h, b.h, t);
      const g = new THREE.BoxGeometry(0.15, 0.02, LEN);
      g.rotateY(Math.atan2(b.x - a.x, b.z - a.z));
      g.translate(x, h + 0.135, z);
      geos.push(g);
    }
    return geos;
  }

  _buildRoads() {
    const T = this.terrain;
    const lineGeos = [];
    for (const road of T.roads) {
      const pts = road.pts, closed = !!road.closed;
      const g = this._ribbon(pts, closed, road.hw);
      const mesh = new THREE.Mesh(g, road.paved ? this.mats.road : this.mats.dirt);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.scene.add(mesh);
      if (road.shoulder > 0.2) {
        for (const side of [-1, 1]) {
          const sg = this._shoulder(pts, closed, road.hw, road.shoulder, side);
          const sm = new THREE.Mesh(sg, road.paved ? this.mats.shoulder : this.mats.dirt);
          sm.receiveShadow = true;
          this.scene.add(sm);
        }
      }
      if (road.paved) lineGeos.push(...this._roadDashes(road));
    }
    this._addMesh(lineGeos, this.mats.line, false, false);
  }

  /* ------------------------------------------------------------------ */
  /* Lac, débarcadère, bateaux                                           */
  /* ------------------------------------------------------------------ */
  _buildWater() {
    const L = WORLD.LAKE, T = this.terrain, m = this.mats;
    const lake = new THREE.Mesh(new THREE.CircleGeometry(L.r + 4, 56), m.water);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(L.x, L.y, L.z);
    this.scene.add(lake);
    this.lake = lake;

    // petit ponton au bout de la piste du débarcadère
    const dx = -494, dz = -480;
    const hy = T.height(dx, dz);
    const deck = [];
    deck.push(box(6.4, 0.28, 6.4, dx, hy + 0.05, dz));
    for (let k = -3; k <= 3; k++) deck.push(box(6.6, 0.06, 0.22, dx, hy + 0.2, dz + k * 0.9));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      deck.push(cyl(0.16, 0.16, 2.6, 6, dx + sx * 2.9, hy - 1.0, dz + sz * 2.9));
    }
    this._addMesh(deck, m.wood, true, true);
    this._circle(dx, dz, 0.4, 1.5);

    // barques et canoë sur le lac
    const boats = [
      { x: -505, z: -489, ry: 0.6, type: 'row' },
      { x: -482, z: -462, ry: 2.3, type: 'row' },
      { x: -558, z: -545, ry: 1.1, type: 'sail' },
      { x: -512, z: -602, ry: 4.0, type: 'Sail' },
    ];
    for (const b of boats) {
      const g = this._makeBoat(b.type === 'sail' || b.type === 'Sail' ? 'sail' : 'row');
      g.position.set(b.x, L.y + 0.08, b.z);
      g.rotation.y = b.ry;
      this._dyn(g);
      this.scene.add(g);
      const ph = b.x * 0.13 + b.z * 0.07;
      const baseY = L.y + 0.08;
      this.updaters.push((dt, t) => {
        g.position.y = baseY + Math.sin(t * 1.4 + ph) * 0.07;
        g.rotation.z = Math.sin(t * 1.1 + ph) * 0.045;
        g.rotation.x = Math.sin(t * 0.9 + ph * 1.7) * 0.03;
      });
    }
  }

  _makeBoat(kind) {
    const m = this.mats;
    const g = new THREE.Group();
    const hull = new THREE.Mesh(mergeGeometries([
      box(1.7, 0.55, 4.0, 0, 0.25, 0),
      box(1.1, 0.4, 1.0, 0, 0.3, 2.3),
      box(1.9, 0.12, 4.1, 0, 0.55, 0),
      box(1.3, 0.16, 3.0, 0, 0.62, -0.2),
    ], false), this.city.mat.wood);
    g.add(hull);
    const trim = new THREE.Mesh(mergeGeometries([
      box(1.74, 0.14, 4.04, 0, 0.52, 0),
      box(0.1, 0.5, 4.05, 0, 0.26, 0),
    ], false), m.white);
    g.add(trim);
    if (kind === 'sail') {
      const mast = new THREE.Mesh(mergeGeometries([
        cyl(0.07, 0.09, 5.2, 6, 0, 3.2, 0.5),
        cyl(0.05, 0.05, 2.8, 6, 0, 1.0, 0.5).rotateX(Math.PI / 2),
      ], false), this.mats.wood);
      g.add(mast);
      const sailGeo = new THREE.BufferGeometry();
      sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 5.7, 0.55, 0, 1.1, 0.55, 0, 1.1, 2.4,
      ], 3));
      sailGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2));
      sailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.85, side: THREE.DoubleSide }));
      g.add(sail);
    }
    return g;
  }

  /* ------------------------------------------------------------------ */
  /* Village du lac                                                      */
  /* ------------------------------------------------------------------ */
  _buildVillage() {
    const L = WORLD.LAKE, T = this.terrain, m = this.mats;
    const rng = lcg(90210);
    const wallB = [], stoneB = [], roofB = [], roofRedB = [], winB = [], darkB = [], chimB = [];
    const a0 = Math.atan2(WORLD.VILLAGE.z - L.z, WORLD.VILLAGE.x - L.x);

    const chalet = (cx, cz, rot, w = 7.2, d = 5.8, scaleH = 1) => {
      const y = T.height(cx, cz);
      const put = (bucket, g) => { g.rotateY(rot); g.translate(cx, y, cz); bucket.push(g); };
      const hWall = 2.9 * scaleH;
      put(stoneB, box(w + 0.5, 1.1, d + 0.5, 0, 0.55, 0));
      put(wallB, box(w, hWall, d, 0, 1.1 + hWall / 2, 0));
      // toit à deux pans
      const rw = w + 1.3, rl = d + 1.4, ang = 0.56;
      const half = rw / 2;
      const panLen = half / Math.cos(ang) + 0.15;
      const yBase = 1.1 + hWall;
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(panLen, 0.26, rl);
        g.translate(s * half / 2, 0, 0);
        g.rotateZ(-s * ang);
        g.translate(0, yBase + half / 2 * Math.tan(ang), 0);
        put(roofB, g);
      }
      // pignons
      for (const s of [-1, 1]) {
        const pg = new THREE.BufferGeometry();
        const zz = s * d / 2;
        const arr = new Float32Array([-w / 2, yBase, zz, w / 2, yBase, zz, 0, yBase + half * Math.tan(ang), zz]);
        pg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        pg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2));
        pg.setIndex([0, 1, 2]);
        pg.computeVertexNormals();
        pg.rotateY(rot); pg.translate(cx, y, cz);
        roofRedB.push(pg);
      }
      // cheminée
      put(chimB, box(0.62, 1.9, 0.62, w * 0.24, yBase + 1.9, d * 0.16));
      // porte + fenêtres
      put(darkB, box(1.0, 2.0, 0.12, -w * 0.18, 2.1, d / 2 + 0.03));
      put(winB, box(1.05, 0.95, 0.12, w * 0.2, 2.35, d / 2 + 0.03));
      put(winB, box(0.12, 0.95, 1.05, w / 2 + 0.03, 2.35, 0));
      put(winB, box(0.12, 0.95, 1.05, -w / 2 - 0.03, 2.35, 0));
      put(winB, box(1.05, 0.95, 0.12, 0, 2.35, -d / 2 - 0.03));
      this._collider(cx, cz, w + 0.6, d + 0.6, y, 7 * scaleH);
      return y;
    };

    // couronne de chalets autour du village, entre la route du lac et la rive
    const layout = [
      [-0.26, 139, 0.9, 7.4, 6.0, 1.0], [-0.09, 148, 0.4, 6.6, 5.6, 0.95], [0.08, 136, -0.2, 7.8, 6.2, 1.05],
      [0.22, 147, -0.6, 6.8, 5.6, 0.9], [0.34, 138, -0.95, 7.0, 5.8, 1.0], [-0.4, 149, 1.25, 6.4, 5.4, 0.9],
      [0.5, 128, -1.25, 6.2, 5.2, 0.85], [-0.52, 133, 1.5, 6.0, 5.0, 0.85],
    ];
    for (const [da, rr, rot, w, d, sh] of layout) {
      const a = a0 + da;
      chalet(L.x + Math.cos(a) * rr, L.z + Math.sin(a) * rr, rot + a + Math.PI, w, d, sh);
    }

    // chapelle avec clocher
    {
      const a = a0 + 0.18, rr = 131;
      const cx = L.x + Math.cos(a) * rr, cz = L.z + Math.sin(a) * rr;
      const y = T.height(cx, cz), rot = a + Math.PI;
      const put = (bucket, g) => { g.rotateY(rot); g.translate(cx, y, cz); bucket.push(g); };
      put(stoneB, box(6.4, 1.0, 8.4, 0, 0.5, 0));
      put(wallB, box(6.0, 4.0, 8.0, 0, 3.0, 0));
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(4.1, 0.26, 8.8).translate(s * 1.75, 0, 0).rotateZ(-s * 0.6).translate(0, 6.2, 0);
        put(roofRedB, g);
      }
      // clocher
      put(wallB, box(2.2, 9.0, 2.2, 0, 5.6, 3.4));
      put(winB, box(0.9, 1.4, 0.1, 0, 8.4, 4.52));
      put(winB, box(0.9, 1.4, 0.1, 0, 8.4, 2.28));
      put(roofRedB, cone(1.75, 3.2, 4, 0, 11.7, 3.4).rotateY(Math.PI / 4));
      put(winB, box(0.9, 2.2, 0.12, 0, 2.7, -4.03));
      put(winB, box(0.8, 1.8, 0.12, 0, 3.2, 4.03));
      this._collider(cx, cz, 7.0, 9.0, y, 11);
      this.chapel = { x: cx, z: cz, y };
    }

    // puits sur la placette
    {
      const a = a0 + 0.02, rr = 141;
      const cx = L.x + Math.cos(a) * rr, cz = L.z + Math.sin(a) * rr;
      const y = T.height(cx, cz);
      const g = [];
      g.push(cyl(1.05, 1.15, 0.9, 12, cx, y + 0.45, cz));
      g.push(cyl(0.85, 0.85, 0.06, 12, cx, y + 0.86, cz));
      stoneB.push(...g);
      const wd = [];
      for (const s of [-1, 1]) wd.push(box(0.14, 2.3, 0.14, cx + s * 1.0, y + 1.9, cz));
      wd.push(box(2.4, 0.14, 0.14, cx, y + 3.0, cz));
      const rg = new THREE.BoxGeometry(2.9, 0.16, 2.0);
      rg.rotateZ(0.0); rg.translate(cx, y + 3.25, cz);
      roofRedB.push(rg);
      wallB.push(...wd);
      this._circle(cx, cz, 1.3, 1.5);
    }

    // barrières et clôtures en bois
    for (let k = 0; k < 5; k++) {
      const a = a0 - 0.5 + k * 0.24, rr = 158;
      const cx = L.x + Math.cos(a) * rr, cz = L.z + Math.sin(a) * rr;
      const y = T.height(cx, cz);
      for (const s of [-1, 1]) wallB.push(box(0.14, 1.1, 0.14, cx + s * 1.6 * Math.cos(a + Math.PI / 2), y + 0.55, cz + s * 1.6 * Math.sin(a + Math.PI / 2)));
      wallB.push(box(3.4, 0.1, 0.1, cx, y + 0.85, cz).rotateY(-a));
    }
    void rng;

    this._addMesh(wallB, m.wood, true, true);
    this._addMesh(stoneB, m.stone, true, true);
    this._addMesh(roofB, m.roofDark, true, true);
    this._addMesh(roofRedB, m.roofRed, true, true);
    this._addMesh(winB, m.win, false, false);
    this._addMesh(darkB, m.woodDark, true, false);
    this._addMesh(chimB, m.stone, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Observatoire du Mont Nova                                           */
  /* ------------------------------------------------------------------ */
  _buildObservatory() {
    const O = WORLD.OBSERVATORY, T = this.terrain, m = this.mats;
    const y = T.height(O.x, O.z);
    const base = [], stone = [], dark = [];
    stone.push(cyl(9.2, 9.8, 1.2, 24, O.x, y + 0.6, O.z));
    base.push(cyl(7.6, 8.2, 3.2, 24, O.x, y + 2.8, O.z));
    base.push(cyl(6.2, 6.6, 5.0, 24, O.x, y + 6.8, O.z));
    // contreforts
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6 + 0.3;
      base.push(box(1.3, 6.4, 1.0, O.x + Math.cos(a) * 6.9, y + 3.6, O.z + Math.sin(a) * 6.9).rotateY(-a + Math.PI / 2));
    }
    // porte + fenêtres
    dark.push(box(2.4, 3.2, 0.3, O.x, y + 3.1, O.z + 8.05));
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + 0.15;
      dark.push(box(0.9, 1.5, 0.25, O.x + Math.cos(a) * 6.45, y + 7.0, O.z + Math.sin(a) * 6.45).rotateY(-a + Math.PI / 2));
    }
    this._addMesh(base, m.plaster, true, true);
    this._addMesh(stone, m.stone, true, true);
    this._addMesh(dark, m.roofDark, false, false);

    // coupole tournante + télescope
    const domeTop = y + 9.3;
    const dome = new THREE.Group();
    dome.position.set(O.x, domeTop, O.z);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(6.4, 28, 14, 0, TAU, 0, Math.PI / 2), m.dome);
    shell.castShadow = true;
    dome.add(shell);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.4, 28), m.metal);
    ring.position.y = 0.05;
    dome.add(ring);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 12.4), m.roofDark);
    slit.position.set(0, 1.7, 0);
    slit.rotation.x = 1.05;
    // fente le long de la coupole
    slit.position.set(0, 2.6, -2.8);
    slit.rotation.x = -0.72;
    dome.add(slit);
    const tele = new THREE.Mesh(mergeGeometries([
      cyl(1.05, 1.25, 9.0, 16).rotateX(Math.PI / 2).translate(0, 0, 3.4),
      cyl(1.35, 1.35, 0.5, 16).rotateX(Math.PI / 2).translate(0, 0, 7.9),
      cyl(1.1, 1.1, 0.35, 16).rotateX(Math.PI / 2).translate(0, 0, -0.8),
    ], false), m.white);
    tele.position.set(0, 3.6, 0);
    tele.rotation.x = 0.5;
    dome.add(tele);
    this._dyn(dome);
    this.scene.add(dome);
    this.updaters.push((dt, t) => { dome.rotation.y = 0.6 + Math.sin(t * 0.07) * 0.9 + t * 0.02; });
    // lumière rouge du sommet (clignote)
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }));
    beacon.position.set(O.x, domeTop + 7.0, O.z);
    this._dyn(beacon);
    this.scene.add(beacon);
    this.updaters.push((dt, t) => { const s = 0.6 + 0.4 * Math.sin(t * 2.2); beacon.scale.setScalar(s); });

    this._circle(O.x, O.z, 9.8, 16);

  }

  /* ------------------------------------------------------------------ */
  /* Phare                                                               */
  /* ------------------------------------------------------------------ */
  _buildLighthouse() {
    const LH = WORLD.LIGHTHOUSE, T = this.terrain, m = this.mats;
    const y = T.height(LH.x, LH.z);
    const white = [], red = [], dark = [], glow = [];
    white.push(cyl(4.8, 5.2, 1.3, 20, LH.x, y + 0.65, LH.z));
    // tour : 5 anneaux alternés
    let base = y + 1.3;
    const bands = 5, bh = 6.4;
    for (let k = 0; k < bands; k++) {
      const r0 = lerp(3.5, 2.25, k / bands), r1 = lerp(3.5, 2.25, (k + 1) / bands);
      const g = cyl(r1, r0, bh, 20, LH.x, base + bh / 2, LH.z);
      (k % 2 === 0 ? white : red).push(g);
      base += bh;
    }
    // galerie
    dark.push(cyl(3.35, 2.4, 0.45, 20, LH.x, base + 0.2, LH.z));
    const railing = new THREE.TorusGeometry(3.2, 0.07, 6, 24);
    railing.rotateX(Math.PI / 2); railing.translate(LH.x, base + 1.15, LH.z);
    dark.push(railing);
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12;
      dark.push(cyl(0.05, 0.05, 0.95, 5, LH.x + Math.cos(a) * 3.2, base + 0.65, LH.z + Math.sin(a) * 3.2));
    }
    // lanterne
    const lampY = base + 2.2;
    glow.push(cyl(1.9, 1.9, 2.7, 16, LH.x, lampY, LH.z));
    dark.push(cyl(2.15, 2.15, 0.25, 16, LH.x, base + 0.75, LH.z));
    dark.push(cyl(2.2, 2.2, 0.25, 16, LH.x, base + 3.65, LH.z));
    dark.push(cone(2.6, 2.6, 16, LH.x, base + 5.05, LH.z));
    dark.push(cyl(0.1, 0.1, 1.0, 6, LH.x, base + 6.8, LH.z));
    // porter la lanterne à l'extérieur : la lanterne est le cylindre lumineux (matériau verre lumineux)
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe29a, emissiveIntensity: 0.4, roughness: 0.3 });
    this.lighthouseGlow = glowMat;
    this._addMesh(white, m.white, true, true);
    this._addMesh(red, m.red, true, true);
    this._addMesh(dark, m.roofDark, true, false);
    this._addMesh(glow, glowMat, false, false);
    // ampoule
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), m.lampGlow);
    bulb.position.set(LH.x, lampY, LH.z);
    this.scene.add(bulb);
    this.lighthouseBulb = bulb;

    // faisceau rotatif
    const beam = new THREE.Group();
    beam.position.set(LH.x, lampY, LH.z);
    for (const s of [1, -1]) {
      const g = new THREE.ConeGeometry(15, 150, 20, 1, true);
      g.translate(0, -75, 0);
      g.rotateZ(-Math.PI / 2); // axe vers +x, pointe à l'origine
      if (s < 0) g.rotateY(Math.PI);
      const b = new THREE.Mesh(g, m.beam);
      b.renderOrder = 6;
      beam.add(b);
    }
    this._dyn(beam);
    this.scene.add(beam);
    this.updaters.push((dt) => { beam.rotation.y += dt * 0.55; });
    this._circle(LH.x, LH.z, 3.9, 12);
  }

  /* ------------------------------------------------------------------ */
  /* Parc éolien                                                         */
  /* ------------------------------------------------------------------ */
  _buildWindmills() {
    const W = WORLD.WIND, T = this.terrain, m = this.mats;
    const spots = [[0, 0], [-36, 24], [34, 30], [-22, -34], [40, -28], [-50, -4]];
    const towers = [], nacelles = [];
    const faceRot = 0.35;
    for (const [ox, oz] of spots) {
      const x = W.x + ox, z = W.z + oz;
      const y = T.height(x, z);
      const H = 46;
      towers.push(cyl(0.85, 1.55, H, 14, x, y + H / 2, z));
      towers.push(cyl(2.2, 2.4, 0.8, 14, x, y + 0.4, z));
      nacelles.push(box(1.7, 1.7, 3.9, x + Math.sin(faceRot) * 0.6, y + H + 0.4, z + Math.cos(faceRot) * 0.6).rotateY(0));
      const rotor = new THREE.Group();
      rotor.position.set(x + Math.sin(faceRot) * 2.4, y + H + 0.4, z + Math.cos(faceRot) * 2.4);
      rotor.rotation.y = faceRot;
      const hub = new THREE.Mesh(cone(0.8, 1.8, 10).rotateX(Math.PI / 2), m.turbine);
      hub.position.z = 0.5;
      rotor.add(hub);
      const blades = [];
      for (let k = 0; k < 3; k++) {
        const bl = new THREE.BoxGeometry(0.75, 21, 0.16);
        bl.translate(0, 11.2, 0);
        bl.rotateZ(k * TAU / 3);
        blades.push(bl);
      }
      const bm = new THREE.Mesh(mergeGeometries(blades, false), m.turbine);
      bm.castShadow = true;
      rotor.add(bm);
      this._dyn(rotor);
      this.scene.add(rotor);
      const sp = 0.75 + (ox + oz + 100) * 0.0015;
      this.updaters.push((dt) => { rotor.rotation.z -= dt * sp; });
      this._circle(x, z, 1.9, 4);
    }
    this._addMesh(towers, m.turbine, true, true);
    this._addMesh(nacelles, m.turbine, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Plage, jetée, cabanes, parasols                                     */
  /* ------------------------------------------------------------------ */
  _buildBeach() {
    const P = WORLD.PIER, T = this.terrain, m = this.mats;
    const rng = lcg(31415);

    // jetée : tablier, planches, pieux, garde-corps, lampadaires
    const deck = [], posts = [], rails = [], glow = [];
    const deckY = P.deckY;
    const x0 = P.x, z0 = P.z, z1 = P.z + P.len;
    const width = P.halfW * 2;
    deck.push(box(width, 0.32, P.len, x0, deckY - 0.16, z0 + P.len / 2));
    for (let z = z0 + 1; z < z1; z += 2.6) deck.push(box(width + 0.1, 0.07, 0.24, x0, deckY + 0.02, z));
    // plateforme au bout
    deck.push(box(width + 5.0, 0.36, 14, x0, deckY - 0.18, z1 - 3));
    for (const sx of [-1, 1]) {
      for (let z = z0 + 3; z < z1; z += 7.5) {
        posts.push(cyl(0.24, 0.28, 8.4, 8, x0 + sx * (P.halfW - 0.25), deckY - 3.4, z));
        rails.push(box(0.13, 1.05, 0.13, x0 + sx * (P.halfW - 0.1), deckY + 0.5, z));
        rails.push(box(0.1, 0.1, 7.6, x0 + sx * (P.halfW - 0.1), deckY + 1.0, z + 3.75));
        rails.push(box(0.07, 0.07, 7.6, x0 + sx * (P.halfW - 0.1), deckY + 0.55, z + 3.75));
      }
      // plateforme du bout
      for (let k = 0; k < 3; k++) {
        posts.push(cyl(0.24, 0.28, 8.4, 8, x0 + sx * (P.halfW + 2.2), deckY - 3.4, z1 - 8 + k * 4.5));
      }
      rails.push(box(0.12, 1.05, 0.12, x0 + sx * (P.halfW + 2.2), deckY + 0.5, z1 - 9.5));
      rails.push(box(0.12, 1.05, 0.12, x0 + sx * (P.halfW + 2.2), deckY + 0.5, z1 - 5.5));
    }
    rails.push(box(width + 4.8, 0.1, 0.1, x0, deckY + 1.0, z1 - 9.5));
    rails.push(box(width + 4.8, 0.1, 0.1, x0, deckY + 0.55, z1 - 9.5));
    // lampadaires de jetée
    for (let k = 0; k < 4; k++) {
      const z = z0 + 18 + k * 32;
      const sx = k % 2 === 0 ? 1 : -1;
      rails.push(cyl(0.08, 0.11, 4.4, 8, x0 + sx * (P.halfW - 0.35), deckY + 2.2, z));
      glow.push(box(0.46, 0.5, 0.46, x0 + sx * (P.halfW - 0.35), deckY + 4.55, z));
    }
    // kiosque au bout
    deck.push(box(3.4, 2.7, 2.8, x0 - 1.2, deckY + 1.35, z1 - 4));
    deck.push(box(4.2, 0.22, 3.6, x0 - 1.2, deckY + 2.85, z1 - 4));
    glow.push(box(1.6, 0.9, 0.12, x0 - 1.2, deckY + 1.7, z1 - 2.57));
    this._addMesh(deck, m.wood, true, true);
    this._addMesh(posts, m.woodDark, true, false);
    this._addMesh(rails, m.wood, true, false);
    this._addMesh(glow, m.win, false, false);
    // collisions de la jetée : rambardes (bandes latérales)
    for (const sx of [-1, 1]) {
      this.city.colliders.push({
        minX: x0 + sx * (P.halfW - 0.1) - 0.18, maxX: x0 + sx * (P.halfW - 0.1) + 0.18,
        minZ: z0 + 2, maxZ: z1 - 9.4, minY: deckY, maxY: deckY + 1.1, cx: x0 + sx * P.halfW, cz: z0 + P.len / 2, hw: 0.18, hd: P.len / 2,
      });
    }
    // collision du kiosque
    this._collider(x0 - 1.2, z1 - 4, 3.6, 3.0, deckY, 3.0);

    // bateaux à moteur amarrés près de la jetée
    const sea = -1.8;
    for (const [bx, bz, ry, kind] of [[x0 - 6.5, z1 - 12, 0.1, 'row'], [x0 + 6.6, z1 - 20, 3.0, 'sail'], [x0 - 7.5, z1 - 28, 0.05, 'row']]) {
      const g = this._makeBoat(kind);
      g.position.set(bx, sea + 0.32, bz);
      g.rotation.y = ry;
      this._dyn(g);
      this.scene.add(g);
      const ph = bx * 0.2 + bz * 0.11;
      const baseY = sea + 0.32;
      this.updaters.push((dt, t) => {
        g.position.y = baseY + Math.sin(t * 1.3 + ph) * 0.14;
        g.rotation.z = Math.sin(t * 1.0 + ph) * 0.05;
        g.rotation.x = Math.sin(t * 0.8 + ph * 1.4) * 0.035;
      });
    }

    // cabanes de plage
    const hutWall = [], hutRoof = [], hutWin = [];
    const huts = [[-210, 492, 0.1], [-186, 500, 0.3], [-160, 506, -0.1], [250, 498, 0.2], [278, 492, -0.15]];
    for (const [hx, hz, rot] of huts) {
      const y = T.height(hx, hz) - 0.15;
      const put = (bucket, g) => { g.rotateY(rot); g.translate(hx, y, hz); bucket.push(g); };
      put(hutWall, box(3.6, 2.5, 3.0, 0, 1.25, 0));
      put(hutWall, box(3.0, 0.14, 0.14, 0, 1.0, 1.55));
      put(hutWall, box(3.0, 0.14, 0.14, 0, 1.7, 1.55));
      put(hutRoof, new THREE.ConeGeometry(3.3, 1.8, 4).rotateY(Math.PI / 4).translate(0, 3.4, 0));
      put(hutWin, box(0.7, 0.7, 0.1, 0, 1.75, 1.53));
      this._collider(hx, hz, 3.8, 3.2, y, 3.2);
    }
    this._addMesh(hutWall, m.wood, true, true);
    this._addMesh(hutRoof, m.roofRed, true, false);
    this._addMesh(hutWin, m.win, false, false);

    // poste de secours (tour de guet)
    {
      const lx = 150, lz = 498;
      const y = T.height(lx, lz);
      const st = [], wd = [], rf = [], gl = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) st.push(box(0.2, 4.2, 0.2, lx + sx * 1.4, y + 2.1, lz + sz * 1.4));
      st.push(box(3.6, 0.24, 3.6, lx, y + 4.25, lz));
      wd.push(box(3.0, 2.3, 2.8, lx, y + 5.5, lz));
      gl.push(box(2.2, 0.9, 0.1, lx, y + 6.0, lz + 1.42));
      rf.push(new THREE.ConeGeometry(3.0, 1.6, 4).rotateY(Math.PI / 4).translate(lx, y + 7.5, lz));
      this._addMesh(st, m.wood, true, true);
      this._addMesh(wd, m.white, true, false);
      this._addMesh(gl, m.win, false, false);
      this._addMesh(rf, m.red, true, false);
      this._collider(lx, lz, 3.6, 3.6, y, 8);
    }

    // parasols, serviettes, planches de surf
    const parRed = [], parBlue = [], parYel = [], parWhi = [], poles = [];
    const towelA = [], towelB = [], towelC = [], boards = [];
    const parasolAt = (px, pz, bucket) => {
      const y = T.height(px, pz);
      poles.push(cyl(0.05, 0.06, 2.5, 6, px, y + 1.25, pz));
      const g = cone(1.9, 0.75, 9, px, y + 2.55, pz);
      bucket.push(g);
    };
    const sand = (x, z) => {
      const y = T.height(x, z);
      return y > 0.7 && y < 3.6 && x > -400 && x < 470;
    };
    const placed = [];
    let tries = 0;
    while (placed.length < 22 && tries++ < 900) {
      const px = -390 + rng() * 850, pz = 430 + rng() * 180;
      if (!sand(px, pz)) continue;
      if (T.nearestRoad(px, pz, 5)) continue;
      if (placed.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 16)) continue;
      if (Math.abs(px - P.x) < 8 && pz > P.z - 10) continue;
      placed.push([px, pz]);
      const y = T.height(px, pz);
      const pick = rng();
      parasolAt(px, pz, pick < 0.32 ? parRed : pick < 0.58 ? parBlue : pick < 0.8 ? parYel : parWhi);
      const tw = pick < 0.34 ? towelA : pick < 0.67 ? towelB : towelC;
      const a = rng() * TAU;
      const tg = new THREE.BoxGeometry(0.95, 0.03, 1.85);
      tg.rotateY(a); tg.translate(px + Math.cos(a) * 1.5, y + 0.12, pz + Math.sin(a) * 1.5);
      tw.push(tg);
      if (rng() < 0.35) {
        const bg = new THREE.BoxGeometry(0.52, 0.09, 2.0);
        bg.rotateX(0.12); bg.rotateY(a + 1.2); bg.translate(px - 1.3, y + 0.32, pz - 0.6);
        boards.push(bg);
      }
    }
    this._addMesh(poles, m.wood, true, false);
    this._addMesh(parRed, m.parasolRed, true, false);
    this._addMesh(parBlue, m.parasolBlue, true, false);
    this._addMesh(parYel, m.parasolYellow, true, false);
    this._addMesh(parWhi, m.parasolWhite, true, false);
    this._addMesh(towelA, m.towelA, false, true);
    this._addMesh(towelB, m.towelB, false, true);
    this._addMesh(towelC, m.towelC, false, true);
    this._addMesh(boards, m.parasolBlue, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Départ du rallye                                                    */
  /* ------------------------------------------------------------------ */
  _buildRally() {
    const R = WORLD.RALLY, T = this.terrain, m = this.mats;
    const y = T.height(R.x, R.z);
    const wood = [];
    for (const sx of [-1, 1]) {
      wood.push(box(0.5, 6.4, 0.5, R.x + sx * 5.6, y + 3.2, R.z));
      wood.push(box(1.2, 0.35, 1.2, R.x + sx * 5.6, y + 0.18, R.z));
    }
    wood.push(box(12.2, 0.5, 0.5, R.x, y + 6.3, R.z));
    this._addMesh(wood, m.woodDark, true, false);
    const mat = this.city.getSignMaterial('RALLYE DU MONT NOVA', '#fff3d6', '#7a1f12', 'DÉPART · 10 PORTES · SOMMET 158 M');
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.4), mat);
    banner.position.set(R.x, y + 5.1, R.z + 0.3);
    banner.castShadow = true;
    this.scene.add(banner);
    // barrière de départ
    for (let k = -3; k <= 3; k++) {
      wood.push(box(1.4, 0.9, 0.5, R.x + k * 1.55, y + 0.45, R.z + 6.5));
    }
    this._addMesh(wood, m.woodDark, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Forêt, rochers, palmiers                                            */
  /* ------------------------------------------------------------------ */
  _buildForest() {
    const T = this.terrain, m = this.mats;
    const rng = lcg(764201);
    const L = WORLD.LAKE, LIGHTHOUSE = WORLD.LIGHTHOUSE, OBS = WORLD.OBSERVATORY;
    const excl = (x, z, h, nr) => {
      if (nr) return true;
      const dBox = Math.max(Math.abs(x), Math.abs(z));
      if (dBox < 348) return true;
      if (h < 0.8) return true;
      const dl = Math.hypot(x - L.x, z - L.z);
      if (dl < 128) return true;
      if (Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 24) return true;
      if (Math.hypot(x - OBS.x, z - OBS.z) < 34) return true;
      if (Math.hypot(x - WORLD.VILLAGE.x, z - WORLD.VILLAGE.z) < 46) return true;
      if (x > 585 && x < 680 && z > -285 && z < -160) return true; // parc éolien
      if (Math.abs(x - WORLD.PIER.x) < 9 && z > 480) return true;
      if (x > 120 && x < 180 && z > 470 && z < 525) return true; // poste de secours
      if (z > 430 && z < 640 && x > -420 && x < 480 && h < 3.8) return true; // plage
      const r = Math.hypot(x, z), ang = Math.atan2(z, x);
      if (r > islandRadius(ang) - 38) return true;
      return false;
    };
    const slopeAt = (x, z) => {
      const e = 1.8;
      return Math.hypot((T.height(x + e, z) - T.height(x - e, z)) / (2 * e), (T.height(x, z + e) - T.height(x, z - e)) / (2 * e));
    };
    const pines = [], leafs = [], palms = [], bushes = [], rocks = [], trunks = [];
    const sample = (count, maxTries, fn) => {
      let placed = 0, tries = 0;
      while (placed < count && tries < maxTries) {
        tries++;
        const x = (rng() * 2 - 1) * 1130, z = (rng() * 2 - 1) * 1130;
        const h = T.height(x, z);
        if (excl(x, z, h, T.nearestRoad(x, z, 4.5))) continue;
        if (fn(x, z, h) === false) continue;
        placed++;
      }
    };
    // pins : altitudes moyennes et hautes, plutôt au nord
    sample(1050, 36000, (x, z, h) => {
      if (h < 6 || h > 150) return false;
      if (slopeAt(x, z) > 1.15) return false;
      const bias = z < 80 ? 0.92 : 0.45;
      if (h < 22 && rng() > bias) return false;
      const s = 0.85 + rng() * 1.15, rot = rng() * TAU, tint = rng(), tint2 = rng();
      pines.push({ x, z, h, s, rot, tint, tint2 });
      trunks.push({ x, z, h, s, rot, kind: 0, w: 0.92 + rng() * 0.22 });
      return true;
    });
    // feuillus : basses terres et collines
    sample(560, 22000, (x, z, h) => {
      if (h < 1.2 || h > 78) return false;
      if (h > 40 && rng() < 0.5) return false;
      if (slopeAt(x, z) > 0.95) return false;
      const s = 0.8 + rng() * 0.8, rot = rng() * TAU, tint = rng(), tint2 = rng();
      leafs.push({ x, z, h, s, rot, tint, tint2 });
      trunks.push({ x, z, h, s, rot, kind: 1, w: 0.95 + rng() * 0.24 });
      return true;
    });
    // palmiers : bord de plage
    sample(105, 24000, (x, z, h) => {
      if (z < 415 || z > 672 || x < -460 || x > 510) return false;
      if (h < 0.6 || h > 5.6) return false;
      if (slopeAt(x, z) > 0.6) return false;
      const s = 0.8 + rng() * 0.55, rot = rng() * TAU;
      palms.push({ x, z, h, s, rot, lean: (rng() - 0.5) * 0.12, tint: rng() });
      return true;
    });
    // buissons
    sample(820, 16000, (x, z, h) => {
      if (h < 1.0 || h > 128) return false;
      if (slopeAt(x, z) > 1.3) return false;
      const s = 0.7 + rng() * 1.0;
      bushes.push({ x, z, h, s, rot: rng() * TAU, tint: rng(), tint2: rng() });
      return true;
    });
    // rochers
    sample(460, 9000, (x, z, h) => {
      if (h < 0.4 || h > 165) return false;
      const s = 0.5 + rng() * 1.7;
      rocks.push({ x, z, h, s, sy: 0.55 + rng() * 0.6, rot: rng() * TAU, tilt: (rng() - 0.5) * 0.6, tint: rng() });
      return true;
    });

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const IM = (geo, mat, count, cast = true) => {
      const im = new THREE.InstancedMesh(geo, mat, count);
      im.castShadow = cast;
      this.scene.add(im);
      return im;
    };

    // ---- troncs (pins + feuillus) : posés sur le sol visible, rotation définie ----
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.46, 6.8, 7, 2).translate(0, 3.4, 0);
    const trunkIM = IM(trunkGeo, m.trunk, trunks.length);
    trunks.forEach((t, i) => {
      dummy.position.set(t.x, t.h - 0.3 * t.s, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s * t.w, t.s * (t.kind === 0 ? 1.0 : 0.9), t.s * t.w);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);
    });
    trunkIM.instanceMatrix.needsUpdate = true;
    trunkIM.computeBoundingSphere();

    // ---- pins : 6 étages de branches irrégulières ----
    const pineTiers = [
      [2.95, 4.5, 4.55], [2.5, 4.0, 6.75], [2.05, 3.5, 8.75],
      [1.6, 3.0, 10.5], [1.15, 2.6, 12.0], [0.64, 2.1, 13.3],
    ];
    const pineParts = pineTiers.map(([rad, hh, cy]) => {
      const g = new THREE.ConeGeometry(rad, hh, 9, 1, false);
      g.translate(0, cy, 0);
      return organic(g, rad * 0.26);
    });
    const pineGeo = paintAO(mergeGeometries(pineParts, false), 2.2, 14.4, 0.42, 1.0);
    const pineIM = IM(pineGeo, m.pine, pines.length);
    pines.forEach((p, i) => {
      dummy.position.set(p.x, p.h - 0.3 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.s, p.s * (0.9 + p.tint2 * 0.25), p.s);
      dummy.updateMatrix();
      pineIM.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.31 + p.tint * 0.10, 0.34 + p.tint2 * 0.14, 0.25 + p.tint * 0.10, THREE.SRGBColorSpace);
      pineIM.setColorAt(i, col);
    });
    pineIM.instanceMatrix.needsUpdate = true;
    pineIM.instanceColor.needsUpdate = true;
    pineIM.computeBoundingSphere();

    // ---- feuillus : houppier en plusieurs masses arrondies ----
    const leafBlobs = [
      [0, 7.0, 0, 3.05, 0.86], [2.1, 6.15, 0.5, 2.3, 0.82], [-2.0, 6.4, -0.6, 2.15, 0.84],
      [0.5, 8.3, 0.4, 1.95, 0.82], [0.15, 6.2, 2.1, 1.78, 0.8], [-0.4, 5.8, -1.95, 1.72, 0.8],
    ];
    const leafParts = leafBlobs.map(([x, y, z, r, sy]) => {
      const g = new THREE.SphereGeometry(r, 8, 5);
      g.scale(1, sy, 1); g.translate(x, y, z);
      return organic(g, r * 0.34);
    });
    const leafGeo = paintAO(mergeGeometries(leafParts, false), 4.0, 10.4, 0.38, 1.0);
    const leafIM = IM(leafGeo, m.leaf, leafs.length);
    leafs.forEach((p, i) => {
      dummy.position.set(p.x, p.h - 0.3 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.s, p.s * (0.9 + p.tint2 * 0.28), p.s);
      dummy.updateMatrix();
      leafIM.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.22 + p.tint * 0.11, 0.42 + p.tint2 * 0.16, 0.28 + p.tint * 0.11, THREE.SRGBColorSpace);
      leafIM.setColorAt(i, col);
    });
    leafIM.instanceMatrix.needsUpdate = true;
    leafIM.instanceColor.needsUpdate = true;
    leafIM.computeBoundingSphere();

    // ---- palmiers : tronc courbé + palmes retombantes peintes ----
    const palmGeo = this._buildPalmGeo();
    const palmIM = IM(palmGeo, m.palm, palms.length);
    palms.forEach((p, i) => {
      dummy.position.set(p.x, p.h - 0.2 * p.s, p.z);
      dummy.rotation.set(p.lean, p.rot, p.lean * 0.7);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      palmIM.setMatrixAt(i, dummy.matrix);
    });
    palmIM.instanceMatrix.needsUpdate = true;
    palmIM.computeBoundingSphere();

    // ---- buissons ----
    const bushBlobs = [[0, 0.72, 0, 1.05, 0.8], [0.78, 0.5, 0.32, 0.78, 0.8], [-0.62, 0.46, -0.3, 0.7, 0.8]];
    const bushParts = bushBlobs.map(([x, y, z, r, sy]) => {
      const g = new THREE.SphereGeometry(r, 7, 4);
      g.scale(1, sy, 1); g.translate(x, y, z);
      return organic(g, r * 0.38);
    });
    const bushGeo = paintAO(mergeGeometries(bushParts, false), 0.05, 1.6, 0.46, 1.0);
    const bushIM = IM(bushGeo, m.bush, bushes.length, false);
    bushes.forEach((p, i) => {
      dummy.position.set(p.x, p.h - 0.14 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.s, p.s * 0.9, p.s);
      dummy.updateMatrix();
      bushIM.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.21 + p.tint * 0.12, 0.4 + p.tint2 * 0.16, 0.27 + p.tint * 0.1, THREE.SRGBColorSpace);
      bushIM.setColorAt(i, col);
    });
    bushIM.instanceMatrix.needsUpdate = true;
    bushIM.instanceColor.needsUpdate = true;
    bushIM.computeBoundingSphere();

    // ---- rochers ----
    const rockGeo = organic(new THREE.DodecahedronGeometry(1, 0), 0.32);
    const rockIM = IM(rockGeo, m.rock, rocks.length);
    rockIM.receiveShadow = true;
    rocks.forEach((p, i) => {
      dummy.position.set(p.x, p.h + 0.06 * p.s, p.z);
      dummy.rotation.set(p.tilt, p.rot, p.tilt * 0.5);
      dummy.scale.set(p.s, p.s * p.sy, p.s * (0.8 + p.tint * 0.4));
      dummy.updateMatrix();
      rockIM.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.09, 0.04 + p.tint * 0.05, 0.42 + p.tint * 0.16, THREE.SRGBColorSpace);
      rockIM.setColorAt(i, col);
    });
    rockIM.instanceMatrix.needsUpdate = true;
    rockIM.instanceColor.needsUpdate = true;
    rockIM.computeBoundingSphere();

    this.treeCounts = { pines: pines.length, leafs: leafs.length, palms: palms.length, bushes: bushes.length, rocks: rocks.length };
  }

  /* Palmier : tronc courbé, palmes en arc retombantes et noix de coco (couleurs peintes). */
  _buildPalmGeo() {
    const parts = [];
    const cBase = lin('#8a6a44'), cDark = lin('#5a4126'), cNut = lin('#4a3018');
    const leafA = lin('#3d7628'), leafB = lin('#82a845');
    const BEND = 0.9, H = 8.4;
    const prep = (g) => {
      const out = g.index ? g.toNonIndexed() : g;
      if (out.attributes.uv) out.deleteAttribute('uv');
      return out;
    };
    // tronc : 8 anneaux, rayon qui s'affine, arc vers +x
    {
      const trunk = new THREE.CylinderGeometry(0.2, 0.37, H, 8, 8, true);
      trunk.translate(0, H / 2, 0);
      const pos = trunk.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), t = clamp(y / H, 0, 1);
        pos.setX(i, pos.getX(i) + BEND * t * t);
        const band = 0.82 + 0.18 * Math.sin(y * 4.6);
        cols[i * 3] = lerp(cDark[0], cBase[0], 0.4 + 0.6 * t) * band;
        cols[i * 3 + 1] = lerp(cDark[1], cBase[1], 0.4 + 0.6 * t) * band;
        cols[i * 3 + 2] = lerp(cDark[2], cBase[2], 0.4 + 0.6 * t) * band;
      }
      trunk.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      trunk.computeVertexNormals();
      parts.push(prep(trunk));
    }
    // palmes
    const topX = BEND, topY = H - 0.1;
    const NF = 11;
    for (let k = 0; k < NF; k++) {
      const a = (k / NF) * TAU + (hash3f(k, 1, 2, 3) - 0.5) * 0.28;
      const len = 4.2 + hash3f(k, 2, 3, 4) * 1.1;
      const droop = 1.9 + hash3f(k, 3, 4, 5) * 1.0;
      const lift = 0.8 + hash3f(k, 4, 5, 6) * 0.5;
      const SEG = 4;
      const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
      const curve = [];
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        curve.push({
          x: topX + dx * len * t,
          y: topY + lift * t * 1.6 - droop * t * t * 1.75,
          z: dz * len * t,
          w: Math.pow(Math.sin(Math.min(1, t * 1.04) * Math.PI), 0.65) * 0.52 + 0.035,
        });
      }
      const posArr = [], colArr = [];
      const cc = (t) => [lerp(leafA[0], leafB[0], t), lerp(leafA[1], leafB[1], t), lerp(leafA[2], leafB[2], t)];
      for (let i = 0; i < SEG; i++) {
        const p0 = curve[i], p1 = curve[i + 1];
        const l0 = [p0.x + sx * p0.w, p0.y - p0.w * 0.34, p0.z + sz * p0.w];
        const r0 = [p0.x - sx * p0.w, p0.y - p0.w * 0.34, p0.z - sz * p0.w];
        const l1 = [p1.x + sx * p1.w, p1.y - p1.w * 0.34, p1.z + sz * p1.w];
        const r1 = [p1.x - sx * p1.w, p1.y - p1.w * 0.34, p1.z - sz * p1.w];
        const c0 = cc(i / SEG), c1 = cc((i + 1) / SEG);
        const tri = [l0, r0, l1, r0, r1, l1];
        const cs = [c0, c0, c1, c0, c1, c1];
        for (let j = 0; j < 6; j++) {
          posArr.push(tri[j][0], tri[j][1], tri[j][2]);
          const g = j === 0 || j === 2 || j === 5 ? 1.1 : 0.88;
          colArr.push(cs[j][0] * g, cs[j][1] * g, cs[j][2] * g);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
      g.computeVertexNormals();
      parts.push(g);
    }
    // noix de coco et cœur du palmier
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3 + 0.4;
      const nut = paint(new THREE.SphereGeometry(0.2, 6, 4).translate(topX + Math.cos(a) * 0.34, topY - 0.38, Math.sin(a) * 0.34), cNut[0], cNut[1], cNut[2]);
      parts.push(prep(nut));
    }
    const core = paint(new THREE.SphereGeometry(0.34, 6, 4).translate(topX, topY - 0.05, 0), leafA[0], leafA[1], leafA[2]);
    parts.push(prep(core));
    const merged = mergeGeometries(parts, false);
    merged.computeBoundingSphere();
    return merged;
  }

  /* ------------------------------------------------------------------ */
  /* Oiseaux                                                             */
  /* ------------------------------------------------------------------ */
  _buildBirds() {
    const m = this.mats;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.5, -1.3, 0.18, -0.2, 0, 0, -0.15,
      0, 0, 0.5, 0, 0, -0.15, 1.3, 0.18, -0.2,
    ], 3));
    geo.computeVertexNormals();
    const N = 42;
    const im = new THREE.InstancedMesh(geo, m.bird, N);
    im.frustumCulled = false;
    this._dyn(im);
    this.scene.add(im);
    const rng = lcg(5150);
    const anchors = [
      { x: 230, z: -760, y: 178, r: 130 }, { x: 0, z: 560, y: 38, r: 150 },
      { x: -530, z: -540, y: 55, r: 120 }, { x: 620, z: -226, y: 82, r: 120 },
      { x: -900, z: 140, y: 62, r: 110 }, { x: 0, z: 0, y: 95, r: 190 },
    ];
    const birds = [];
    for (let i = 0; i < N; i++) {
      const a = anchors[i % anchors.length];
      birds.push({
        a, ph: rng() * TAU, sp: (0.18 + rng() * 0.14) * (rng() > 0.5 ? 1 : -1),
        rad: a.r * (0.45 + rng() * 0.6), yo: (rng() - 0.5) * 26, flap: rng() * TAU, s: 2.0 + rng() * 1.6,
      });
    }
    const dummy = new THREE.Object3D();
    this.updaters.push((dt, t) => {
      for (let i = 0; i < N; i++) {
        const b = birds[i];
        const ang = b.ph + t * b.sp;
        dummy.position.set(b.a.x + Math.cos(ang) * b.rad, b.a.y + b.yo + Math.sin(t * 0.6 + b.ph) * 5, b.a.z + Math.sin(ang) * b.rad);
        dummy.rotation.set(0, -ang + (b.sp > 0 ? 0 : Math.PI), Math.sin(t * 5 + b.flap) * 0.35);
        dummy.scale.set(b.s, b.s, b.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Panneaux routiers                                                   */
  /* ------------------------------------------------------------------ */
  _buildSigns() {
    const T = this.terrain, m = this.mats;
    const defs = [
      { x: 340, z: 14, rot: -Math.PI / 2, text: 'MONT NOVA', color: '#fff3d6', bg: '#1d3b2a', sub: 'OBSERVATOIRE · RALLYE · 3 KM' },
      { x: 342, z: -344, rot: -Math.PI / 2 - 0.5, text: 'LAC MIROIR', color: '#e6f6ff', bg: '#123a52', sub: 'VILLAGE · 1,5 KM' },
      { x: -340, z: 16, rot: Math.PI / 2, text: 'CAP DU PHARE', color: '#fff3d6', bg: '#5a1a1a', sub: 'PHARE DE NOVA · 1 KM' },
      { x: -556, z: 44, rot: 0.35, text: 'PLAGE DE NOVA', color: '#fff6dd', bg: '#1b4c6b', sub: 'JETÉE · 1,6 KM' },
      { x: 520, z: -286, rot: -0.75, text: 'PARC ÉOLIEN', color: '#eafcff', bg: '#1c4a44', sub: '6 ÉOLIENNES · POINT DE VUE' },
    ];
    const wood = [];
    for (const d of defs) {
      const y = T.height(d.x, d.z);
      for (const s of [-1, 1]) wood.push(box(0.2, 3.4, 0.2, d.x + Math.cos(d.rot) * s * 2.6, y + 1.7, d.z - Math.sin(d.rot) * s * 2.6));
      wood.push(box(6.2, 0.16, 0.14, d.x, y + 3.3, d.z).rotateY(d.rot));
      wood.push(box(6.2, 0.16, 0.14, d.x, y + 1.4, d.z).rotateY(d.rot));
      const mat = this.city.getSignMaterial(d.text, d.color, d.bg, d.sub);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.15), mat);
      p.position.set(d.x + Math.sin(d.rot) * 0.12, y + 2.85, d.z + Math.cos(d.rot) * 0.12);
      p.rotation.y = d.rot;
      this.scene.add(p);
      const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.35, 0.16), this.mats.woodDark);
      back.position.set(d.x, y + 2.85, d.z);
      back.rotation.y = d.rot;
      back.castShadow = true;
      this.scene.add(back);
    }
    this._addMesh(wood, m.wood, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Feux de camp                                                        */
  /* ------------------------------------------------------------------ */
  _buildCampfires() {
    const T = this.terrain, m = this.mats;
    const spots = [[-472, -446], [176, 520], [392, 36], [-20, 590]];
    const ringB = [], logB = [];
    for (const [x, z] of spots) {
      if (T.nearestRoad(x, z, 2)) continue;
      const y = T.height(x, z);
      for (let k = 0; k < 9; k++) {
        const a = k * TAU / 9;
        const g = new THREE.DodecahedronGeometry(0.24, 0);
        g.scale(1, 0.7, 1); g.rotateY(a); g.translate(x + Math.cos(a) * 0.85, y + 0.12, z + Math.sin(a) * 0.85);
        ringB.push(g);
      }
      for (let k = 0; k < 3; k++) {
        const lg = new THREE.CylinderGeometry(0.09, 0.11, 1.25, 6);
        lg.rotateZ(Math.PI / 2 - 0.25); lg.rotateY(k * TAU / 3); lg.translate(x, y + 0.28, z);
        logB.push(lg);
      }
      // flammes animées
      const fg = new THREE.Group();
      fg.position.set(x, y + 0.25, z);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.0, 7), m.flame);
      fl.position.y = 0.5;
      fg.add(fl);
      const fl2 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), m.flame);
      fl2.position.set(0.16, 0.42, 0.08);
      fg.add(fl2);
      this._dyn(fg);
      this.scene.add(fg);
      const ph = x * 0.3 + z * 0.17;
      this.updaters.push((dt, t) => {
        const s = 0.82 + 0.22 * Math.sin(t * 13 + ph) + 0.1 * Math.sin(t * 23 + ph * 2);
        fg.scale.set(0.9 + 0.15 * Math.sin(t * 9 + ph), s, 0.9 + 0.15 * Math.cos(t * 11 + ph));
        fl.rotation.y = t * 1.5;
        fl2.rotation.y = -t * 2.1;
      });
    }
    this._addMesh(ringB, m.stone, true, true);
    this._addMesh(logB, m.log, true, false);
  }

  /* ------------------------------------------------------------------ */
  /* Requêtes & mise à jour                                              */
  /* ------------------------------------------------------------------ */
  height(x, z) { return this.terrain.height(x, z); }
  onRoad(x, z) { return this.terrain.onRoad(x, z); }

  zone(x, z) {
    const T = this.terrain, W = WORLD;
    if (T.onPier(x, z)) return 'JETÉE DE NOVA';
    if (T.onRoad(x, z)) {
      const nr = T.nearestRoad(x, z);
      const name = nr && T.roads[nr.road] ? T.roads[nr.road].name : '';
      if (name === 'mont') return 'ROUTE DU MONT NOVA';
      if (name === 'lac' || name === 'debarcadere') return 'LAC MIROIR';
      if (name === 'phare') return 'ROUTE DU PHARE';
      if (name === 'plage') return 'PISTE DE LA PLAGE';
      if (name === 'eolienne') return 'PISTE DES ÉOLIENNES';
      if (name === 'lacs') return 'ROUTE DES LACS';
    }
    if (Math.hypot(x - W.OBSERVATORY.x, z - W.OBSERVATORY.z) < 42) return 'OBSERVATOIRE';
    if (Math.hypot(x - W.SUMMIT.x, z - W.SUMMIT.z) < 120) return 'MONT NOVA';
    if (Math.hypot(x - W.LAKE.x, z - W.LAKE.z) < 230) return 'LAC MIROIR';
    if (Math.hypot(x - W.VILLAGE.x, z - W.VILLAGE.z) < 62) return 'VILLAGE DU LAC';
    if (Math.hypot(x - W.LIGHTHOUSE.x, z - W.LIGHTHOUSE.z) < 100) return 'CAP DU PHARE';
    if (Math.hypot(x - W.WIND.x, z - W.WIND.z) < 115) return 'PARC ÉOLIEN';
    if (Math.hypot(x - W.RALLY.x, z - W.RALLY.z) < 42) return 'DÉPART DU RALLYE';
    if (z > 400 && z < 680 && x > -430 && x < 500) return 'PLAGE DE NOVA';
    if (z < -560 && Math.abs(x) < 560) return 'MONTS DU NORD';
    if (x > 560) return 'MONTS DE L’EST';
    if (x < -700) return 'CÔTES SAUVAGES';
    if (z > 320) return 'CAMPAGNE SUD';
    return 'CAMPAGNE DE NOVA';
  }

  update(dt, night) {
    this.t += dt;
    const t = this.t;
    for (let i = 0; i < this.updaters.length; i++) this.updaters[i](dt, t, night);
    const m = this.mats;
    m.win.emissiveIntensity = 0.25 + night * 2.6;
    m.lampGlow.color.setRGB(1.0, 0.9, 0.72).multiplyScalar(0.5 + night * 1.8);
    if (this.lighthouseGlow) this.lighthouseGlow.emissiveIntensity = 0.35 + night * 3.0;
    this.beamMat.opacity = 0.03 + night * 0.22;
    m.flame.color.setRGB(1.0, 0.52 + 0.12 * Math.sin(t * 11), 0.16).multiplyScalar(1.5 + 0.45 * Math.sin(t * 17));
    m.water.color.setRGB(0.10 + 0.03 * (1 - night), 0.34 + 0.06 * (1 - night), 0.52 + 0.08 * (1 - night));
  }
}
