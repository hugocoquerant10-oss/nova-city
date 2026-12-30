/* NOVA CITY — relief de l'île, routes de campagne et repères.
   Calcul pur (sans Three.js) : utilisé par nature.js et par city.js. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/* ------------------------------------------------------------------ */
/* Repères du monde                                                    */
/* ------------------------------------------------------------------ */

export const WORLD = {
  EXT: 1200,
  BASE_R: 1020,
  CITY_HALF: 330,
  LAKE: { x: -540, z: -560, r: 118, y: 12 },
  SUMMIT: { x: 230, z: -800, y: 158 },
  PARKING: { x: 230, z: -748, y: 138 },
  LIGHTHOUSE: { x: -915, z: 140, y: 28 },
  VILLAGE: { x: -452, z: -432 },
  WIND: { x: 622, z: -226 },
  PIER: { x: 36, z: 655, len: 120, halfW: 2.7, deckY: 2.2 },
  RALLY: { x: 370, z: 24 },
  OBSERVATORY: { x: 242, z: -750 },
  BIG_ROCK: { x: 0, z: 0 },
};

const PEAKS = [
  { x: 230, z: -800, h: 172, r: 360, p: 1.35 },   // Mont Nova (observatoire)
  { x: -150, z: -890, h: 238, r: 310, p: 1.3 },   // Pic des Aigles
  { x: 770, z: -560, h: 118, r: 250, p: 1.3 },    // Monts de l'Est
  { x: -884, z: -330, h: 96, r: 220, p: 1.3 },
  { x: 860, z: -160, h: 78, r: 200, p: 1.3 },
  { x: -930, z: 150, h: 40, r: 190, p: 1.3 },     // Cap du phare
  { x: 628, z: -224, h: 34, r: 200, p: 1.3 },     // Colline des éoliennes
  { x: 780, z: 490, h: 44, r: 190, p: 1.3 },
  { x: -760, z: 520, h: 46, r: 185, p: 1.3 },
];

/* ------------------------------------------------------------------ */
/* Bruit déterministe                                                  */
/* ------------------------------------------------------------------ */

function hash2(ix, iz) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, n = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f + i * 17.13, z * f - i * 9.7);
    n += a; f *= 2.03; a *= 0.5;
  }
  return s / n;
}
function ridged(x, z, oct = 3) {
  let s = 0, a = 0.5, n = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(vnoise(x * f + i * 5.7, z * f + i * 12.3) * 2 - 1);
    s += a * v * v; n += a; f *= 2.07; a *= 0.5;
  }
  return s / n;
}

/* ------------------------------------------------------------------ */
/* Forme de l'île                                                      */
/* ------------------------------------------------------------------ */

export function islandRadius(theta) {
  let R = WORLD.BASE_R
    + 62 * Math.sin(theta * 2 + 0.4)
    + 40 * Math.sin(theta * 3 - 1.1)
    + 26 * Math.sin(theta * 5 + 2.0);
  // grande plage au sud (theta ~ +pi/2)
  const ds = angDiff(theta, Math.PI / 2);
  R -= 215 * Math.exp(-(ds * ds) / (0.62 * 0.62));
  // cap du phare à l'ouest (theta ~ pi)
  const dw = angDiff(theta, Math.PI);
  R += 40 * Math.exp(-(dw * dw) / (0.22 * 0.22));
  return R;
}

/* Hauteur naturelle, sans routes ni bord de ville. */
export function rawHeight(x, z) {
  // 1. vallée douce autour de la ville
  let h = 1.25 + (fbm(x * 0.0052 + 3.1, z * 0.0052 + 9.4, 3) - 0.42) * 2.6;

  // 2. collines boisées hors de la ville
  const dBox = Math.max(Math.abs(x), Math.abs(z));
  const hillMask = smoothstep(360, 560, dBox);
  const southFlat = smoothstep(350, 470, z) * (1 - smoothstep(540, 680, z));
  // collines estompées autour du sommet du Mont Nova (accès propre à l'observatoire)
  const summitMask = smoothstep(95, 200, Math.hypot(x - WORLD.SUMMIT.x, z - WORLD.SUMMIT.z));
  const hillAmp = hillMask * (1 - 0.92 * southFlat) * summitMask;
  h += hillAmp * (2.5 + 23 * Math.pow(fbm(x * 0.0075 + 21.3, z * 0.0075 - 4.7, 4), 1.6));

  // 3. montagnes
  let mt = 0;
  for (let i = 0; i < PEAKS.length; i++) {
    const pk = PEAKS[i];
    const dx = x - pk.x, dz = z - pk.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= pk.r * pk.r) continue;
    const t = 1 - Math.sqrt(d2) / pk.r;
    mt += pk.h * Math.pow(t, pk.p);
  }
  if (mt > 0) {
    // crête ondulée, lissée au sommet du Mont Nova pour un accès propre à l'observatoire
    const ds = Math.hypot(x - WORLD.SUMMIT.x, z - WORLD.SUMMIT.z);
    const amp = 0.2 * smoothstep(60, 150, ds);
    const ridge = 1 + (ridged(x * 0.011 + 5.2, z * 0.011 + 1.3, 3) - 0.5) * amp;
    h += mt * ridge;
  }

  // 4. lac perché (Lac Miroir)
  {
    const dl = Math.hypot(x - WORLD.LAKE.x, z - WORLD.LAKE.z);
    if (dl < 230) {
      const basinW = smoothstep(160, 112, dl);
      const floor = WORLD.LAKE.y - 3.4 + Math.pow(Math.min(dl, 130) / 118, 2) * 3.9;
      let hl = h * (1 - basinW) + Math.min(h, floor) * basinW;
      const rim = smoothstep(205, 135, dl) * (1 - smoothstep(132, 112, dl));
      hl = Math.max(hl, WORLD.LAKE.y + 0.9 + rim * 7 * (0.75 + 0.5 * vnoise(x * 0.02, z * 0.02)));
      h = hl;
    }
  }

  // 5. plateau du sommet (observatoire + parking)
  {
    const ds = Math.hypot(x - WORLD.SUMMIT.x, z - WORLD.SUMMIT.z);
    if (ds < 68) {
      const k = smoothstep(68, 34, ds);
      h = lerp(h, WORLD.SUMMIT.y, k);
    }
    // piste de parking : replat à 138 m au sud du sommet
    {
      const dp = Math.hypot((x - WORLD.PARKING.x) / 1.6, z - WORLD.PARKING.z);
      if (dp < 36) {
        const kp = smoothstep(36, 14, dp);
        h = lerp(h, 138, kp);
      }
    }
  }

  // 6. plateau du phare
  {
    const dlh = Math.hypot(x - WORLD.LIGHTHOUSE.x, z - WORLD.LIGHTHOUSE.z);
    if (dlh < 78) {
      const k = smoothstep(78, 22, dlh);
      h = lerp(h, WORLD.LIGHTHOUSE.y, k);
    }
  }

  // 7. côte : plage douce au sud, côte plus raide ailleurs
  {
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const R = islandRadius(ang);
    const south = Math.max(0, Math.cos(ang - Math.PI / 2));
    const CW = 70 + 150 * south;
    const coast = 1 - smoothstep(R - CW, R - 6, r);
    h = h * coast - (1 - coast) * 10;
  }

  // 8. emprise de la ville : le terrain passe sous la ville
  {
    const k = smoothstep(329, 348, dBox);
    h = lerp(-0.18, h, k);
  }
  return h;
}

/* ------------------------------------------------------------------ */
/* Routes de campagne                                                  */
/* ------------------------------------------------------------------ */

function catmull(controls, step = 5.5, closed = false) {
  const pts = [];
  const n = controls.length;
  const get = (i) => {
    if (closed) return controls[((i % n) + n) % n];
    return controls[clamp(i, 0, n - 1)];
  };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const sub = Math.max(2, Math.ceil(segLen / step));
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push([x, z]);
    }
  }
  if (!closed) pts.push([controls[n - 1][0], controls[n - 1][1]]);
  return pts;
}

function montControls() {
  const S = WORLD.SUMMIT, P = WORLD.PARKING;
  const pts = [
    [312, 0], [330, 0], [368, -18], [405, -72], [440, -145], [470, -225],
    [490, -310], [506, -460], [524, -520], [542, -565], [548, -598], [538, -622],
    [518, -624], [498, -608],
  ];
  // Serpentin régulier sur le flanc sud-est : 10 traversées en courbe de niveau
  // (rayon 330 m → 72 m) reliées par 10 lacets arrondis (rayon 12,9 m),
  // puis une courte approche sur le replat du parking de l'observatoire.
  const W = 105, FULL = 10, D_REF = 208, V_TOP = 122, V_BOT = -136;
  const thetaC = 0.62 + W / D_REF;
  const dv = (V_TOP - V_BOT) / FULL, rho = dv / 2;
  const polar = (u, v) => {
    const d = D_REF + v, th = thetaC + u / D_REF;
    return [S.x + Math.cos(th) * d, S.z + Math.sin(th) * d];
  };
  let arcEnd = null;
  for (let k = 0; k < FULL; k++) {
    const v = V_TOP - k * dv;
    const s = k % 2 === 0 ? 1 : -1;
    const uA = k === 0 ? -W : -s * W, uB = s * W;
    const sub = 6;
    for (let i = k === 0 ? 0 : 1; i <= sub; i++) pts.push(polar(lerp(uA, uB, i / sub), v));
    // lacet demi-circulaire à l'extérieur de la traversée
    const vc = v - rho, steps = 5;
    for (let i = 1; i <= steps; i++) {
      const a = Math.PI / 2 - (i / steps) * Math.PI;
      const q = polar(uB + s * rho * Math.cos(a), vc + rho * Math.sin(a));
      pts.push(q);
      if (k === FULL - 1) arcEnd = q;
    }
  }
  // approche finale : courbe de Bézier depuis la sortie du dernier lacet
  if (arcEnd) {
    const A = arcEnd, C = [A[0] - 7.3, -748], E = [P.x, P.z];
    for (const t of [0.3, 0.6, 0.85]) {
      const u = 1 - t;
      pts.push([u * u * A[0] + 2 * u * t * C[0] + t * t * E[0], u * u * A[1] + 2 * u * t * C[1] + t * t * E[1]]);
    }
    pts.push(E);
  } else pts.push([P.x, P.z]);
  return pts;
}

/* Arrondit une polyligne (moyenne locale) pour supprimer les cassures. */
function smoothSamples(raw, closed = false, passes = 2) {
  let pts = raw.map(([x, z]) => [x, z]);
  const n = pts.length;
  for (let p = 0; p < passes; p++) {
    const next = pts.map((q) => [q[0], q[1]]);
    const i0 = closed ? 0 : 1, i1 = closed ? n : n - 1;
    for (let i = i0; i < i1; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      next[i][0] = (a[0] + b[0] * 2 + c[0]) / 4;
      next[i][1] = (a[1] + b[1] * 2 + c[1]) / 4;
    }
    pts = next;
  }
  return pts;
}

function lakeLoopControls() {
  const L = WORLD.LAKE;
  const pts = [];
  // boucle autour du lac (rayon 174), passe au village (côté sud-est)
  const r = 172;
  const a0 = 0.95;
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const a = a0 + (i / steps) * Math.PI * 2;
    pts.push([L.x + Math.cos(a) * r, L.z + Math.sin(a) * r]);
  }
  return pts;
}

function buildRoadDefs() {
  const loop = lakeLoopControls();
  const village = WORLD.VILLAGE;
  const lacs = [
    [312, -330], [330, -330], [362, -345], [380, -395], [356, -445], [300, -478],
    [215, -494], [130, -492], [50, -474], [-30, -456], [-110, -462], [-190, -482],
    [-270, -492], [-342, -478], [-402, -462], [-438, -446], [village.x, village.z],
  ];

  const phare = [
    [-312, 0], [-330, 0], [-378, 12], [-450, 36], [-525, 55], [-612, 42], [-700, 12],
    [-780, -4], [-846, 28], [-886, 86], [-904, 124], [-908, 150],
  ];

  // piste en terre : du bord de la route du phare jusqu'à la plage puis vers l'est
  const plage = [
    [-566, 62], [-584, 130], [-566, 205], [-540, 280], [-508, 350], [-466, 405],
    [-404, 440], [-330, 466], [-240, 476], [-140, 468], [-40, 480], [60, 492],
    [160, 486], [260, 494], [350, 512], [424, 534], [474, 572], [478, 616],
  ];

  // piste en terre : accès au parc éolien
  const eolienne = [
    [505, -300], [534, -272], [572, -248], [610, -232], [648, -224], [660, -196], [640, -170], [606, -182], [580, -210],
  ];

  // petite piste : du village au bord du lac (débarcadère)
  const debarcadere = [
    [village.x, village.z], [-460, -446], [-474, -458], [-486, -470], [-494, -480],
  ];

  return [
    { name: 'mont', paved: true, hw: 4.4, shoulder: 3.2, grade: 0.2, samples: catmull(montControls(), 5.5) },
    { name: 'lacs', paved: true, hw: 4.2, shoulder: 4, grade: 0.11, samples: catmull(lacs, 5.5) },
    { name: 'lac', paved: true, hw: 4.0, shoulder: 4, grade: 0.12, closed: true, samples: catmull(loop, 5.5, true) },
    { name: 'phare', paved: true, hw: 4.2, shoulder: 4, grade: 0.11, samples: catmull(phare, 5.5) },
    { name: 'plage', paved: false, hw: 3.3, shoulder: 1.2, grade: 0.12, samples: catmull(plage, 5.5) },
    { name: 'eolienne', paved: false, hw: 3.0, shoulder: 1.2, grade: 0.14, samples: catmull(eolienne, 5.0) },
    { name: 'debarcadere', paved: false, hw: 2.7, shoulder: 1.2, grade: 0.14, samples: catmull(debarcadere, 4.5) },
  ];
}

/* ------------------------------------------------------------------ */
/* Terrain complet (relief + routes)                                   */
/* ------------------------------------------------------------------ */

export function createTerrain() {
  const roads = [];
  const grid = new Map();
  const CELL = 28;

  const cellKey = (cx, cz) => cx * 4096 + cz;

  function buildRoad(def) {
    const raw = smoothSamples(def.samples, !!def.closed, 3);
    const n = raw.length;
    const pts = raw.map(([x, z]) => ({ x, z, h: 0, d: 0 }));

    // longueurs cumulées
    for (let i = 1; i < n; i++) pts[i].d = pts[i - 1].d + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const totalLen = pts[n - 1].d;
    // hauteurs brutes
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      p.h = rawHeight(p.x, p.z);
      const dBox = Math.max(Math.abs(p.x), Math.abs(p.z));
      if (dBox <= 334) p.h = 0.05;
      else if (dBox < 372) p.h = lerp(0.05, p.h, smoothstep(334, 372, dBox));
    }

    const closed = !!def.closed;
    const idx = (i) => (closed ? ((i % n) + n) % n : clamp(i, 0, n - 1));
    const segLen = (i) => {
      // distance entre le point i et le point suivant (boucle : dernier -> premier)
      if (i + 1 < n) return pts[i + 1].d - pts[i].d;
      return closed ? Math.hypot(pts[0].x - pts[n - 1].x, pts[0].z - pts[n - 1].z) : 0;
    };

    // lissage du profil (moyenne glissante)
    const smoothProf = (passes, radius) => {
      for (let pass = 0; pass < passes; pass++) {
        const src = pts.map((p) => p.h);
        for (let i = 0; i < n; i++) {
          let s = 0, w = 0;
          for (let k = -radius; k <= radius; k++) {
            const ww = 1 - Math.abs(k) / (radius + 1);
            s += src[idx(i + k)] * ww; w += ww;
          }
          pts[i].h = s / w;
        }
      }
    };
    smoothProf(3, 5);

    // pente maximale (dans les deux sens ; la boucle du lac est traitée en anneau)
    const stepAfter = (i) => (i + 1 < n ? pts[i + 1].d - pts[i].d : (closed ? totalLen + pts[0].d - pts[n - 1].d : Infinity));
    const limitGrade = (passes) => {
      for (let pass = 0; pass < passes; pass++) {
        const start = closed ? 0 : 1;
        for (let i = start; i < n; i++) {
          const prev = idx(i - 1);
          const ds = i === 0 ? totalLen + pts[0].d - pts[n - 1].d : pts[i].d - pts[i - 1].d;
          const maxD = def.grade * ds;
          const diff = pts[i].h - pts[prev].h;
          if (diff > maxD) pts[i].h = pts[prev].h + maxD;
          else if (diff < -maxD) pts[i].h = pts[prev].h - maxD;
        }
        for (let i = closed ? n - 1 : n - 2; i >= 0; i--) {
          const next = idx(i + 1);
          const ds = stepAfter(i);
          const maxD = def.grade * ds;
          const diff = pts[i].h - pts[next].h;
          if (diff > maxD) pts[i].h = pts[next].h + maxD;
          else if (diff < -maxD) pts[i].h = pts[next].h - maxD;
        }
      }
    };
    limitGrade(2);
    smoothProf(1, 2);
    // extrémités : la route reste au niveau de la ville
    if (!closed) for (let i = 0; i < n; i++) {
      const p = pts[i];
      const dBox = Math.max(Math.abs(p.x), Math.abs(p.z));
      if (dBox <= 334) p.h = 0.05;
      else if (dBox < 368) {
        const k = smoothstep(334, 368, dBox);
        p.h = lerp(0.05, p.h, k);
      }
    }
    // point d'arrivée posé sur le terrain (parking, village, impasse) : la pente
    // maximale remonte depuis la fin pour que le profil atteigne le bon niveau
    if (!closed) {
      const endH = rawHeight(pts[n - 1].x, pts[n - 1].z);
      const start = Math.max(1, n - 1 - Math.min(n - 1, 90));
      for (let pass = 0; pass < 3; pass++) {
        pts[n - 1].h = endH;
        for (let i = n - 2; i >= start; i--) {
          const minH = pts[i + 1].h - def.grade * (pts[i + 1].d - pts[i].d);
          if (pts[i].h < minH) pts[i].h = minH;
        }
        for (let i = start; i < n - 1; i++) {
          const maxH = pts[i].h + def.grade * (pts[i + 1].d - pts[i].d);
          if (pts[i + 1].h > maxH) pts[i + 1].h = maxH;
        }
        for (let i = start; i < n - 1; i++) pts[i].h = (pts[i - 1].h + pts[i].h * 2 + pts[i + 1].h) / 4;
      }
      pts[n - 1].h = endH;
    }
    // les pistes en terre creusent plus large pour rester dégagées du maillage
    return { ...def, carve: def.paved ? def.shoulder : 6.5, pts, length: pts[n - 1].d };
  }

  for (const def of buildRoadDefs()) roads.push(buildRoad(def));

  // grille spatiale des segments
  function insertSegments() {
    for (let ri = 0; ri < roads.length; ri++) {
      const road = roads[ri];
      const pts = road.pts;
      const count = road.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < count; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const pad = road.hw + road.carve + 2;
        const x0 = Math.floor((Math.min(a.x, b.x) - pad) / CELL), x1 = Math.floor((Math.max(a.x, b.x) + pad) / CELL);
        const z0 = Math.floor((Math.min(a.z, b.z) - pad) / CELL), z1 = Math.floor((Math.max(a.z, b.z) + pad) / CELL);
        const seg = { ax: a.x, az: a.z, ah: a.h, bx: b.x, bz: b.z, bh: b.h, hw: road.hw, shoulder: road.carve, paved: road.paved, road: ri, index: i };
        for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
          const key = cellKey(cx, cz);
          let list = grid.get(key);
          if (!list) { list = []; grid.set(key, list); }
          list.push(seg);
        }
      }
    }
  }
  insertSegments();

  function nearestRoad(x, z, maxExtra = 0) {
    const list = grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    let best = null, bestD = Infinity;
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const len2 = dx * dx + dz * dz || 1e-6;
      let t = ((x - s.ax) * dx + (z - s.az) * dz) / len2;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      const px = s.ax + dx * t, pz = s.az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      const limit = s.hw + s.shoulder + maxExtra;
      if (d > limit) continue;
      if (d < bestD) {
        bestD = d;
        best = { dist: d, h: lerp(s.ah, s.bh, t), hw: s.hw, shoulder: s.shoulder, paved: s.paved, road: s.road, t, seg: s, px, pz };
      }
    }
    return best;
  }

  function roadDistance(x, z) {
    const r = nearestRoad(x, z, 6);
    return r ? r.dist : Infinity;
  }

  function onRoad(x, z) {
    const r = nearestRoad(x, z);
    return !!(r && r.dist <= r.hw + 0.35);
  }

  const pier = WORLD.PIER;
  function onPier(x, z) {
    return Math.abs(x - pier.x) <= pier.halfW && z >= pier.z && z <= pier.z + pier.len;
  }

  /* ------------------------------------------------------------------ */
  /* Champ de hauteur rendu (même grille que le maillage du terrain)     */
  /* ------------------------------------------------------------------ */
  function analyticHeight(x, z) {
    let h = rawHeight(x, z);
    const dBox = Math.max(Math.abs(x), Math.abs(z));
    if (dBox <= 330) return h;
    const r = nearestRoad(x, z);
    if (r) {
      const k = 1 - smoothstep(r.hw + 0.6, r.hw + r.shoulder, r.dist);
      if (k > 0) h = lerp(h, r.h, k);
    }
    return h;
  }

  const FIELD = { n: 300, ext: WORLD.EXT, data: null };
  FIELD.size = FIELD.ext * 2;
  FIELD.seg = FIELD.size / FIELD.n;
  FIELD.S = FIELD.n + 1;
  FIELD.data = new Float32Array(FIELD.S * FIELD.S);
  for (let j = 0; j < FIELD.S; j++) {
    const z = -FIELD.ext + j * FIELD.seg;
    for (let i = 0; i < FIELD.S; i++) FIELD.data[j * FIELD.S + i] = analyticHeight(-FIELD.ext + i * FIELD.seg, z);
  }

  /* Hauteur exacte du maillage visible : interpolation sur les triangles du terrain. */
  function gridHeight(x, z) {
    const F = FIELD, N = F.n;
    const fx = (x + F.ext) / F.seg, fz = (z + F.ext) / F.seg;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0) ix = 0; else if (ix >= N) ix = N - 1;
    if (iz < 0) iz = 0; else if (iz >= N) iz = N - 1;
    const tx = clamp(fx - ix, 0, 1), tz = clamp(fz - iz, 0, 1);
    const S = F.S, d = F.data;
    const ha = d[iz * S + ix], hb = d[(iz + 1) * S + ix], hc = d[(iz + 1) * S + ix + 1], hd = d[iz * S + ix + 1];
    if (tx + tz <= 1) return ha + (hb - ha) * tz + (hd - ha) * tx;
    return hc + (hb - hc) * (1 - tx) + (hd - hc) * (1 - tz);
  }

  /* Hauteur du sol visible (routes, ponton) : le personnage et les véhicules
     restent toujours posés sur le maillage, quel que soit le relief. */
  function height(x, z) {
    if (onPier(x, z)) return pier.deckY;
    const inField = Math.abs(x) <= FIELD.ext && Math.abs(z) <= FIELD.ext;
    let h = inField ? gridHeight(x, z) : analyticHeight(x, z);
    const dBox = Math.max(Math.abs(x), Math.abs(z));
    if (dBox <= 330) return h;
    const r = nearestRoad(x, z);
    if (r) {
      // même règle que le tablier rendu : profil de la route, jamais sous le terrain
      const roadY = inField ? Math.max(r.h + 0.12, h + 0.065) : r.h + 0.12;
      const k = 1 - smoothstep(r.hw, r.hw + 1.3, r.dist);
      if (k > 0) h = lerp(h, roadY, k);
    }
    return h;
  }

  // points de contrôle du rallye (le long de la route du Mont Nova)
  const montRoad = roads.find((r) => r.name === 'mont');
  const rallyCheckpoints = [];
  {
    const fr = [0.1, 0.22, 0.34, 0.46, 0.57, 0.67, 0.77, 0.86, 0.94, 0.995];
    for (const f of fr) {
      const target = montRoad.length * f;
      let i = 1;
      while (i < montRoad.pts.length - 1 && montRoad.pts[i].d < target) i++;
      const a = montRoad.pts[i - 1], b = montRoad.pts[i];
      const t = (target - a.d) / Math.max(1e-6, b.d - a.d);
      rallyCheckpoints.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), h: lerp(a.h, b.h, t) });
    }
  }

  return {
    roads, height, rawHeight, gridHeight, analyticHeight, field: FIELD, onRoad, onPier, nearestRoad, roadDistance, rallyCheckpoints,
    montRoad, islandRadius, CELL,
  };
}

export { fbm, ridged, vnoise, smoothstep, lerp };
