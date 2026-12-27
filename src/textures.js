import * as THREE from 'three';

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  return c;
}

function canvasTexture(w, h, draw, opts = {}) {
  const { repeat = true, srgb = true, flipY = true } = opts;
  const t = new THREE.CanvasTexture(makeCanvas(w, h, draw));
  t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.flipY = flipY;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* Ground textures (haute résolution : 1024 px)                        */
/* ------------------------------------------------------------------ */

export function createAsphaltTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = makeRng(11);
    g.fillStyle = '#282b30';
    g.fillRect(0, 0, w, h);
    // gros grains d'agrégat (plusieurs tailles pour un rendu net de près)
    for (let i = 0; i < 42000; i++) {
      const s = r() * 3.4 + 0.5;
      const v = 22 + r() * 58;
      g.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.22 + r() * 0.38})`;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // gravillons clairs qui accrochent la lumière
    for (let i = 0; i < 2600; i++) {
      const v = 120 + r() * 70;
      g.fillStyle = `rgba(${v},${v + 3},${v + 8},${0.18 + r() * 0.25})`;
      const s = 1 + r() * 2.2;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // plaques de réparation plus sombres
    for (let i = 0; i < 7; i++) {
      const px = r() * w, py = r() * h;
      const pw = 60 + r() * 190, ph = 40 + r() * 130;
      g.fillStyle = `rgba(${16 + r() * 10},${17 + r() * 10},${20 + r() * 10},${0.34 + r() * 0.2})`;
      g.fillRect(px, py, pw, ph);
      g.strokeStyle = 'rgba(10,11,14,0.45)';
      g.lineWidth = 2 + r() * 2;
      g.strokeRect(px, py, pw, ph);
    }
    // fissures et lignes de goudron
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(10,11,14,${0.16 + r() * 0.22})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (r() - 0.5) * 110;
        y += (r() - 0.5) * 110;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // taches d'huile et d'usure
    for (let i = 0; i < 22; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 40 + r() * 150;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(${8 + r() * 16},${8 + r() * 14},${10 + r() * 14},0.26)`);
      grd.addColorStop(0.6, 'rgba(10,10,12,0.08)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createSidewalkTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = makeRng(22);
    g.fillStyle = '#9d9a92';
    g.fillRect(0, 0, w, h);
    // béton bouchardé
    for (let i = 0; i < 30000; i++) {
      const v = 108 + r() * 76;
      g.fillStyle = `rgba(${v},${v - 2},${v - 9},${0.16 + r() * 0.26})`;
      const s = r() * 3.6 + 0.5;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // petites dalles de bordure (4 x 4 sur le carreau)
    for (let fy = 0; fy < 4; fy++) {
      for (let fx = 0; fx < 4; fx++) {
        const x = fx * (w / 4), y = fy * (h / 4);
        const tint = (r() - 0.5) * 16;
        g.fillStyle = `rgba(${128 + tint},${125 + tint},${118 + tint},0.2)`;
        g.fillRect(x + 3, y + 3, w / 4 - 6, h / 4 - 6);
        // éclat clair en haut à gauche de chaque dalle
        g.fillStyle = 'rgba(255,252,244,0.06)';
        g.fillRect(x + 6, y + 6, w / 4 - 12, 5);
      }
    }
    // joints entre dalles
    g.strokeStyle = 'rgba(55,53,50,0.5)';
    g.lineWidth = 5;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
    // fissures fines
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = `rgba(52,48,42,${0.2 + r() * 0.2})`;
      g.lineWidth = 1.4;
      g.beginPath();
      let x = r() * w, y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); }
      g.stroke();
    }
    // taches d'humidité / salissures
    for (let i = 0; i < 20; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 30 + r() * 110;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(55,50,44,0.17)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createConcreteTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = makeRng(33);
    g.fillStyle = '#64686d';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = 68 + r() * 66;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.13 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, r() * 4.5 + 0.6, r() * 4.5 + 0.6);
    }
    // coulures verticales (béton exposé aux intempéries)
    for (let i = 0; i < 18; i++) {
      const x = r() * w;
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, 'rgba(20,22,25,0.08)');
      grd.addColorStop(0.5, 'rgba(20,22,25,0.16)');
      grd.addColorStop(1, 'rgba(20,22,25,0.04)');
      g.fillStyle = grd;
      g.fillRect(x, r() * h * 0.4, 5 + r() * 20, 200 + r() * 420);
    }
    // panneaux coulés (joints de banche)
    g.strokeStyle = 'rgba(20,22,25,0.4)';
    g.lineWidth = 4;
    for (let i = 0; i <= 2; i++) {
      const p = (i / 2) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
    // trous de banche
    g.fillStyle = 'rgba(22,24,27,0.55)';
    for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 4; fx++) {
      g.beginPath();
      g.arc(fx * (w / 4) + w / 8, fy * (h / 4) + h / 8, 4 + r() * 2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function createGrassTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = makeRng(44);
    g.fillStyle = '#3d6a36';
    g.fillRect(0, 0, w, h);
    // grandes zones de ton différent (soleil / ombre)
    for (let i = 0; i < 34; i++) {
      const x = r() * w, y = r() * h;
      const rad = 50 + r() * 150;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, r() > 0.5 ? 'rgba(96,140,58,0.26)' : 'rgba(22,54,22,0.28)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // brins d'herbe
    for (let i = 0; i < 46000; i++) {
      const gr = 68 + r() * 78;
      g.fillStyle = `rgba(${22 + r() * 42},${gr},${26 + r() * 34},${0.24 + r() * 0.36})`;
      const x = r() * w;
      const y = r() * h;
      g.fillRect(x, y, 1.4 + r() * 1.4, 5 + r() * 9);
    }
    // petites fleurs sauvages discrètes
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(240,232,170,0.5)' : 'rgba(250,250,240,0.38)';
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  });
}

export function createGravelTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(55);
    g.fillStyle = '#a39176';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      const v = 110 + r() * 96;
      g.fillStyle = `rgba(${v},${v - 12},${v - 32},${0.3 + r() * 0.34})`;
      const s = 1 + r() * 3.6;
      g.fillRect(r() * w, r() * h, s, s);
    }
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 80;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(70,58,40,0.22)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Matériaux de détail : bois, pierre, brique, toiture, métal, feuilles */
/* ------------------------------------------------------------------ */

export function createWoodTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(71);
    g.fillStyle = '#7a5230';
    g.fillRect(0, 0, w, h);
    // planches horizontales (8 lattes)
    for (let i = 0; i < 8; i++) {
      const y = i * (h / 8);
      const v = 0.85 + r() * 0.3;
      g.fillStyle = `rgba(${Math.round(118 * v)},${Math.round(80 * v)},${Math.round(44 * v)},0.85)`;
      g.fillRect(0, y + 1.5, w, h / 8 - 3);
      // veinage
      for (let k = 0; k < 22; k++) {
        g.strokeStyle = `rgba(${52 + r() * 30},${32 + r() * 20},${14 + r() * 12},${0.14 + r() * 0.22})`;
        g.lineWidth = 0.8 + r() * 1.6;
        g.beginPath();
        const yy = y + 6 + r() * (h / 8 - 12);
        g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + (r() - 0.5) * 9, w * 0.7, yy + (r() - 0.5) * 9, w, yy + (r() - 0.5) * 5);
        g.stroke();
      }
      // nœuds
      if (r() > 0.4) {
        const kx = r() * w, ky = y + h / 16 + (r() - 0.5) * 20;
        for (let rr = 3; rr <= 9; rr += 3) {
          g.strokeStyle = 'rgba(48,28,12,0.45)';
          g.lineWidth = 1.4;
          g.beginPath(); g.ellipse(kx, ky, rr * 1.7, rr, 0, 0, Math.PI * 2); g.stroke();
        }
      }
      // joint sombre entre planches
      g.fillStyle = 'rgba(28,16,8,0.72)';
      g.fillRect(0, y, w, 2.2);
    }
  });
}

export function createStoneTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(72);
    g.fillStyle = '#b3ad9f';
    g.fillRect(0, 0, w, h);
    // pierres de taille en quinconce (4 rangées)
    const rows = 4, cols = 3;
    const bh = h / rows, bw = w / cols;
    for (let row = 0; row < rows; row++) {
      for (let c = -1; c <= cols; c++) {
        const x = c * bw + (row % 2 ? bw / 2 : 0);
        const y = row * bh;
        const v = 0.86 + r() * 0.26;
        g.fillStyle = `rgb(${Math.round(176 * v)},${Math.round(169 * v)},${Math.round(154 * v)})`;
        g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        // éclat supérieur
        g.fillStyle = 'rgba(255,250,238,0.08)';
        g.fillRect(x + 5, y + 5, bw - 10, 4);
        // gravure / grain
        for (let k = 0; k < 90; k++) {
          const gv = 120 + r() * 80;
          g.fillStyle = `rgba(${gv},${gv - 4},${gv - 14},${0.1 + r() * 0.16})`;
          g.fillRect(x + 4 + r() * (bw - 10), y + 4 + r() * (bh - 10), 2 + r() * 4, 2 + r() * 3);
        }
      }
    }
    // joints de mortier
    g.strokeStyle = 'rgba(96,90,80,0.6)';
    g.lineWidth = 4;
    for (let row = 0; row <= rows; row++) {
      g.beginPath(); g.moveTo(0, row * bh); g.lineTo(w, row * bh); g.stroke();
    }
  });
}

export function createBrickWallTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(73);
    g.fillStyle = '#8b8178'; // mortier
    g.fillRect(0, 0, w, h);
    const bh = 16, bw = 46;
    for (let row = 0; row < h / bh; row++) {
      for (let c = -1; c <= w / bw; c++) {
        const x = c * bw + (row % 2 ? bw / 2 : 0);
        const y = row * bh;
        const v = 0.82 + r() * 0.34;
        g.fillStyle = `rgb(${Math.round(142 * v)},${Math.round(70 * v)},${Math.round(52 * v)})`;
        g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        g.fillStyle = 'rgba(255,220,190,0.06)';
        g.fillRect(x + 2, y + 2, bw - 5, 1.5);
      }
    }
    // salissures
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = r() * h, rad = 25 + r() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(20,14,12,0.2)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createRoofTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(74);
    g.fillStyle = '#4b4f54';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i++) {
      const v = 54 + r() * 54;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.2 + r() * 0.3})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    // lés de bitume
    g.strokeStyle = 'rgba(18,20,23,0.5)';
    g.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      g.beginPath(); g.moveTo(0, i * (h / 6)); g.lineTo(w, i * (h / 6)); g.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const x = r() * w, y = r() * h;
      g.fillStyle = `rgba(${22 + r() * 16},${24 + r() * 16},${27 + r() * 16},0.4)`;
      g.fillRect(x, y, 40 + r() * 120, 30 + r() * 80);
    }
    // taches claires (usure)
    for (let i = 0; i < 12; i++) {
      const x = r() * w, y = r() * h, rad = 24 + r() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(150,152,156,0.14)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createMetalTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(75);
    g.fillStyle = '#7c838a';
    g.fillRect(0, 0, w, h);
    // tôle nervurée verticale
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = 'rgba(200,212,222,0.22)';
      g.fillRect(x, 0, 5, h);
      g.fillStyle = 'rgba(22,26,30,0.34)';
      g.fillRect(x + 10, 0, 5, h);
    }
    // rayures / brossage
    for (let i = 0; i < 500; i++) {
      const v = 90 + r() * 80;
      g.fillStyle = `rgba(${v},${v + 4},${v + 8},${0.08 + r() * 0.12})`;
      g.fillRect(r() * w, r() * h, 6 + r() * 26, 1);
    }
  });
}

export function createLeafTexture() {
  // Grappe de feuilles avec transparence (utilisée plus tard en plans croisés).
  const t = canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(76);
    g.clearRect(0, 0, w, h);
    const greens = ['#2f6b2c', '#3d7d34', '#4f913c', '#5da343', '#7ab44e', '#245724'];
    for (let i = 0; i < 46; i++) {
      const cx = 128 + (r() - 0.5) * 178;
      const cy = 132 + (r() - 0.5) * 178;
      const rx = 9 + r() * 13;
      const ry = 16 + r() * 18;
      const rot = r() * Math.PI * 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(rot);
      g.fillStyle = greens[Math.floor(r() * greens.length)];
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      // nervure centrale
      g.strokeStyle = 'rgba(18,46,18,0.45)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -ry); g.lineTo(0, ry); g.stroke();
      // reflet
      g.fillStyle = 'rgba(220,255,180,0.13)';
      g.beginPath(); g.ellipse(-rx * 0.3, -ry * 0.3, rx * 0.4, ry * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }, { repeat: false });
  return t;
}

/* ------------------------------------------------------------------ */
/* Facades                                                             */
/* ------------------------------------------------------------------ */

const FACADE_STYLES = {
  glassBlue: { kind: 'glass', base: '#1d4866', hi: '#4286b4', frame: '#132434', lit: ['#ffd58a', '#ffe8bf', '#8fd3ff'], litP: 0.3 },
  glassTeal: { kind: 'glass', base: '#16494c', hi: '#35928e', frame: '#0e282c', lit: ['#ffe0a3', '#a8f0e0', '#ffd08a'], litP: 0.26 },
  modernDark: { kind: 'glass', base: '#263a4a', hi: '#4d6e8c', frame: '#111b24', lit: ['#ffe9be', '#bfe4ff', '#ffd28f'], litP: 0.34, spandrel: 0.42 },
  modernWhite: { kind: 'frame', base: '#c9c7c0', panel: '#e0ddd5', frame: '#232b31', glassA: '#1a2a37', glassB: '#35566f', lit: ['#ffe2a8', '#c8e6ff'], litP: 0.32 },
  concreteWarm: { kind: 'frame', base: '#9f907d', panel: '#b4a591', frame: '#5f5446', glassA: '#182630', glassB: '#2f4858', lit: ['#ffd08a', '#ffe3b3'], litP: 0.24 },
  concreteCool: { kind: 'frame', base: '#828b92', panel: '#a3abb1', frame: '#3f484f', glassA: '#16232c', glassB: '#2f4a5b', lit: ['#ffe6b5', '#c7e2f6'], litP: 0.25 },
  brickRed: { kind: 'frame', base: '#7b4032', panel: '#8f4d3d', frame: '#d8c3a5', glassA: '#141f28', glassB: '#2a4050', lit: ['#ffd18a', '#ffe2b0'], litP: 0.27, brick: true },
  brickBrown: { kind: 'frame', base: '#624536', panel: '#775544', frame: '#c9b594', glassA: '#141f28', glassB: '#2a4050', lit: ['#ffd18a', '#ffe2b0'], litP: 0.25, brick: true },
  warehouse: { kind: 'warehouse', base: '#5e6669', panel: '#727c80', frame: '#2d3438', lit: ['#ffe3aa'], litP: 0.14 },
  // --- nouveaux styles architecturaux ---
  artDeco: { kind: 'frame', base: '#bcae8f', panel: '#d3c8ab', frame: '#3a2c20', glassA: '#131c24', glassB: '#28414f', lit: ['#ffe0a0', '#ffd27d'], litP: 0.3, piers: true, gilt: '#c9a250', cornice: true },
  brownstone: { kind: 'frame', base: '#5a3a30', panel: '#74483a', frame: '#c2b299', glassA: '#101820', glassB: '#263845', lit: ['#ffd18a', '#ffe2b0'], litP: 0.26, brick: true, tall: true, stoneLintel: true },
  stucco: { kind: 'frame', base: '#bd8a68', panel: '#cfa07b', frame: '#7b5b45', glassA: '#15202a', glassB: '#31495a', lit: ['#ffdc9e', '#ffe9c2'], litP: 0.25, shutters: '#f1ebdd' },
  brutalist: { kind: 'frame', base: '#7b7f81', panel: '#8f9395', frame: '#3d4144', glassA: '#101a22', glassB: '#243a48', lit: ['#ffe4b2', '#cfe6f6'], litP: 0.2, slit: true },
  redBrickLoft: { kind: 'frame', base: '#8a4434', panel: '#9c5342', frame: '#22272c', glassA: '#121c24', glassB: '#2b4352', lit: ['#ffe0a4', '#d4e6f2'], litP: 0.28, brick: true, loft: true },
  hotelCream: { kind: 'frame', base: '#d5c9ae', panel: '#e6dcc4', frame: '#6e5c40', glassA: '#152028', glassB: '#30454f', lit: ['#ffe6b0', '#fff0d0'], litP: 0.33, tall: true, cornice: true, rail: '#2b2c2e' },
  glassSunset: { kind: 'glass', base: '#7a4a2c', hi: '#d99a5c', frame: '#33200f', lit: ['#ffd58a', '#ffe0a8', '#ffb46a'], litP: 0.32, spandrel: 0.24 },
  mediterranean: { kind: 'frame', base: '#e6e0d3', panel: '#f2ede1', frame: '#9b8f7c', glassA: '#16222b', glassB: '#33505e', lit: ['#ffe0a6', '#ffecc8'], litP: 0.24, shutters: '#3b6f96', arch: true },
  modernConcrete: { kind: 'frame', base: '#b8bbb9', panel: '#d0d2cf', frame: '#2a2f2e', glassA: '#18262d', glassB: '#3d5a66', lit: ['#ffe4b2', '#d6ecf6'], litP: 0.28, ribbon: true, woodAccent: '#a9773f' },
};

export const FACADE_TILE = 13; // world metres covered by one 4x4-window texture tile

// Rectangle de chaque fenêtre dans une cellule (coordonnées en pixels de la texture 4x4).
function facadeWindowRect(S, fx, fy, cell, k) {
  const x = fx * cell, y = fy * cell;
  let wx = x + 22 * k, wy = y + 20 * k, ww = cell - 44 * k, wh = cell - 52 * k;
  if (S.ribbon) { wx = x + 10 * k; wy = y + 64 * k; ww = cell - 20 * k; wh = cell - 128 * k; }
  else if (S.slit) { wx = x + 78 * k; wy = y + 14 * k; ww = cell - 156 * k; wh = cell - 34 * k; }
  else if (S.loft) { wx = x + 16 * k; wy = y + 24 * k; ww = cell - 32 * k; wh = cell - 66 * k; }
  else if (S.piers) { wx = x + 46 * k; wy = y + 16 * k; ww = cell - 92 * k; wh = cell - 62 * k; }
  else if (S.tall) { wx = x + 30 * k; wy = y + 12 * k; ww = cell - 60 * k; wh = cell - 46 * k; }
  return { x, y, wx, wy, ww, wh };
}

export function createFacadeSet(styleName) {
  const S = FACADE_STYLES[styleName] || FACADE_STYLES.concreteWarm;
  const SZ = 1024;
  const k = SZ / 512; // facteur d'échelle : les dessins d'origine étaient pensés pour 512 px
  const cell = SZ / 4;

  const map = canvasTexture(SZ, SZ, (g) => {
    const r = makeRng(styleName.length * 977 + 13 + styleName.charCodeAt(0));
    g.fillStyle = S.base;
    g.fillRect(0, 0, SZ, SZ);

    if (S.kind === 'glass') {
      const grd = g.createLinearGradient(0, 0, SZ, SZ);
      grd.addColorStop(0, S.hi);
      grd.addColorStop(0.45, S.base);
      grd.addColorStop(1, S.frame);
      g.fillStyle = grd;
      g.fillRect(0, 0, SZ, SZ);
      for (let fy = 0; fy < 4; fy++) {
        for (let fx = 0; fx < 4; fx++) {
          const x = fx * cell;
          const y = fy * cell;
          const cg = g.createLinearGradient(x, y, x + cell, y + cell);
          const t = r();
          if (t > 0.55) {
            cg.addColorStop(0, S.hi);
            cg.addColorStop(0.45, S.hi);
            cg.addColorStop(1, S.base);
          } else {
            cg.addColorStop(0, S.frame);
            cg.addColorStop(0.55, S.base);
            cg.addColorStop(1, S.hi);
          }
          g.fillStyle = cg;
          g.fillRect(x + 5 * k, y + 5 * k, cell - 10 * k, cell - 10 * k);
          // reflet diagonal
          g.save();
          g.beginPath();
          g.rect(x + 5 * k, y + 5 * k, cell - 10 * k, cell - 10 * k);
          g.clip();
          g.fillStyle = `rgba(190,230,255,${0.05 + r() * 0.11})`;
          g.beginPath();
          g.moveTo(x + r() * cell, y);
          g.lineTo(x + r() * cell + 68 * k, y);
          g.lineTo(x + r() * cell - 60 * k, y + cell);
          g.lineTo(x + r() * cell - 128 * k, y + cell);
          g.closePath();
          g.fill();
          // petite lumière chaude à l'intérieur (reflet d'un luminaire)
          if (r() > 0.55) {
            const lx = x + cell * (0.25 + r() * 0.5), ly = y + cell * (0.3 + r() * 0.4);
            const lg = g.createRadialGradient(lx, ly, 0, lx, ly, cell * 0.32);
            lg.addColorStop(0, 'rgba(255,235,190,0.22)');
            lg.addColorStop(1, 'rgba(255,235,190,0)');
            g.fillStyle = lg;
            g.fillRect(x, y, cell, cell);
          }
          g.restore();
          // bandeau en verre teinté (spandrel) en bas de l'étage
          const sp = cell * (S.spandrel || 0.2);
          g.fillStyle = S.frame;
          g.fillRect(x, y + cell - sp, cell, sp);
          g.fillStyle = 'rgba(255,255,255,0.05)';
          g.fillRect(x, y + cell - sp, cell, 3 * k);
        }
      }
      // montants verticaux
      g.strokeStyle = S.frame;
      g.lineWidth = 7 * k;
      for (let i = 0; i <= 4; i++) {
        g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, SZ); g.stroke();
        g.beginPath(); g.moveTo(0, i * cell); g.lineTo(SZ, i * cell); g.stroke();
      }
      // reflet vertical doux sur toute la façade (verre poli)
      const sheen = g.createLinearGradient(0, 0, SZ, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
      sheen.addColorStop(0.3, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.7, 'rgba(255,255,255,0.04)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, SZ, SZ);
    } else if (S.kind === 'frame') {
      // --- matériau de fond ---
      if (S.brick) {
        g.fillStyle = S.base;
        g.fillRect(0, 0, SZ, SZ);
        const bh = 10 * k, bw = 28 * k;
        for (let y = 0; y < SZ; y += bh) {
          for (let x = (Math.floor(y / bh) % 2) * (bw / 2); x < SZ; x += bw) {
            const v = r();
            g.fillStyle = v > 0.5 ? S.panel : S.base;
            g.globalAlpha = 0.55 + r() * 0.4;
            g.fillRect(x + 1 * k, y + 1 * k, bw - 2 * k, bh - 2 * k);
          }
        }
        g.globalAlpha = 1;
      } else if (S.piers) {
        // pierres verticales art déco
        for (let x = 0; x < SZ; x += cell) {
          g.fillStyle = S.panel;
          g.fillRect(x, 0, cell, SZ);
          g.fillStyle = 'rgba(60,48,30,0.22)';
          g.fillRect(x + 40 * k, 0, 3 * k, SZ);
          g.fillRect(x + cell - 43 * k, 0, 3 * k, SZ);
        }
        for (let i = 0; i < 140; i++) {
          const v = 0.86 + r() * 0.22;
          g.fillStyle = `rgba(${Math.round(200 * v)},${Math.round(188 * v)},${Math.round(160 * v)},0.25)`;
          g.fillRect(r() * SZ, 0, 2 + r() * 16, SZ);
        }
      } else if (S.ribbon) {
        // panneaux préfabriqués contemporains
        for (let fy = 0; fy < 8; fy++) {
          for (let fx = 0; fx < 4; fx++) {
            const v = 0.9 + r() * 0.2;
            g.fillStyle = `rgb(${Math.round(184 * v)},${Math.round(187 * v)},${Math.round(185 * v)})`;
            g.fillRect(fx * cell, fy * (SZ / 8), cell, SZ / 8);
          }
        }
        g.strokeStyle = 'rgba(60,64,62,0.3)';
        g.lineWidth = 2 * k;
        for (let fy = 0; fy <= 8; fy++) {
          g.beginPath(); g.moveTo(0, fy * (SZ / 8)); g.lineTo(SZ, fy * (SZ / 8)); g.stroke();
        }
      } else if (S.slit) {
        // béton brut avec traces de banche
        for (let fy = 0; fy < 8; fy++) {
          for (let fx = 0; fx < 4; fx++) {
            const v = 0.88 + r() * 0.24;
            g.fillStyle = `rgb(${Math.round(123 * v)},${Math.round(127 * v)},${Math.round(129 * v)})`;
            g.fillRect(fx * cell, fy * (SZ / 8), cell, SZ / 8);
          }
        }
        for (let i = 0; i < 60; i++) {
          g.fillStyle = `rgba(35,38,40,${0.08 + r() * 0.16})`;
          g.fillRect(r() * SZ, r() * SZ * 0.3, 3 + r() * 10, SZ * (0.3 + r() * 0.5));
        }
      } else if (S.shutters && styleName === 'mediterranean') {
        // enduit blanc chaud
        for (let i = 0; i < 260; i++) {
          const v = 0.9 + r() * 0.14;
          g.fillStyle = `rgba(${Math.round(240 * v)},${Math.round(234 * v)},${Math.round(222 * v)},0.32)`;
          g.fillRect(r() * SZ, r() * SZ, 20 + r() * 90, 14 + r() * 44);
        }
      } else if (S.shutters && styleName === 'stucco') {
        // enduit ocré avec nuances
        for (let i = 0; i < 220; i++) {
          const v = 0.86 + r() * 0.26;
          g.fillStyle = `rgba(${Math.round(206 * v)},${Math.round(158 * v)},${Math.round(120 * v)},0.28)`;
          g.fillRect(r() * SZ, r() * SZ, 24 + r() * 100, 16 + r() * 52);
        }
      } else {
        // blocs de pierre / béton
        for (let fy = 0; fy < 8; fy++) {
          for (let fx = 0; fx < 4; fx++) {
            const v = 0.82 + r() * 0.3;
            g.fillStyle = r() > 0.5 ? S.panel : S.base;
            g.globalAlpha = Math.min(1, v - 0.2);
            g.fillRect(fx * cell + ((fy % 2) * cell) / 2, fy * (SZ / 8), cell, SZ / 8);
          }
        }
        g.globalAlpha = 1;
        // grain fin
        for (let i = 0; i < 5200; i++) {
          const v = 90 + r() * 120;
          g.fillStyle = `rgba(${v},${v},${v - 8},${0.05 + r() * 0.08})`;
          g.fillRect(r() * SZ, r() * SZ, 2 + r() * 4, 2 + r() * 4);
        }
      }

      // --- fenêtres ---
      for (let fy = 0; fy < 4; fy++) {
        for (let fx = 0; fx < 4; fx++) {
          const { x, y, wx, wy, ww, wh } = facadeWindowRect(S, fx, fy, cell, k);
          const surround = S.piers ? 6 * k : 10 * k;
          // tour de fenêtre en pierre
          g.fillStyle = S.panel;
          g.fillRect(wx - surround, wy - surround * 1.2, ww + surround * 2, wh + surround * 2.8);
          if (S.brick) {
            g.fillStyle = S.frame;
            g.fillRect(wx - 5 * k, wy - 5 * k, ww + 10 * k, wh + 10 * k);
            g.fillRect(wx - 12 * k, wy + wh + 5 * k, ww + 24 * k, 7 * k); // appui
          }
          if (S.stoneLintel) {
            g.fillStyle = S.panel;
            g.fillRect(wx - 14 * k, wy - 18 * k, ww + 28 * k, 12 * k);
          }
          if (S.rail) {
            // garde-corps en fer forgé devant les fenêtres hautes
            g.fillStyle = S.rail;
            g.fillRect(wx - 4 * k, wy + wh - 12 * k, ww + 8 * k, 4 * k);
            for (let b = 0; b <= 7; b++) g.fillRect(wx + (b / 7) * ww - 1 * k, wy + wh * 0.45, 2.6 * k, wh * 0.55);
          }
          // verre
          const glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
          glass.addColorStop(0, S.glassB);
          glass.addColorStop(0.45, S.glassA);
          glass.addColorStop(1, S.glassB);
          g.fillStyle = glass;
          if (S.arch) {
            g.beginPath();
            g.moveTo(wx, wy + wh);
            g.lineTo(wx, wy + ww * 0.42);
            g.quadraticCurveTo(wx + ww / 2, wy - ww * 0.14, wx + ww, wy + ww * 0.42);
            g.lineTo(wx + ww, wy + wh);
            g.closePath();
            g.fill();
          } else {
            g.fillRect(wx, wy, ww, wh);
          }
          // rideau / intérieur
          if (r() > 0.5) {
            g.fillStyle = 'rgba(230,220,200,0.22)';
            g.fillRect(wx, wy, ww * (0.2 + r() * 0.35), wh);
          }
          // reflet
          g.fillStyle = 'rgba(190,225,255,0.12)';
          g.beginPath();
          g.moveTo(wx + r() * ww * 0.6, wy);
          g.lineTo(wx + ww * 0.3 + r() * ww * 0.5, wy);
          g.lineTo(wx + ww * 0.1 + r() * ww * 0.3, wy + wh);
          g.lineTo(wx, wy + wh);
          g.closePath();
          g.fill();
          // meneaux
          g.fillStyle = S.brick || S.slit ? S.frame : '#1c242a';
          g.fillRect(wx + ww / 2 - 2.5 * k, wy, 5 * k, wh);
          g.fillRect(wx, wy + wh * 0.42, ww, 5 * k);
          if (S.loft) {
            for (let b = 1; b < 4; b++) g.fillRect(wx + (b / 4) * ww - 1.6 * k, wy, 3.2 * k, wh);
            g.fillRect(wx, wy + wh * 0.5, ww, 3.6 * k);
          }
          if (S.ribbon) {
            for (let b = 1; b < 4; b++) g.fillRect(wx + (b / 4) * ww - 2 * k, wy, 4 * k, wh);
          }
          if (!S.brick && !S.slit) {
            g.strokeStyle = '#161d22';
            g.lineWidth = 4 * k;
            g.strokeRect(wx, wy, ww, wh);
          }
          // volets colorés
          if (S.shutters) {
            const sw = ww * 0.34;
            g.fillStyle = S.shutters;
            g.fillRect(wx - sw - 4 * k, wy, sw, wh);
            g.fillRect(wx + ww + 4 * k, wy, sw, wh);
            g.strokeStyle = 'rgba(0,0,0,0.28)';
            g.lineWidth = 3 * k;
            for (let b = 1; b < 5; b++) {
              g.beginPath(); g.moveTo(wx - sw - 4 * k, wy + (b / 5) * wh); g.lineTo(wx - 4 * k, wy + (b / 5) * wh); g.stroke();
              g.beginPath(); g.moveTo(wx + ww + 4 * k, wy + (b / 5) * wh); g.lineTo(wx + ww + sw + 4 * k, wy + (b / 5) * wh); g.stroke();
            }
          }
          // climatiseur occasionnel
          if (!S.shutters && !S.piers && r() > 0.74) {
            g.fillStyle = '#8b9094';
            g.fillRect(wx + 8 * k + r() * (ww - 40 * k), wy + wh + 8 * k, 30 * k, 15 * k);
            g.fillStyle = 'rgba(40,44,48,0.5)';
            g.fillRect(wx + 8 * k + r() * (ww - 40 * k), wy + wh + 10 * k, 30 * k, 3 * k);
          }
          // accents bois du style contemporain
          if (S.woodAccent) {
            g.fillStyle = S.woodAccent;
            g.globalAlpha = 0.85;
            g.fillRect(wx - 8 * k, wy - 12 * k, 8 * k, wh + 12 * k);
            g.fillRect(wx + ww + 2 * k, wy - 12 * k, 8 * k, wh + 12 * k);
            g.globalAlpha = 1;
          }
          // meneaux dorés art déco
          if (S.gilt) {
            g.fillStyle = S.gilt;
            g.fillRect(wx - 3 * k, wy - 6 * k, ww + 6 * k, 5 * k);
            g.fillRect(wx - 3 * k, wy + wh + 1 * k, ww + 6 * k, 4 * k);
          }
        }
        // bandeau d'étage
        g.fillStyle = 'rgba(30,30,30,0.25)';
        g.fillRect(0, (fy + 1) * cell - 4 * k, SZ, 5 * k);
        if (S.ribbon || S.slit) {
          g.fillStyle = 'rgba(30,32,34,0.4)';
          g.fillRect(0, (fy + 1) * cell - 10 * k, SZ, 5 * k);
        }
      }
      // corniche ornée en haut de la texture
      if (S.cornice) {
        g.fillStyle = S.panel;
        g.fillRect(0, 0, SZ, 14 * k);
        g.fillStyle = 'rgba(40,32,20,0.4)';
        g.fillRect(0, 14 * k, SZ, 4 * k);
        for (let x = 10 * k; x < SZ; x += 40 * k) {
          g.fillStyle = 'rgba(255,250,238,0.22)';
          g.fillRect(x, 3 * k, 16 * k, 6 * k);
        }
      }
    } else {
      // entrepôt : tôle ondulée
      const grd = g.createLinearGradient(0, 0, SZ, 0);
      grd.addColorStop(0, S.base);
      grd.addColorStop(0.5, S.panel);
      grd.addColorStop(1, S.base);
      g.fillStyle = grd;
      g.fillRect(0, 0, SZ, SZ);
      for (let x = 0; x < SZ; x += 10 * k) {
        g.fillStyle = 'rgba(15,20,24,0.28)';
        g.fillRect(x, 0, 3 * k, SZ);
        g.fillStyle = 'rgba(220,235,240,0.1)';
        g.fillRect(x + 4 * k, 0, 2 * k, SZ);
      }
      for (let i = 0; i < 90; i++) {
        const x = r() * SZ;
        const w = 8 * k + r() * 40 * k;
        g.fillStyle = `rgba(80,45,25,${0.05 + r() * 0.12})`;
        g.fillRect(x, r() * SZ * 0.6, w, 60 * k + r() * 200 * k);
      }
      // fenêtres hautes
      for (let fx = 0; fx < 4; fx++) {
        const x = fx * cell + 26 * k;
        const y = 36 * k;
        g.fillStyle = S.frame;
        g.fillRect(x - 6 * k, y - 6 * k, cell - 44 * k, 54 * k);
        const glass = g.createLinearGradient(x, y, x + cell, y + 44 * k);
        glass.addColorStop(0, '#3a5568');
        glass.addColorStop(0.5, '#15222c');
        glass.addColorStop(1, '#2f4a5c');
        g.fillStyle = glass;
        g.fillRect(x, y, cell - 56 * k, 42 * k);
        g.fillStyle = S.frame;
        g.fillRect(x + (cell - 56 * k) / 2 - 2 * k, y, 4 * k, 42 * k);
      }
      // poutres horizontales
      g.fillStyle = 'rgba(25,30,34,0.55)';
      g.fillRect(0, 112 * k, SZ, 12 * k);
      g.fillRect(0, 380 * k, SZ, 12 * k);
    }

    // salissures et coulures de pluie
    for (let i = 0; i < 26; i++) {
      const x = r() * SZ;
      const grd = g.createLinearGradient(0, 0, 0, SZ);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(0.7, `rgba(10,10,12,${0.04 + r() * 0.1})`);
      grd.addColorStop(1, `rgba(5,5,6,${0.12 + r() * 0.14})`);
      g.fillStyle = grd;
      g.fillRect(x, 0, 4 * k + r() * 22 * k, SZ);
    }
  });

  const emissiveMap = canvasTexture(SZ, SZ, (g) => {
    const r = makeRng(styleName.length * 313 + 77 + styleName.charCodeAt(0));
    g.fillStyle = '#000';
    g.fillRect(0, 0, SZ, SZ);
    if (S.kind === 'warehouse') {
      for (let fx = 0; fx < 4; fx++) {
        if (r() < 0.32) {
          const x = fx * cell + 28 * k;
          const y = 38 * k;
          g.fillStyle = r() > 0.5 ? '#ffe0a4' : '#bcdcff';
          g.fillRect(x, y, cell - 60 * k, 38 * k);
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.fillRect(x + r() * (cell - 80 * k), y, 8 * k, 38 * k);
        }
      }
      return;
    }
    for (let fy = 0; fy < 4; fy++) {
      for (let fx = 0; fx < 4; fx++) {
        const x = fx * cell;
        const y = fy * cell;
        const lit = r() < S.litP;
        if (!lit) continue;
        const col = S.lit[Math.floor(r() * S.lit.length)];
        const alpha = 0.5 + r() * 0.5;
        g.globalAlpha = alpha;
        g.fillStyle = col;
        if (S.kind === 'glass') {
          g.fillRect(x + 8 * k, y + 8 * k, cell - 16 * k, cell - 16 * k - cell * (S.spandrel || 0.2));
          // montants restent noirs
          g.fillStyle = '#000';
          g.fillRect(x + (r() > 0.5 ? cell / 2 - 3 * k : x), y, 6 * k, cell);
          if (r() > 0.5) g.fillRect(x, y + 30 * k + r() * 50 * k, cell, 5 * k);
          // stores baissés
          g.globalAlpha = 0.35;
          g.fillStyle = '#000';
          g.fillRect(x + 8 * k, y + 8 * k, cell - 16 * k, 10 * k + r() * 26 * k);
        } else {
          const { wx, wy, ww, wh } = facadeWindowRect(S, fx, fy, cell, k);
          if (S.arch) {
            g.beginPath();
            g.moveTo(wx, wy + wh);
            g.lineTo(wx, wy + ww * 0.42);
            g.quadraticCurveTo(wx + ww / 2, wy - ww * 0.14, wx + ww, wy + ww * 0.42);
            g.lineTo(wx + ww, wy + wh);
            g.closePath();
            g.fill();
          } else {
            g.fillRect(wx, wy, ww, wh);
          }
          g.fillStyle = '#000';
          g.fillRect(wx + ww / 2 - 2.5 * k, wy, 5 * k, wh);
          g.globalAlpha = 0.45;
          g.fillRect(wx, wy, ww * (0.15 + r() * 0.3), wh);
          g.globalAlpha = 0.25;
          g.fillRect(wx, wy + wh * 0.42, ww, 5 * k);
          if (S.loft || S.ribbon) {
            g.globalAlpha = 0.9;
            for (let b = 1; b < 4; b++) {
              g.fillStyle = '#000';
              g.fillRect(wx + (b / 4) * ww - 2 * k, wy, 4 * k, wh);
            }
            if (S.loft) g.fillRect(wx, wy + wh * 0.5, ww, 3.6 * k);
          }
          // silhouette de personne derrière la vitre, de temps en temps
          if (r() > 0.8) {
            g.globalAlpha = 0.6;
            g.fillStyle = '#000';
            const px = wx + ww * (0.25 + r() * 0.5);
            g.beginPath(); g.arc(px, wy + wh * 0.55, 8 * k, 0, Math.PI * 2); g.fill();
            g.fillRect(px - 10 * k, wy + wh * 0.62, 20 * k, wh * 0.38);
          }
        }
        g.globalAlpha = 1;
      }
    }
  });

  return { map, emissiveMap, tileW: FACADE_TILE, tileH: FACADE_TILE, style: styleName };
}

/* ------------------------------------------------------------------ */
/* Bibliothèque de vitrines et d'enseignes de commerces                */
/* 24 boutiques différentes : 12 plans de devanture (vitrine + porte   */
/* placées autrement, rideau métallique, portique à colonnes, verrière  */
/* moderne…), largeurs variables, matériaux et couleurs propres.       */
/* ------------------------------------------------------------------ */

// layout : plan de devanture ; width : largeur réelle en mètres ; awn : type d'auvent 3D
export const SHOP_BAYS = [
  { name: 'LE PETIT BRIQUET', sub: 'BISTROT · CAFÉ', layout: 0, width: 6.8, awn: 'slope', accent: '#ffd27a', bg: '#3a1c10', wall: 'brick', wallCol: '#b0503a', trim: '#e8d0b0', awning: 0xe0a020, lit: ['#ffe2b0', '#ffb860'] },
  { name: 'BOULANGERIE DORÉE', sub: 'PAIN · VIENNOISERIE', layout: 2, width: 7.6, awn: 'slope', accent: '#fff0c0', bg: '#4a2c10', wall: 'plaster', wallCol: '#f0d9a8', trim: '#8a6a44', awning: 0xc0392b, lit: ['#fff4d4', '#ffcc80'] },
  { name: 'FLEURS & COMPAGNIE', sub: 'FLEURISTE', layout: 4, width: 6.2, awn: 'box', accent: '#ffc0d4', bg: '#3a1626', wall: 'plaster', wallCol: '#f2c4d0', trim: '#b06a80', awning: 0x2f8f6f, lit: ['#fff0f6', '#ffc0dc'] },
  { name: 'LIBRAIRIE DU COIN', sub: 'LIVRES · PRESSE', layout: 1, width: 7.4, awn: 'blade', accent: '#a8d4ff', bg: '#101c30', wall: 'stone', wallCol: '#c4bcd8', trim: '#5a5470', awning: 0x35558a, lit: ['#eef0ff', '#ffd89a'] },
  { name: 'PHARMACIE VERTE', sub: 'PARAPHARMACIE', layout: 3, width: 7.0, awn: 'box', accent: '#90ffc0', bg: '#0a2a1c', wall: 'plaster', wallCol: '#dff0e4', trim: '#4a8a6a', awning: 0x2f9a62, lit: ['#f0fff6', '#b8f8d4'] },
  { name: 'MODE URBANE', sub: 'PRÊT-À-PORTER', layout: 10, width: 7.4, awn: 'none', accent: '#ffffff', bg: '#101012', wall: 'metal', wallCol: '#2a2d33', trim: '#d8dce2', awning: 0x141414, lit: ['#f4f6ff', '#d4e0f4'] },
  { name: 'PIZZERIA VOLCANO', sub: 'PIZZA · PASTA', layout: 8, width: 7.8, awn: 'slope', accent: '#ffb080', bg: '#3a1608', wall: 'brick', wallCol: '#c25a35', trim: '#f0dcc0', awning: 0xd83a2a, lit: ['#ffdca8', '#ff9a58'] },
  { name: 'TABAC PRESSE', sub: 'JOURNAUX · JEUX', layout: 0, width: 6.6, awn: 'slope', accent: '#ffd166', bg: '#2a180c', wall: 'wood', wallCol: '#9a6a3a', trim: '#e8cc9a', awning: 0xb02a2a, lit: ['#fff0c4', '#ffcc80'] },
  { name: 'OPTIQUE LUMIÈRE', sub: 'LUNETTES · SOLAIRES', layout: 3, width: 6.8, awn: 'box', accent: '#b0f4ff', bg: '#0a2230', wall: 'metal', wallCol: '#5a7a9a', trim: '#d0dce8', awning: 0x2a8fa8, lit: ['#ecfcff', '#a8ecff'] },
  { name: 'CHARCUTERIE MARCEL', sub: 'BOUCHERIE · TRAITEUR', layout: 4, width: 6.6, awn: 'blade', accent: '#ffe0b0', bg: '#32140c', wall: 'tile', wallCol: '#e6c8c0', trim: '#9a3a34', awning: 0x9a2f3a, lit: ['#fff4e0', '#ffd0a0'] },
  { name: 'STUDIO TATOUAGE', sub: 'ENCRE · PIERCING', layout: 8, width: 7.6, awn: 'blade', accent: '#ff8ae4', bg: '#1e0a28', wall: 'brick', wallCol: '#4a3a5a', trim: '#c8b0e0', awning: 0x8a2a9a, lit: ['#ffe0fa', '#ff8ae0'] },
  { name: 'ÉPICERIE SOLAIRE', sub: 'PRIMEUR · BIO', layout: 5, width: 8.2, awn: 'slope', crates: true, accent: '#ffe08a', bg: '#3a3010', wall: 'plaster', wallCol: '#e8d070', trim: '#8a7a2a', awning: 0x3a8a4a, lit: ['#fff6d4', '#ffe490'] },
  { name: 'BAR LE TORNADE', sub: 'COCKTAILS · LIVE', layout: 8, width: 8.4, awn: 'slope', accent: '#ff8080', bg: '#240c14', wall: 'wood', wallCol: '#5a2a3a', trim: '#d8b0b8', awning: 0xa01a2a, lit: ['#ffd4c0', '#ff7a60'] },
  { name: 'TRAITEUR ASIATIQUE', sub: 'WOK · SUSHI', layout: 1, width: 7.4, awn: 'box', accent: '#8af4e4', bg: '#0a2422', wall: 'tile', wallCol: '#c8e0dc', trim: '#2a6a66', awning: 0x1a8a8a, lit: ['#ecfffa', '#9af4e4'] },
  { name: 'GALERIE 9', sub: 'ART · DÉCORATION', layout: 7, width: 8.4, awn: 'none', accent: '#f4f0e6', bg: '#1c1c1c', wall: 'stone', wallCol: '#e6e2da', trim: '#5a5a5a', awning: 0x2a2a2a, lit: ['#fffaf0', '#ffe8c0'] },
  { name: 'TÉLÉPHONIE EXPRESS', sub: 'MOBILES · RÉPARATION', layout: 10, width: 7.2, awn: 'box', accent: '#a0c8ff', bg: '#0a1830', wall: 'metal', wallCol: '#3a5a8a', trim: '#c0d4f0', awning: 0x2a6ad0, lit: ['#f0f6ff', '#b0d0ff'] },
  { name: 'COMPTOIR DES HALLES', sub: 'PRODUITS FINS', layout: 5, width: 8.6, awn: 'slope', crates: true, accent: '#ffd898', bg: '#2c1e10', wall: 'stone', wallCol: '#c8b89a', trim: '#6a543a', awning: 0x7a4a2a, lit: ['#fff2d8', '#ffd090'] },
  { name: 'ATELIER VÉLO', sub: 'RÉPARATION · VENTE', layout: 6, width: 7.0, awn: 'slope', accent: '#ffd166', bg: '#12181c', wall: 'metal', wallCol: '#4a6a5a', trim: '#d0d8d0', awning: 0xe08a20, lit: ['#f0f4f8', '#c8dce8'] },
  { name: 'GALERIE BLANCHE', sub: 'PHOTO · CADRES', layout: 7, width: 8.6, awn: 'blade', accent: '#ffffff', bg: '#202020', wall: 'plaster', wallCol: '#f4f2ec', trim: '#606060', awning: 0x606060, lit: ['#fffaf0', '#ffe8c0'] },
  { name: 'CAFÉ DES ARTS', sub: 'TERRASSE · BRUNCH', layout: 9, width: 8.8, awn: 'slope', accent: '#ffd88a', bg: '#22160c', wall: 'wood', wallCol: '#8a5a2a', trim: '#e0c8a0', awning: 0x2a6a5a, lit: ['#ffe4b0', '#ffbe70'] },
  { name: 'MAISON LUXE', sub: 'HAUTE COUTURE', layout: 9, width: 9.0, awn: 'none', accent: '#ffe6a8', bg: '#0e0e10', wall: 'stone', wallCol: '#3a3a42', trim: '#c8b88a', awning: 0x1a1a1a, lit: ['#fff6e0', '#ffe0a8'] },
  { name: 'AGENCE CENTRALE', sub: 'IMMOBILIER · CONSEIL', layout: 10, width: 7.6, awn: 'none', accent: '#8ad0ff', bg: '#0a1a24', wall: 'metal', wallCol: '#2a5a6a', trim: '#d0dce0', awning: 0x2a5a9a, lit: ['#f0f8ff', '#c8e4ff'] },
  { name: 'ATELIER BOIS', sub: 'MENUISERIE · SUR MESURE', layout: 11, width: 7.2, awn: 'slope', accent: '#ffc888', bg: '#22160a', wall: 'brick', wallCol: '#a06a4a', trim: '#e8d0b0', awning: 0x8a5a2a, lit: ['#ffe8c0', '#ffcc88'] },
  { name: 'BOUTIQUE PRESSE', sub: 'PRESSE · SOUVENIRS', layout: 4, width: 6.4, awn: 'box', accent: '#ffb347', bg: '#101828', wall: 'plaster', wallCol: '#f0b860', trim: '#2a4a6a', awning: 0x1a5a8a, lit: ['#fff2d8', '#ffd498'] },
];
export const SHOP_BAY_COUNT = SHOP_BAYS.length;
export const SHOP_AWNING = SHOP_BAYS.map((s) => s.awning);
export const SHOP_WIDTH = SHOP_BAYS.map((s) => s.width);
export const SHOP_AWN_TYPE = SHOP_BAYS.map((s) => s.awn);

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

// Une façade de boutique : un seul commerce par panneau, largeur réelle = B.width.
export function createStorefrontSet(variant = 0) {
  const vi = ((variant % SHOP_BAYS.length) + SHOP_BAYS.length) % SHOP_BAYS.length;
  const B = SHOP_BAYS[vi];
  const Wm = B.width;
  const W = Math.round(768 * Wm / 6), H = 667;
  const mx = (m) => (m / Wm) * W;
  const my = (m) => (m / 5.2) * H;

  // plan de la devanture : fenêtres [x,y,w,h,montants,cintre], portes, rideau, colonnes
  const wins = [], doors = [], columns = [];
  let shutter = null, crates = false;
  switch (B.layout) {
    case 0: // classique : grande vitrine à gauche, porte à droite
      wins.push([0.5, 1.45, Wm - 2.95, 2.55, 2, false]);
      doors.push([Wm - 2.3, 2.5, 1.2, 2.36, false]);
      break;
    case 1: { // porte au centre, vitrines de chaque côté
      const ww = Wm / 2 - 1.45;
      wins.push([0.45, 1.5, ww, 2.5, 2, false], [Wm / 2 + 0.8, 1.5, ww, 2.5, 2, false]);
      doors.push([Wm / 2 - 0.6, 2.5, 1.2, 2.36, false]);
      break;
    }
    case 2: { // deux vitrines cintrées + porte étroite
      wins.push([0.45, 1.45, 2.6, 2.55, 2, true], [3.3, 1.45, Wm - 5.55, 2.55, 2, true]);
      doors.push([Wm - 1.95, 2.5, 1.2, 2.36, false]);
      break;
    }
    case 3: // verrière moderne toute hauteur + porte coulissante vitrée
      wins.push([0.35, 1.3, Wm - 2.6, 3.1, 4, false]);
      doors.push([Wm - 2.15, 1.3, 1.8, 3.1, true]);
      break;
    case 4: // boutique : porte en retrait à gauche, vitrine décalée
      wins.push([1.9, 1.6, Wm - 2.45, 2.3, 2, false]);
      doors.push([0.55, 2.5, 1.15, 2.36, false]);
      break;
    case 5: // épicerie : large vitrine et cageots de produits dehors
      wins.push([0.5, 1.5, Wm - 3.25, 2.4, 3, false]);
      doors.push([Wm - 2.45, 2.5, 1.2, 2.36, false]);
      crates = !!B.crates;
      break;
    case 6: // atelier : rideau métallique + porte latérale
      shutter = [0.5, 1.4, Wm - 3.55, 3.0];
      doors.push([Wm - 2.55, 2.5, 1.2, 2.36, false]);
      break;
    case 7: // galerie : trois fenêtres hautes cintrées + portique à colonnes + double porte
      wins.push([0.85, 1.4, 1.5, 3.0, 1, true], [2.55, 1.4, 1.5, 3.0, 1, true], [4.25, 1.4, 1.5, 3.0, 1, true]);
      doors.push([Wm - 2.4, 2.3, 1.7, 2.56, true]);
      columns.push([0.3, 0.34], [Wm - 0.64, 0.34]);
      break;
    case 8: // café : grandes baies pliantes + porte vitrée
      wins.push([0.45, 1.5, Wm - 2.95, 2.9, 5, false]);
      doors.push([Wm - 2.3, 2.45, 1.2, 2.41, true]);
      break;
    case 9: // façade prestige : colonnes, deux grandes fenêtres cintrées, double porte
      wins.push([1.0, 1.4, 2.35, 3.05, 1, true], [3.65, 1.4, 2.35, 3.05, 1, true]);
      doors.push([Wm - 2.35, 2.2, 1.75, 2.66, true]);
      columns.push([0.55, 0.34], [Wm - 0.9, 0.34]);
      break;
    case 10: // agence : mur de verre à grille + porte intégrée
      wins.push([0.4, 1.35, Wm - 3.0, 3.0, 4, false]);
      doors.push([Wm - 2.4, 1.35, 1.95, 3.0, true]);
      break;
    default: // atelier : verrière industrielle à petits carreaux + porte
      wins.push([0.45, 1.5, Wm - 3.1, 2.7, 5, false]);
      doors.push([Wm - 2.5, 2.5, 1.2, 2.36, false]);
      break;
  }

  const drawBase = (g, emissive) => {
    const r = makeRng(vi * 977 + (emissive ? 919 : 424));
    g.fillStyle = emissive ? '#000000' : B.wallCol;
    g.fillRect(0, 0, W, H);

    if (!emissive) {
      // --- matériau du mur ---
      if (B.wall === 'brick') {
        const bh = my(0.09), bw = mx(0.24);
        g.fillStyle = shade(B.wallCol, 0.62);
        g.fillRect(0, 0, W, H);
        for (let row = 0; row * bh < H; row++) {
          for (let c = -1; c * bw < W + bw; c++) {
            const off = row % 2 ? bw / 2 : 0;
            g.fillStyle = shade(B.wallCol, 0.84 + r() * 0.3);
            g.fillRect(c * bw + off + 1.5, row * bh + 1.5, bw - 3, bh - 3);
          }
        }
      } else if (B.wall === 'stone') {
        const bh = my(0.3), bw = mx(0.62);
        g.fillStyle = shade(B.wallCol, 0.7);
        g.fillRect(0, 0, W, H);
        for (let row = 0; row * bh < H; row++) {
          for (let c = -1; c * bw < W + bw; c++) {
            const off = row % 2 ? bw / 2 : 0;
            g.fillStyle = shade(B.wallCol, 0.86 + r() * 0.22);
            g.fillRect(c * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
          }
        }
      } else if (B.wall === 'tile') {
        const th = my(0.17), tw = mx(0.17);
        g.fillStyle = shade(B.wallCol, 0.72);
        g.fillRect(0, 0, W, H);
        for (let row = 0; row * th < H; row++) for (let c = 0; c * tw < W; c++) {
          g.fillStyle = shade(B.wallCol, 0.88 + r() * 0.18);
          g.fillRect(c * tw + 1.5, row * th + 1.5, tw - 3, th - 3);
        }
      } else if (B.wall === 'wood') {
        for (let c = -1; c * mx(0.18) < W; c++) {
          g.fillStyle = shade(B.wallCol, 0.78 + r() * 0.26);
          g.fillRect(c * mx(0.18), 0, mx(0.175), H);
          g.fillStyle = 'rgba(20,10,4,0.28)';
          g.fillRect(c * mx(0.18) + mx(0.168), 0, 3, H);
        }
      } else if (B.wall === 'metal') {
        for (let c = -1; c * mx(0.3) < W; c++) {
          const grd = g.createLinearGradient(c * mx(0.3), 0, (c + 1) * mx(0.3), 0);
          grd.addColorStop(0, shade(B.wallCol, 0.82));
          grd.addColorStop(0.45, shade(B.wallCol, 1.22));
          grd.addColorStop(1, shade(B.wallCol, 0.78));
          g.fillStyle = grd;
          g.fillRect(c * mx(0.3), 0, mx(0.3), H);
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.fillRect(c * mx(0.3), 0, 2, H);
        }
      } else {
        for (let i = 0; i < 60; i++) {
          const gx = r() * W, gy = r() * H, gr = 30 + r() * 90;
          const rg = g.createRadialGradient(gx, gy, 0, gx, gy, gr);
          rg.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '40,34,26'},0.05)`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = rg;
          g.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
        }
      }
      // patine, salissures et traces d'humidité
      for (let i = 0; i < 150; i++) {
        g.fillStyle = `rgba(24,18,12,${0.03 + r() * 0.07})`;
        g.fillRect(r() * W, r() * H, 5 + r() * 46, 3 + r() * 20);
      }
      const drip = g.createLinearGradient(0, 0, 0, my(1.6));
      drip.addColorStop(0, 'rgba(16,14,12,0.42)');
      drip.addColorStop(1, 'rgba(16,14,12,0)');
      g.fillStyle = drip;
      g.fillRect(0, my(1.05), W, my(1.6));
      const grt = g.createLinearGradient(0, H * 0.72, 0, H);
      grt.addColorStop(0, 'rgba(0,0,0,0)');
      grt.addColorStop(1, 'rgba(0,0,0,0.34)');
      g.fillStyle = grt;
      g.fillRect(0, H * 0.72, W, H * 0.28);
    }

    // --- bandeau d'enseigne (fascia) : l'enseigne 3D est posée devant en ville ---
    const fasciaH = B.layout === 3 || B.layout === 10 ? 0.98 : 1.06;
    g.fillStyle = emissive ? 'rgba(0,0,0,0)' : B.bg;
    g.fillRect(0, 0, W, my(fasciaH));
    g.fillStyle = B.accent;
    g.fillRect(0, 0, W, my(0.09));
    g.fillRect(0, my(fasciaH - 0.06), W, my(0.06));
    if (emissive) {
      g.globalAlpha = 0.3;
      g.fillStyle = B.accent;
      g.fillRect(mx(0.3), my(0.16), W - mx(0.6), my(fasciaH - 0.3));
      g.globalAlpha = 1;
      g.fillStyle = '#ffe9c4';
      g.font = `900 ${Math.round(my(0.44))}px "Arial Black", Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(B.name, W / 2, my(fasciaH * 0.52), W - mx(0.7));
    } else {
      g.fillStyle = B.bg;
      g.fillRect(mx(0.3), my(0.16), W - mx(0.6), my(fasciaH - 0.3));
      g.strokeStyle = B.accent;
      g.lineWidth = 4;
      g.strokeRect(mx(0.3), my(0.16), W - mx(0.6), my(fasciaH - 0.3));
      g.fillStyle = B.accent;
      g.font = `900 ${Math.round(my(0.4))}px "Arial Black", Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(B.name, W / 2, my(fasciaH * 0.46), W - mx(0.75));
      g.font = `700 ${Math.round(my(0.16))}px Arial, sans-serif`;
      g.fillText(B.sub, W / 2, my(fasciaH * 0.76), W - mx(0.8));
    }

    // --- soubassement et piliers latéraux ---
    if (!emissive) {
      g.fillStyle = '#4e4a44';
      g.fillRect(0, my(4.86), W, my(0.34));
      g.fillStyle = '#6a655d';
      g.fillRect(0, my(4.86), W, my(0.05));
      g.fillStyle = shade(B.wall === 'metal' ? B.wallCol : B.trim, 0.72);
      g.fillRect(0, my(fasciaH), mx(0.32), my(4.86 - fasciaH));
      g.fillRect(W - mx(0.28), my(fasciaH), mx(0.28), my(4.86 - fasciaH));
    }

    // --- vitrines ---
    const drawPane = (x, y, w, h, mullions, arch) => {
      const px = mx(x), py = my(y), pw = mx(w), ph = my(h);
      if (emissive) {
        g.save();
        if (arch) {
          g.beginPath();
          g.moveTo(px, py + ph); g.lineTo(px, py + pw * 0.42);
          g.quadraticCurveTo(px, py, px + pw / 2, py);
          g.quadraticCurveTo(px + pw, py, px + pw, py + pw * 0.42);
          g.lineTo(px + pw, py + ph); g.closePath(); g.clip();
        }
        const grd = g.createLinearGradient(0, py, 0, py + ph);
        grd.addColorStop(0, B.lit[0]);
        grd.addColorStop(0.6, B.lit[1]);
        grd.addColorStop(1, '#7a4a22');
        g.fillStyle = grd;
        g.globalAlpha = 0.95;
        g.fillRect(px, py, pw, ph);
        g.globalAlpha = 1;
        // étagères et silhouettes de produits
        g.fillStyle = 'rgba(24,14,6,0.78)';
        for (let s = 0; s < 3; s++) {
          const sy = py + ph * (0.26 + s * 0.24);
          g.fillRect(px, sy, pw, my(0.06));
          for (let c = 0; c < 8; c++) {
            const bw2 = pw / 10 * (0.7 + r() * 0.7);
            g.fillRect(px + (c + 0.3) * (pw / 8), sy - ph * (0.08 + r() * 0.09), bw2, ph * (0.08 + r() * 0.09));
          }
        }
        // montants
        g.fillStyle = 'rgba(0,0,0,0.9)';
        for (let m = 1; m < mullions; m++) g.fillRect(px + (m / mullions) * pw - 4, py, 8, ph);
        g.fillRect(px, py + ph * 0.42 - 3, pw, 6);
        g.restore();
      } else {
        // cadre
        g.fillStyle = '#14161a';
        g.fillRect(px - mx(0.12), py - my(0.12), pw + mx(0.24), ph + my(0.24));
        g.fillStyle = shade(B.trim, 0.9);
        g.fillRect(px - mx(0.06), py - my(0.06), pw + mx(0.12), my(0.05));
        g.save();
        if (arch) {
          g.beginPath();
          g.moveTo(px, py + ph); g.lineTo(px, py + pw * 0.42);
          g.quadraticCurveTo(px, py, px + pw / 2, py);
          g.quadraticCurveTo(px + pw, py, px + pw, py + pw * 0.42);
          g.lineTo(px + pw, py + ph); g.closePath(); g.clip();
        } else {
          g.beginPath(); g.rect(px, py, pw, ph); g.clip();
        }
        const grd = g.createLinearGradient(px, py, px + pw * 0.4, py + ph);
        grd.addColorStop(0, '#3a5568');
        grd.addColorStop(0.45, '#15222c');
        grd.addColorStop(1, B.wall === 'metal' ? '#2b3a46' : '#2e4a5c');
        g.fillStyle = grd;
        g.fillRect(px, py, pw, ph);
        // reflets
        g.fillStyle = 'rgba(190,225,255,0.15)';
        g.beginPath();
        g.moveTo(px + pw * 0.12, py); g.lineTo(px + pw * 0.3, py);
        g.lineTo(px + pw * 0.05, py + ph); g.lineTo(px - pw * 0.1, py + ph);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(190,225,255,0.08)';
        g.beginPath();
        g.moveTo(px + pw * 0.45, py); g.lineTo(px + pw * 0.52, py);
        g.lineTo(px + pw * 0.3, py + ph); g.lineTo(px + pw * 0.2, py + ph);
        g.closePath(); g.fill();
        // affiches collées côté vitrine
        for (let p = 0; p < 3; p++) {
          if (r() > 0.55) {
            const ax2 = px + pw * (0.12 + p * 0.3), ay2 = py + ph * (0.58 + r() * 0.14);
            g.fillStyle = ['#e8d8a8', B.accent, '#d8d8d8'][p % 3];
            g.globalAlpha = 0.75;
            g.fillRect(ax2, ay2, pw * 0.15, ph * 0.22);
            g.globalAlpha = 1;
          }
        }
        // montants et traverse
        g.fillStyle = '#14161a';
        for (let m = 1; m < mullions; m++) g.fillRect(px + (m / mullions) * pw - 5, py, 10, ph);
        g.fillRect(px, py + ph * 0.42 - 3, pw, 6);
        // rebord et plantes
        g.fillStyle = '#2a2c30';
        g.fillRect(px - mx(0.16), py + ph + my(0.08), pw + mx(0.32), my(0.1));
        for (let p = 0; p < 2; p++) {
          const lx = px + pw * (0.16 + p * 0.16), ly = py + ph - my(0.18);
          g.fillStyle = '#2f5a30';
          g.beginPath(); g.ellipse(lx, ly - my(0.16), mx(0.13), my(0.2), 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#8a5a3a';
          g.fillRect(lx - mx(0.07), ly - my(0.05), mx(0.14), my(0.12));
        }
        g.restore();
        // encadrement cintré en pierre
        if (arch) {
          g.strokeStyle = shade(B.trim, 0.95);
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(px - 6, py + ph); g.lineTo(px - 6, py + pw * 0.42);
          g.quadraticCurveTo(px - 6, py - 6, px + pw / 2, py - 6);
          g.quadraticCurveTo(px + pw + 6, py - 6, px + pw + 6, py + pw * 0.42);
          g.lineTo(px + pw + 6, py + ph); g.stroke();
        }
      }
    };
    for (const [x, y, w, h, mul, arch] of wins) drawPane(x, y, w, h, mul, arch);

    // --- rideau métallique ---
    if (shutter) {
      const [sx, sy, sw, sh] = shutter;
      const px = mx(sx), py = my(sy), pw = mx(sw), ph = my(sh);
      if (emissive) {
        g.fillStyle = 'rgba(180,200,220,0.12)';
        g.fillRect(px, py, pw, ph);
      } else {
        g.fillStyle = '#16191d';
        g.fillRect(px - mx(0.1), py - my(0.28), pw + mx(0.2), my(0.3));
        g.fillStyle = '#59616a';
        g.fillRect(px - mx(0.1), py, pw + mx(0.2), ph);
        const slatH = my(0.14);
        for (let yy = 0; yy < ph; yy += slatH) {
          const grd = g.createLinearGradient(0, py + yy, 0, py + yy + slatH);
          grd.addColorStop(0, '#7b848d');
          grd.addColorStop(0.5, '#5a626b');
          grd.addColorStop(1, '#3a4148');
          g.fillStyle = grd;
          g.fillRect(px, py + yy, pw, slatH - 1.5);
        }
        // affiches et tag sur le rideau
        g.fillStyle = B.accent;
        g.globalAlpha = 0.85;
        g.fillRect(px + pw * 0.12, py + ph * 0.3, pw * 0.28, ph * 0.32);
        g.fillStyle = '#e8e2d2';
        g.fillRect(px + pw * 0.56, py + ph * 0.42, pw * 0.22, ph * 0.26);
        g.globalAlpha = 1;
      }
    }

    // --- portes ---
    for (const [x, y, w, h, isGlass] of doors) {
      const px = mx(x), py = my(y), pw = mx(w), ph = my(h);
      if (emissive) {
        g.fillStyle = isGlass ? 'rgba(255,214,150,0.85)' : 'rgba(255,200,130,0.75)';
        g.fillRect(px, py, pw, ph);
        g.fillStyle = 'rgba(0,0,0,0.85)';
        g.fillRect(px + pw / 2 - 3, py, 6, ph);
        g.fillRect(px + pw * 0.5 - 3, py, 6, ph);
        g.fillRect(px - 5, py - 7, pw + 10, 9);
      } else {
        g.fillStyle = '#101418';
        g.fillRect(px - mx(0.1), py - my(0.1), pw + mx(0.2), ph + my(0.1));
        g.fillStyle = shade(B.trim, 0.95);
        g.fillRect(px - mx(0.08), py - my(0.08), pw + mx(0.16), my(0.07));
        const dgr = g.createLinearGradient(px, py, px + pw, py + ph);
        dgr.addColorStop(0, '#3c5e72');
        dgr.addColorStop(0.5, '#15242e');
        dgr.addColorStop(1, '#27414f');
        g.fillStyle = dgr;
        g.fillRect(px, py, pw, ph);
        g.fillStyle = isGlass ? '#1c2a33' : '#222018';
        if (!isGlass) { g.globalAlpha = 0.35; g.fillRect(px, py, pw, ph); g.globalAlpha = 1; }
        g.fillStyle = '#12161a';
        g.fillRect(px + pw / 2 - 3, py, 6, ph);
        if (w > 1.4) { g.fillRect(px + pw / 2 - 5, py, 10, ph); }
        g.fillRect(px, py + ph * 0.52, pw, 5);
        g.fillStyle = 'rgba(190,225,255,0.16)';
        g.beginPath();
        g.moveTo(px + pw * 0.15, py); g.lineTo(px + pw * 0.35, py);
        g.lineTo(px + pw * 0.08, py + ph); g.lineTo(px - pw * 0.08, py + ph);
        g.closePath(); g.fill();
        // poignée en laiton
        g.fillStyle = '#d8b25a';
        g.fillRect(px + pw * 0.5 - (w > 1.4 ? 12 : 7), py + ph * 0.42, 6, my(0.36));
        if (w > 1.4) g.fillRect(px + pw * 0.5 + 6, py + ph * 0.42, 6, my(0.36));
        // affiche « OUVERT »
        g.fillStyle = B.accent;
        g.fillRect(px + pw * 0.14, py + ph * 0.14, pw * 0.72, my(0.2));
        g.fillStyle = B.bg;
        g.font = `800 ${Math.round(my(0.14))}px Arial, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('OUVERT', px + pw * 0.5, py + ph * 0.14 + my(0.1));
      }
    }

    // --- colonnes du portique ---
    for (const [cx0, cw] of columns) {
      const px = mx(cx0), pw = mx(cw);
      if (emissive) continue;
      const grd = g.createLinearGradient(px, 0, px + pw, 0);
      grd.addColorStop(0, shade(B.trim, 0.7));
      grd.addColorStop(0.45, shade(B.trim, 1.08));
      grd.addColorStop(1, shade(B.trim, 0.6));
      g.fillStyle = grd;
      g.fillRect(px, my(1.06), pw, my(3.8));
      g.fillStyle = shade(B.trim, 1.1);
      g.fillRect(px - mx(0.05), my(1.06), pw + mx(0.1), my(0.16));
      g.fillRect(px - mx(0.05), my(4.7), pw + mx(0.1), my(0.16));
    }

    // --- cageots de produits devant l'épicerie ---
    if (crates) {
      const cx0 = 0.55, cw = Wm - 3.6;
      const px = mx(cx0), pw = mx(cw), py = my(4.2);
      if (!emissive) {
        const n = 3;
        for (let k = 0; k < n; k++) {
          const bx = px + (k / n) * pw + 4, bw2 = pw / n - 8;
          g.fillStyle = '#6b4a2c';
          g.fillRect(bx, py, bw2, my(0.62));
          g.fillStyle = '#8a6238';
          g.fillRect(bx, py, bw2, my(0.08));
          const cols = ['#d84a2a', '#e8a62a', '#5a9a3a', '#7a3a8a', '#c84a5a', '#e8d24a'];
          for (let c = 0; c < 14; c++) {
            g.fillStyle = cols[(c + k) % cols.length];
            g.beginPath();
            g.arc(bx + 6 + (c % 7) * (bw2 - 12) / 6.4, py + my(0.12) + Math.floor(c / 7) * my(0.22), my(0.09), 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }

    // --- applique murale au-dessus de la vitrine ---
    const lx = Wm * 0.5;
    if (emissive) {
      const lg = g.createRadialGradient(mx(lx), my(1.2), 0, mx(lx), my(1.2), mx(1.0));
      lg.addColorStop(0, 'rgba(255,220,150,0.8)');
      lg.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = lg;
      g.fillRect(mx(lx - 1), my(1.2) - mx(1), mx(2), mx(2));
    } else {
      g.fillStyle = '#1c1f24';
      g.fillRect(mx(lx - 0.3), my(1.14), mx(0.6), my(0.1));
      g.fillStyle = '#ffe2a8';
      g.fillRect(mx(lx - 0.2), my(1.22), mx(0.4), my(0.08));
    }
  };
  const map = canvasTexture(W, H, (g) => drawBase(g, false), { repeat: true });
  const emissiveMap = canvasTexture(W, H, (g) => drawBase(g, true), { repeat: true });
  return { map, emissiveMap, tileW: Wm, tileH: 5.2, variant: vi };
}

/* Atlas d'enseignes : 8 x 8 = 64 enseignes de commerces différentes,     */
/* dessinées dans une seule texture (un seul appel de rendu en ville).    */
const SIGN_NAMES = [
  'LE PETIT BRIQUET', 'BOULANGERIE DORÉE', 'FLEURS & CIE', 'LIBRAIRIE DU COIN', 'PHARMACIE VERTE', 'MODE URBANE', 'PIZZERIA VOLCANO', 'TABAC PRESSE',
  'OPTIQUE LUMIÈRE', 'CHARCUTERIE MARCEL', 'STUDIO TATOUAGE', 'ÉPICERIE SOLAIRE', 'BAR LE TORNADE', 'TRAITEUR WOK', 'GALERIE 9', 'TÉLÉPHONIE EXPRESS',
  'CAVISTE DU PORT', 'FROMAGERIE FINE', 'GLACIER POLAIRE', 'CRÊPERIE BRETONNE', 'SUSHI KOI', 'BURGER STATION', 'COIFFURE MODERNE', 'BARBIER NOVA',
  'PRESSING ÉCLAIR', 'CORDONNERIE PAUL', 'BIJOUTERIE OR', 'MERCERIE LILI', 'PAPETERIE BLEUE', 'JOUETS MAGIQUES', 'SPORT EXTREME', 'SALLE DE FITNESS',
  'AUTO-ÉCOLE ROUTE', 'AGENCE IMMO SUD', 'BANQUE RIVIERA', 'ASSURANCES AZUR', 'VOYAGES LAGON', 'CINÉMA REX', 'THÉÂTRE DES ARTS', 'ÉCOLE DE DANSE',
  'MUSIQUE & CO', 'INFORMATIQUE PRO', 'GAME ZONE', 'TÉLÉVISION PLUS', 'MEUBLES DÉPÔT', 'DÉCOR & MAISON', 'CUISINES IDÉAL', 'QUINCAILLERIE MAX',
  'PRIMEUR DU MARCHÉ', 'POISSONNERIE ANCRAGE', 'VÉTÉRINAIRE CLINIC', 'CABINET DENTAIRE', 'CABINET MÉDICAL', 'NOTAIRE DU CENTRE', 'AVOCAT CONSEIL', 'GARAGE DU COIN',
  'STATION SERVICE 24', 'LAVERIE BULLE', 'HÔTEL MERIDIAN', 'AUBERGE DU PARC', 'PUB SHAMROCK', 'BRASSERIE CENTRALE', 'CHOCOLATIER SUCRÉ', 'ATELIER CADEAUX',
];
const SIGN_PALETTES = [
  ['#0b1026', '#ffb347', '#ffffff'], ['#2a0d0d', '#ff6b6b', '#ffe8d0'], ['#0c2416', '#8ef0b0', '#ffffff'],
  ['#1c1408', '#ffd166', '#fff4dc'], ['#101c2a', '#7cc4ff', '#ffffff'], ['#1c0a24', '#ff7bdc', '#ffffff'],
  ['#141414', '#f2f2f2', '#ffd166'], ['#08201e', '#7be8d8', '#ffffff'],
];
const SIGN_GLYPHS = ['circle', 'star', 'diamond', 'ring', 'triangle', 'leaf'];

export function createSignAtlas() {
  const cols = 8, rows = 8;
  const cw = 512, ch = 256;   // cellules 2x plus fines qu'avant (256x128)
  const K = cw / 256;
  const map = canvasTexture(cw * cols, ch * rows, (g) => {
    const r = makeRng(31337);
    for (let i = 0; i < cols * rows; i++) {
      const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch;
      const pal = SIGN_PALETTES[i % SIGN_PALETTES.length];
      const name = SIGN_NAMES[i % SIGN_NAMES.length];
      g.save();
      g.translate(ox, oy);
      g.scale(K, K);
      const W = 256, H = 128;
      g.beginPath(); g.rect(0, 0, W, H); g.clip();
      const grd = g.createLinearGradient(0, 0, W, H);
      grd.addColorStop(0, pal[0]);
      grd.addColorStop(1, shade(pal[0], 1.9));
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      // liseré lumineux
      g.strokeStyle = pal[1];
      g.lineWidth = 6;
      g.strokeRect(5, 5, W - 10, H - 10);
      // logo : cercle coloré avec un glyphe simple
      const lx = 42, ly = H / 2;
      g.fillStyle = pal[1];
      g.beginPath(); g.arc(lx, ly, 25, 0, Math.PI * 2); g.fill();
      g.fillStyle = pal[0];
      const glyph = SIGN_GLYPHS[i % SIGN_GLYPHS.length];
      if (glyph === 'circle') { g.beginPath(); g.arc(lx, ly, 11, 0, Math.PI * 2); g.fill(); }
      else if (glyph === 'star') {
        g.beginPath();
        for (let p = 0; p < 10; p++) { const a = -Math.PI / 2 + p * Math.PI / 5; const rr = p % 2 ? 6 : 15; g.lineTo(lx + Math.cos(a) * rr, ly + Math.sin(a) * rr); }
        g.closePath(); g.fill();
      } else if (glyph === 'diamond') {
        g.beginPath(); g.moveTo(lx, ly - 15); g.lineTo(lx + 12, ly); g.lineTo(lx, ly + 15); g.lineTo(lx - 12, ly); g.closePath(); g.fill();
      } else if (glyph === 'triangle') {
        g.beginPath(); g.moveTo(lx, ly - 15); g.lineTo(lx + 14, ly + 12); g.lineTo(lx - 14, ly + 12); g.closePath(); g.fill();
      } else if (glyph === 'leaf') {
        g.beginPath(); g.ellipse(lx, ly, 8, 15, 0.5, 0, Math.PI * 2); g.fill();
      } else {
        g.lineWidth = 6; g.strokeStyle = pal[0]; g.beginPath(); g.arc(lx, ly, 12, 0, Math.PI * 2); g.stroke();
      }
      // nom du commerce
      g.fillStyle = pal[2];
      g.shadowColor = pal[1];
      g.shadowBlur = 10;
      g.font = `900 ${name.length > 16 ? 23 : 27}px "Arial Black", Impact, sans-serif`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(name, 78, H * 0.44, W - 92);
      g.shadowBlur = 0;
      // sous-ligne décorative
      g.fillStyle = pal[1];
      g.fillRect(78, H * 0.7, Math.min(W - 100, 30 + r() * 120), 4);
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.font = '700 12px Arial, sans-serif';
      g.fillText('OUVERT · NOVA CITY', 78, H * 0.83, W - 92);
      g.restore();
    }
  }, { repeat: false });
  return { map, cols, rows };
}

/* ------------------------------------------------------------------ */
/* Enseignes, panneaux, particules                                     */
/* ------------------------------------------------------------------ */

export function createBillboardTexture(kind) {
  const data = {
    nova: { bg1: '#0b1026', bg2: '#27225f', accent: '#ffb347', title: 'NOVA CITY', sub: 'LA VILLE NE DORT JAMAIS' },
    lumen: { bg1: '#03201f', bg2: '#0e6b60', accent: '#8fffe0', title: 'LUMEN', sub: 'VOIR AUTREMENT' },
    orbit: { bg1: '#1b052c', bg2: '#7a1b80', accent: '#ff70d9', title: 'ORBIT FM', sub: '98.6 · EN DIRECT' },
    electric: { bg1: '#071526', bg2: '#0b3b67', accent: '#55d6ff', title: 'ÉLECTRIQUE 24H', sub: 'BORNES DE RECHARGE' },
    coliseum: { bg1: '#2b0a0a', bg2: '#8c1c1c', accent: '#ffd166', title: 'COLISÉUM', sub: 'LIVE · SAMEDI 21H' },
    atelier: { bg1: '#1c1408', bg2: '#5c3b12', accent: '#ffc857', title: 'ATELIER MALIK', sub: 'RÉPARATION · PIÈCES AUTO' },
  }[kind] || { bg1: '#101322', bg2: '#34406b', accent: '#ffffff', title: 'NOVA', sub: 'CITY' };
  return canvasTexture(768, 384, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, data.bg1);
    grd.addColorStop(1, data.bg2);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    const r = makeRng(kind.length * 811 + 5);
    if (kind === 'orbit') {
      for (let i = 0; i < 5; i++) {
        g.strokeStyle = `rgba(255,112,217,${0.5 - i * 0.07})`;
        g.lineWidth = 6;
        g.beginPath();
        g.ellipse(600, 110, 120 - i * 16, 200 - i * 28, -0.4, 0, Math.PI * 2);
        g.stroke();
      }
    } else if (kind === 'lumen') {
      const rg = g.createRadialGradient(100, 300, 10, 100, 300, 260);
      rg.addColorStop(0, 'rgba(143,255,224,0.55)');
      rg.addColorStop(1, 'rgba(143,255,224,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
    } else if (kind === 'coliseum') {
      g.fillStyle = 'rgba(255,209,102,0.16)';
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.moveTo(470 + i * 34, h);
        g.lineTo(520 + i * 34, 150);
        g.lineTo(550 + i * 34, 150);
        g.lineTo(510 + i * 34, h);
        g.closePath();
        g.fill();
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const bh = 40 + r() * 180;
        g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`;
        g.fillRect(420 + i * 28, h - bh, 22, bh);
      }
    }
    g.fillStyle = data.accent;
    g.fillRect(44, 48, 10, 68);
    g.font = '900 82px "Arial Black", Impact, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff';
    g.shadowColor = data.accent;
    g.shadowBlur = 22;
    g.fillText(data.title, 70, 112, 660);
    g.shadowBlur = 0;
    g.fillStyle = data.accent;
    g.font = '700 32px "Arial", "Helvetica Neue", sans-serif';
    g.fillText(data.sub, 72, 164, 650);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(72, 330, 624, 3);
    g.font = '600 22px "Arial", sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(kind === 'atelier' ? 'OUVERT 7J/7 · QUARTIER EST' : 'NOVA CITY · TOUJOURS PLUS HAUT', 72, 360);
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 6;
    g.strokeRect(4, 4, w - 8, h - 8);
  }, { repeat: false });
}

export function createSignTexture(text, color = '#ffd166', bg = '#0b0d12', sub = '') {
  return canvasTexture(512, 160, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 18;
    g.font = `900 ${sub ? 60 : 78}px "Arial Black", Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, sub ? 66 : 82, w - 50);
    if (sub) {
      g.shadowBlur = 0;
      g.font = '600 24px "Arial", sans-serif';
      g.fillStyle = '#ffffff';
      g.fillText(sub, w / 2, 122, w - 70);
    }
  }, { repeat: false });
}

export function createGlowTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.2, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, { repeat: false });
}

export function createSmokeTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const r = makeRng(8);
    for (let i = 0; i < 16; i++) {
      const x = 30 + r() * 68;
      const y = 30 + r() * 68;
      const rad = 18 + r() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(255,255,255,0.28)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, { repeat: false });
}

export function createFlashTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const c = w / 2;
    const grd = g.createRadialGradient(c, c, 0, c, c, c);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.18, 'rgba(255,240,190,0.95)');
    grd.addColorStop(0.4, 'rgba(255,180,70,0.45)');
    grd.addColorStop(1, 'rgba(255,140,30,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,244,210,0.9)';
    g.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 12, c + Math.sin(a) * 12);
      g.lineTo(c + Math.cos(a) * (i % 2 ? 40 : 62), c + Math.sin(a) * (i % 2 ? 40 : 62));
      g.stroke();
    }
  }, { repeat: false });
}

export function createRingTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const c = w / 2;
    g.strokeStyle = 'rgba(255,255,255,1)';
    g.lineWidth = 16;
    g.beginPath(); g.arc(c, c, c - 22, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.arc(c, c, c - 46, 0, Math.PI * 2); g.stroke();
  }, { repeat: false });
}

export function createMarkerIconTexture(letter, color) {
  return canvasTexture(128, 128, (g, w, h) => {
    const c = w / 2;
    g.clearRect(0, 0, w, h);
    g.shadowColor = color;
    g.shadowBlur = 16;
    g.fillStyle = color;
    g.beginPath();
    g.arc(c, c, 46, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(8,10,16,0.9)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(c, c, 46, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#0a0c12';
    g.font = '900 62px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, c, c + 4);
  }, { repeat: false });
}
