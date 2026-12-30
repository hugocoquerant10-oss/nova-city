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
  t.anisotropy = 8;
  t.flipY = flipY;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* Ground textures                                                     */
/* ------------------------------------------------------------------ */

export function createAsphaltTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(11);
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#292c31'); bg.addColorStop(0.5, '#24272c'); bg.addColorStop(1, '#2a2d33');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // poussière fine d'agrégats
    for (let i = 0; i < 26000; i++) {
      const s = r() * 1.7 + 0.4;
      const v = 22 + r() * 46;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 5) | 0},${0.25 + r() * 0.35})`;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // gravillons (formes arrondies) et éclats clairs
    for (let i = 0; i < 5500; i++) {
      const v = 46 + r() * 70;
      const s = 1.2 + r() * 2.6;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 5) | 0},${0.2 + r() * 0.32})`;
      g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 900; i++) {
      const v = 120 + r() * 80;
      const s = 1 + r() * 2.2;
      g.fillStyle = `rgba(${v | 0},${(v - 4) | 0},${(v - 18) | 0},${0.18 + r() * 0.26})`;
      g.beginPath(); g.ellipse(r() * w, r() * h, s, s * 0.7, r() * 3, 0, Math.PI * 2); g.fill();
    }
    // taches d'usure, d'huile et reprises
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 120;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(${8 + r() * 16},${9 + r() * 16},${12 + r() * 16},0.2)`);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // fissures fines ramifiées
    for (let i = 0; i < 8; i++) {
      let x = r() * w, y = r() * h;
      const steps = 5 + Math.floor(r() * 7);
      const dxs = [];
      for (let k = 0; k < steps; k++) dxs.push((r() - 0.5) * 70);
      g.strokeStyle = `rgba(8,9,11,${0.3 + r() * 0.3})`;
      g.lineWidth = 1 + r() * 1.4;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < steps; k++) { x += dxs[k]; y += (r() - 0.5) * 70; g.lineTo(x, y); }
      g.stroke();
      g.strokeStyle = 'rgba(150,154,160,0.12)';
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x + 2, y + 1); g.lineTo(x + 2 + (r() - 0.5) * 40, y + 1 + (r() - 0.5) * 40); g.stroke();
    }
    // reprises au goudron (traits sombres brillants)
    for (let i = 0; i < 8; i++) {
      let x = r() * w, y = r() * h, a = r() * Math.PI * 2;
      g.strokeStyle = `rgba(10,11,13,${0.34 + r() * 0.24})`;
      g.lineWidth = 2 + r() * 4;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * (30 + r() * 50); y += Math.sin(a) * (30 + r() * 50); g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function createSidewalkTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(22);
    g.fillStyle = '#9c9991';
    g.fillRect(0, 0, w, h);
    const N = 4, cell = w / N;
    // chaque dalle a sa teinte et ses nuances
    for (let ix = 0; ix < N; ix++) {
      for (let iy = 0; iy < N; iy++) {
        const v = 148 + r() * 22;
        g.fillStyle = `rgba(${v | 0},${(v - 2) | 0},${(v - 9) | 0},0.5)`;
        g.fillRect(ix * cell, iy * cell, cell, cell);
        const grd = g.createLinearGradient(ix * cell, iy * cell, ix * cell + cell, iy * cell + cell);
        grd.addColorStop(0, 'rgba(255,255,250,0.07)');
        grd.addColorStop(0.5, 'rgba(255,255,250,0)');
        grd.addColorStop(1, 'rgba(20,18,16,0.10)');
        g.fillStyle = grd;
        g.fillRect(ix * cell, iy * cell, cell, cell);
      }
    }
    // grain fin (sable, micas)
    for (let i = 0; i < 12000; i++) {
      const v = 96 + r() * 100;
      g.fillStyle = `rgba(${v | 0},${(v - 2) | 0},${(v - 9) | 0},${0.12 + r() * 0.22})`;
      const s = r() * 2.6 + 0.5;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // joints entre dalles : trait sombre + chanfrein clair + mousse discrète
    for (let i = 0; i <= N; i++) {
      const p = (i / N) * w;
      const seam = (x0, y0, x1, y1, horiz) => {
        g.strokeStyle = 'rgba(42,41,38,0.72)';
        g.lineWidth = 6;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = 'rgba(214,210,200,0.34)';
        g.lineWidth = 2;
        g.beginPath();
        if (horiz) { g.moveTo(x0, y0 + 5); g.lineTo(x1, y1 + 5); } else { g.moveTo(x0 + 5, y0); g.lineTo(x1 + 5, y1); }
        g.stroke();
        // petits éclats le long du joint
        for (let k = 0; k < 26; k++) {
          const t = r();
          const ex = x0 + (x1 - x0) * t + (horiz ? 0 : (r() - 0.5) * 12);
          const ey = y0 + (y1 - y0) * t + (horiz ? (r() - 0.5) * 12 : 0);
          g.fillStyle = `rgba(${r() < 0.5 ? '70,96,52' : '40,38,34'},${0.16 + r() * 0.22})`;
          g.beginPath(); g.arc(ex, ey, 1 + r() * 3.4, 0, Math.PI * 2); g.fill();
        }
      };
      seam(p, 0, p, h, false);
      seam(0, p, w, p, true);
    }
    // taches : gomme, eau, feuilles écrasées
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 46;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      const kind = r();
      const col = kind < 0.5 ? '48,46,42' : kind < 0.8 ? '40,52,36' : '120,112,100';
      grd.addColorStop(0, `rgba(${col},${0.08 + r() * 0.14})`);
      grd.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = r() * h, rad = 2 + r() * 5;
      g.fillStyle = `rgba(34,34,34,${0.24 + r() * 0.24})`;
      g.beginPath(); g.ellipse(x, y, rad, rad * (0.8 + r() * 0.3), r() * 3, 0, Math.PI * 2); g.fill();
    }
  });
}

export function createConcreteTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(33);
    g.fillStyle = '#62666b';
    g.fillRect(0, 0, w, h);
    // voiles / panneaux de coffrage avec légères nuances
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * (w / 4), y = Math.floor(i / 4) * (h / 4);
      const v = r();
      g.fillStyle = v > 0.5 ? `rgba(206,212,218,${0.04 + r() * 0.06})` : `rgba(26,30,34,${0.04 + r() * 0.07})`;
      g.fillRect(x, y, w / 4, h / 4);
    }
    // grain et pores
    for (let i = 0; i < 10000; i++) {
      const v = 70 + r() * 70;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 5) | 0},${0.12 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, r() * 3.4 + 0.8, r() * 3.4 + 0.8);
    }
    for (let i = 0; i < 650; i++) {
      const x = r() * w, y = r() * h, rad = 0.8 + r() * 2.6;
      g.fillStyle = `rgba(28,30,34,${0.2 + r() * 0.3})`;
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    // joints de panneaux
    g.strokeStyle = 'rgba(20,22,25,0.45)';
    g.lineWidth = 4;
    for (let i = 0; i <= 2; i++) {
      const p = (i / 2) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
    g.strokeStyle = 'rgba(210,214,218,0.16)';
    g.lineWidth = 1.5;
    for (let i = 0; i <= 2; i++) {
      const p = (i / 2) * w + 3;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
    // coulures et traces d'humidité
    for (let i = 0; i < 20; i++) {
      const x = r() * w, y = r() * h, len = 40 + r() * 180, wd = 4 + r() * 16;
      const grd = g.createLinearGradient(0, y, 0, y + len);
      grd.addColorStop(0, `rgba(24,26,28,${0.1 + r() * 0.14})`);
      grd.addColorStop(1, 'rgba(24,26,28,0)');
      g.fillStyle = grd;
      g.fillRect(x, y, wd, len);
    }
    // fissures fines
    for (let i = 0; i < 7; i++) {
      let x = r() * w, y = r() * h;
      g.strokeStyle = `rgba(18,20,23,${0.22 + r() * 0.24})`;
      g.lineWidth = 0.8 + r() * 0.8;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function createGrassTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(44);
    g.fillStyle = '#3d6a36';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      const gr = 70 + r() * 70;
      g.fillStyle = `rgba(${25 + r() * 35},${gr},${30 + r() * 30},${0.25 + r() * 0.35})`;
      const x = r() * w;
      const y = r() * h;
      g.fillRect(x, y, 1.5, 4 + r() * 5);
    }
    for (let i = 0; i < 18; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 25 + r() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(20,48,20,0.25)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createGravelTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(55);
    g.fillStyle = '#a39176';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const v = 120 + r() * 80;
      g.fillStyle = `rgba(${v},${v - 12},${v - 30},${0.3 + r() * 0.3})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Facades                                                             */
/* ------------------------------------------------------------------ */

const FACADE_STYLES = {
  glassBlue: { kind: 'glass', base: '#173650', hi: '#2e6588', frame: '#101d28', lit: ['#ffd58a', '#ffe8bf', '#8fd3ff'], litP: 0.3 },
  glassTeal: { kind: 'glass', base: '#123f41', hi: '#2c7b78', frame: '#0c2226', lit: ['#ffe0a3', '#a8f0e0', '#ffd08a'], litP: 0.26 },
  modernDark: { kind: 'glass', base: '#1d252d', hi: '#36495a', frame: '#0c1116', lit: ['#ffe9be', '#bfe4ff', '#ffd28f'], litP: 0.34, spandrel: 0.42 },
  modernWhite: { kind: 'frame', base: '#c9c7c0', panel: '#e0ddd5', frame: '#232b31', glassA: '#1a2a37', glassB: '#35566f', lit: ['#ffe2a8', '#c8e6ff'], litP: 0.32 },
  concreteWarm: { kind: 'frame', base: '#9f907d', panel: '#b4a591', frame: '#5f5446', glassA: '#182630', glassB: '#2f4858', lit: ['#ffd08a', '#ffe3b3'], litP: 0.24 },
  concreteCool: { kind: 'frame', base: '#828b92', panel: '#a3abb1', frame: '#3f484f', glassA: '#16232c', glassB: '#2f4a5b', lit: ['#ffe6b5', '#c7e2f6'], litP: 0.25 },
  brickRed: { kind: 'frame', base: '#7b4032', panel: '#8f4d3d', frame: '#d8c3a5', glassA: '#141f28', glassB: '#2a4050', lit: ['#ffd18a', '#ffe2b0'], litP: 0.27, brick: true },
  brickBrown: { kind: 'frame', base: '#624536', panel: '#775544', frame: '#c9b594', glassA: '#141f28', glassB: '#2a4050', lit: ['#ffd18a', '#ffe2b0'], litP: 0.25, brick: true },
  warehouse: { kind: 'warehouse', base: '#5e6669', panel: '#727c80', frame: '#2d3438', lit: ['#ffe3aa'], litP: 0.14 },
};

export const FACADE_TILE = 13; // world metres covered by one 4x4-window texture tile

export function createFacadeSet(styleName) {
  const S = FACADE_STYLES[styleName];
  const SZ = 512;
  const cell = SZ / 4;

  const map = canvasTexture(SZ, SZ, (g) => {
    const r = makeRng(styleName.length * 977 + 13);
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
            cg.addColorStop(0, '#3b7ca3');
            cg.addColorStop(0.5, S.hi);
            cg.addColorStop(1, S.base);
          } else {
            cg.addColorStop(0, S.frame);
            cg.addColorStop(0.55, S.base);
            cg.addColorStop(1, S.hi);
          }
          g.fillStyle = cg;
          g.fillRect(x + 5, y + 5, cell - 10, cell - 10);
          // diagonal reflection
          g.save();
          g.beginPath();
          g.rect(x + 5, y + 5, cell - 10, cell - 10);
          g.clip();
          g.fillStyle = `rgba(180,225,255,${0.05 + r() * 0.1})`;
          g.beginPath();
          g.moveTo(x + r() * cell, y);
          g.lineTo(x + r() * cell + 34, y);
          g.lineTo(x + r() * cell - 30, y + cell);
          g.lineTo(x + r() * cell - 64, y + cell);
          g.closePath();
          g.fill();
          g.restore();
          // spandrel band at bottom of floor
          const sp = cell * (S.spandrel || 0.2);
          g.fillStyle = S.frame;
          g.fillRect(x, y + cell - sp, cell, sp);
        }
      }
      // mullions
      g.strokeStyle = S.frame;
      g.lineWidth = 7;
      for (let i = 0; i <= 4; i++) {
        g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, SZ); g.stroke();
        g.beginPath(); g.moveTo(0, i * cell); g.lineTo(SZ, i * cell); g.stroke();
      }
    } else if (S.kind === 'frame') {
      if (S.brick) {
        g.fillStyle = S.base;
        g.fillRect(0, 0, SZ, SZ);
        for (let y = 0; y < SZ; y += 10) {
          for (let x = (Math.floor(y / 10) % 2) * 14; x < SZ; x += 28) {
            const v = r();
            g.fillStyle = v > 0.5 ? S.panel : S.base;
            g.globalAlpha = 0.55 + r() * 0.4;
            g.fillRect(x + 1, y + 1, 26, 8);
          }
        }
        g.globalAlpha = 1;
      } else {
        // stone blocks
        for (let fy = 0; fy < 8; fy++) {
          for (let fx = 0; fx < 4; fx++) {
            const v = 0.82 + r() * 0.3;
            g.fillStyle = r() > 0.5 ? S.panel : S.base;
            g.globalAlpha = Math.min(1, v - 0.2);
            g.fillRect(fx * (cell) + ((fy % 2) * cell) / 2, fy * 64, cell, 64);
          }
        }
        g.globalAlpha = 1;
      }
      for (let fy = 0; fy < 4; fy++) {
        for (let fx = 0; fx < 4; fx++) {
          const x = fx * cell;
          const y = fy * cell;
          const wx = x + 22;
          const wy = y + 20;
          const ww = cell - 44;
          const wh = cell - 52;
          // stone surround / lintel
          g.fillStyle = S.panel;
          g.fillRect(wx - 10, wy - 12, ww + 20, wh + 28);
          if (S.brick) {
            g.fillStyle = S.frame;
            g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
            g.fillRect(wx - 12, wy + wh + 5, ww + 24, 7); // sill
          }
          const glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
          glass.addColorStop(0, S.glassB);
          glass.addColorStop(0.45, S.glassA);
          glass.addColorStop(1, S.glassB);
          g.fillStyle = glass;
          g.fillRect(wx, wy, ww, wh);
          // curtain / interior
          if (r() > 0.5) {
            g.fillStyle = 'rgba(230,220,200,0.22)';
            g.fillRect(wx, wy, ww * (0.2 + r() * 0.35), wh);
          }
          g.fillStyle = 'rgba(190,225,255,0.12)';
          g.beginPath();
          g.moveTo(wx + r() * ww * 0.6, wy);
          g.lineTo(wx + ww * 0.3 + r() * ww * 0.5, wy);
          g.lineTo(wx + ww * 0.1 + r() * ww * 0.3, wy + wh);
          g.lineTo(wx, wy + wh);
          g.closePath();
          g.fill();
          // mullions
          g.fillStyle = S.brick ? S.frame : '#1c242a';
          g.fillRect(wx + ww / 2 - 2.5, wy, 5, wh);
          g.fillRect(wx, wy + wh * 0.42, ww, 5);
          if (!S.brick) {
            g.strokeStyle = '#161d22';
            g.lineWidth = 4;
            g.strokeRect(wx, wy, ww, wh);
          }
          // occasional AC unit
          if (r() > 0.72) {
            g.fillStyle = '#8b9094';
            g.fillRect(wx + 8 + r() * (ww - 40), wy + wh + 8, 30, 15);
          }
        }
        // floor ledge
        g.fillStyle = 'rgba(30,30,30,0.25)';
        g.fillRect(0, (fy + 1) * cell - 4, SZ, 5);
      }
    } else {
      // warehouse corrugated metal
      const grd = g.createLinearGradient(0, 0, SZ, 0);
      grd.addColorStop(0, S.base);
      grd.addColorStop(0.5, S.panel);
      grd.addColorStop(1, S.base);
      g.fillStyle = grd;
      g.fillRect(0, 0, SZ, SZ);
      for (let x = 0; x < SZ; x += 10) {
        g.fillStyle = 'rgba(15,20,24,0.28)';
        g.fillRect(x, 0, 3, SZ);
        g.fillStyle = 'rgba(220,235,240,0.1)';
        g.fillRect(x + 4, 0, 2, SZ);
      }
      for (let i = 0; i < 60; i++) {
        const x = r() * SZ;
        const w = 8 + r() * 40;
        g.fillStyle = `rgba(80,45,25,${0.05 + r() * 0.12})`;
        g.fillRect(x, r() * SZ * 0.6, w, 60 + r() * 200);
      }
      // high windows
      for (let fx = 0; fx < 4; fx++) {
        const x = fx * cell + 26;
        const y = 36;
        g.fillStyle = S.frame;
        g.fillRect(x - 6, y - 6, cell - 44, 54);
        const glass = g.createLinearGradient(x, y, x + cell, y + 44);
        glass.addColorStop(0, '#3a5568');
        glass.addColorStop(0.5, '#15222c');
        glass.addColorStop(1, '#2f4a5c');
        g.fillStyle = glass;
        g.fillRect(x, y, cell - 56, 42);
        g.fillStyle = S.frame;
        g.fillRect(x + (cell - 56) / 2 - 2, y, 4, 42);
      }
      // horizontal beams
      g.fillStyle = 'rgba(25,30,34,0.55)';
      g.fillRect(0, 112, SZ, 12);
      g.fillRect(0, 380, SZ, 12);
    }

    // grime and vertical weathering
    for (let i = 0; i < 22; i++) {
      const x = r() * SZ;
      const grd = g.createLinearGradient(0, 0, 0, SZ);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(0.7, `rgba(10,10,12,${0.04 + r() * 0.1})`);
      grd.addColorStop(1, `rgba(5,5,6,${0.12 + r() * 0.14})`);
      g.fillStyle = grd;
      g.fillRect(x, 0, 4 + r() * 22, SZ);
    }
  });

  const emissiveMap = canvasTexture(SZ, SZ, (g) => {
    const r = makeRng(styleName.length * 313 + 77);
    g.fillStyle = '#000';
    g.fillRect(0, 0, SZ, SZ);
    if (S.kind === 'warehouse') {
      for (let fx = 0; fx < 4; fx++) {
        if (r() < 0.32) {
          const x = fx * cell + 28;
          const y = 38;
          g.fillStyle = r() > 0.5 ? '#ffe0a4' : '#bcdcff';
          g.fillRect(x, y, cell - 60, 38);
          g.fillStyle = 'rgba(0,0,0,0.55)';
          g.fillRect(x + r() * (cell - 80), y, 8, 38);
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
          g.fillRect(x + 8, y + 8, cell - 16, cell - 16 - cell * (S.spandrel || 0.2));
          // dark mullion lines stay black
          g.fillStyle = '#000';
          g.fillRect(x + (r() > 0.5 ? cell / 2 - 3 : x), y, 6, cell);
          if (r() > 0.5) g.fillRect(x, y + 30 + r() * 50, cell, 5);
          // interior blinds
          g.globalAlpha = 0.35;
          g.fillStyle = '#000';
          g.fillRect(x + 8, y + 8, cell - 16, 10 + r() * 26);
        } else {
          const wx = x + 22;
          const wy = y + 20;
          const ww = cell - 44;
          const wh = cell - 52;
          g.fillRect(wx, wy, ww, wh);
          g.fillStyle = '#000';
          g.fillRect(wx + ww / 2 - 2.5, wy, 5, wh);
          g.globalAlpha = 0.45;
          g.fillRect(wx, wy, ww * (0.15 + r() * 0.3), wh);
          g.globalAlpha = 0.25;
          g.fillRect(wx, wy + wh * 0.42, ww, 5);
        }
        g.globalAlpha = 1;
      }
    }
  });

  return { map, emissiveMap, tileW: FACADE_TILE, tileH: FACADE_TILE };
}

export function createStorefrontSet() {
  const SZ = 1024;
  const H = 512;
  const names = ['CAFÉ NOVA', 'ÉPICERIE', 'TACOS 24', 'VINYLE', 'ATELIER', 'HÔTEL', 'PHARMACIE', 'STUDIO 9'];
  const palettes = [
    ['#f4b23e', '#2a1c12'], ['#e0523f', '#fff2dc'], ['#38c8c0', '#082426'], ['#f5e9d0', '#1c1d22'],
    ['#f0c64a', '#221a10'], ['#ff6f91', '#2a0f1b'], ['#62d98a', '#0c2416'], ['#8ea6ff', '#10162e'],
  ];
  let chosen = [];
  const drawBase = (g, emissive) => {
    const r = makeRng(emissive ? 919 : 424);
    g.fillStyle = emissive ? '#000' : '#2a2c31';
    g.fillRect(0, 0, SZ, H);
    if (!emissive) {
      // upper masonry
      g.fillStyle = '#383b42';
      g.fillRect(0, 0, SZ, H);
      for (let i = 0; i < 900; i++) {
        const v = 40 + r() * 40;
        g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.35)`;
        g.fillRect(r() * SZ, r() * H, 8 + r() * 26, 3 + r() * 8);
      }
    }
    for (let bay = 0; bay < 2; bay++) {
      const x0 = bay * 512;
      const pal = palettes[bay];
      const name = names[bay];
      // sign band
      g.fillStyle = emissive ? pal[0] : '#17191d';
      g.fillRect(x0 + 26, 24, 460, 92);
      g.fillStyle = pal[0];
      g.fillRect(x0 + 26, 24, 460, 6);
      if (emissive) {
        g.globalAlpha = 0.25;
        g.fillStyle = pal[0];
        g.fillRect(x0 + 26, 24, 460, 92);
        g.globalAlpha = 1;
      }
      g.fillStyle = emissive ? '#16120d' : pal[1];
      g.font = '900 58px "Arial Black", Impact, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, x0 + 256, 76, 420);
      // awning
      for (let k = 0; k < 9; k++) {
        g.fillStyle = emissive ? 'rgba(0,0,0,0)' : (k % 2 ? pal[0] : '#e9e2d2');
        if (!emissive) g.fillRect(x0 + 34 + k * 50, 126, 50, 30);
      }
      // pilasters
      if (!emissive) {
        g.fillStyle = '#1c1e22';
        g.fillRect(x0 + 10, 0, 26, H);
        g.fillRect(x0 + 488, 0, 26, H);
        g.fillStyle = '#15171a';
        g.fillRect(x0 + 24, 146, 464, 12);
      }
      // shop windows
      const wx = x0 + 56;
      const wy = 168;
      const ww = 304;
      const wh = 300;
      if (emissive) {
        const grd = g.createLinearGradient(wx, wy, wx, wy + wh);
        grd.addColorStop(0, '#ffe4a8');
        grd.addColorStop(0.55, '#ffc66c');
        grd.addColorStop(1, '#b8742d');
        g.fillStyle = grd;
        g.globalAlpha = 0.92;
        g.fillRect(wx, wy, ww, wh);
        g.globalAlpha = 1;
        // interior silhouettes
        g.fillStyle = 'rgba(20,12,6,0.72)';
        for (let s = 0; s < 3; s++) {
          g.fillRect(wx, wy + 170 + s * 34, ww, 8);
          for (let k = 0; k < 7; k++) {
            g.fillRect(wx + 14 + k * 42 + r() * 8, wy + 130 + s * 34 + r() * 10, 16 + r() * 14, 40 + r() * 12);
          }
        }
        g.fillStyle = 'rgba(0,0,0,0.8)';
        g.fillRect(wx + ww / 2 - 4, wy, 8, wh);
        g.fillRect(wx, wy + 140, ww, 7);
      } else {
        g.fillStyle = '#11181d';
        g.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
        const grd = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
        grd.addColorStop(0, '#38566a');
        grd.addColorStop(0.5, '#15232d');
        grd.addColorStop(1, '#2e4a5c');
        g.fillStyle = grd;
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = '#16191d';
        g.fillRect(wx + ww / 2 - 4, wy, 8, wh);
        g.fillRect(wx, wy + 140, ww, 7);
        // reflection
        g.fillStyle = 'rgba(180,220,255,0.13)';
        g.beginPath();
        g.moveTo(wx + 30, wy);
        g.lineTo(wx + 100, wy);
        g.lineTo(wx + 20, wy + wh);
        g.lineTo(wx - 30, wy + wh);
        g.closePath();
        g.fill();
      }
      // door
      const dx = x0 + 388;
      const dw = 88;
      if (emissive) {
        g.fillStyle = 'rgba(255,200,120,0.75)';
        g.fillRect(dx, 190, dw, 278);
        g.fillStyle = 'rgba(0,0,0,0.8)';
        g.fillRect(dx + dw * 0.48, 190, 6, 278);
        g.fillRect(dx - 4, 184, dw + 8, 8);
      } else {
        g.fillStyle = '#10151a';
        g.fillRect(dx - 8, 182, dw + 16, 294);
        g.fillStyle = '#223642';
        g.fillRect(dx, 190, dw, 278);
        g.fillStyle = '#11161b';
        g.fillRect(dx + dw * 0.48, 190, 6, 278);
      }
      if (!emissive) {
        g.fillStyle = '#b9b3a6';
        g.fillRect(dx + 12, 320, 5, 44);
      }
    }
  };
  let map, emissiveMap;
  map = canvasTexture(SZ, H, (g) => drawBase(g, false), { repeat: true });
  emissiveMap = canvasTexture(SZ, H, (g) => drawBase(g, true), { repeat: true });
  return { map, emissiveMap, tileW: 12, tileH: 5.2 };
}

/* ------------------------------------------------------------------ */
/* Signs, billboards, particle helpers                                 */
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
    // graphic shapes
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
      // skyline bars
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
    // border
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

/* Détail organique du terrain : mottes, touffes et brins d'herbe (tuilable, 1024). */
export function createTerrainDetailTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(91);
    g.fillStyle = '#c9c9c9';
    g.fillRect(0, 0, w, h);
    const wrap = (fn) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    // grandes taches douces : humus, herbe grasse, mousse, terre sèche
    const patchCols = ['56,66,42', '246,248,236', '176,192,132', '120,104,72', '222,228,190'];
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 18 + r() * 96;
      const col = patchCols[Math.floor(r() * patchCols.length)];
      const a = 0.04 + r() * 0.09;
      wrap((ox, oy) => {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        grd.addColorStop(0, `rgba(${col},${a})`); grd.addColorStop(0.6, `rgba(${col},${a * 0.45})`); grd.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grd; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      });
    }
    // mottes et petits amas (clair / sombre)
    for (let i = 0; i < 400; i++) {
      const x = r() * w, y = r() * h, rad = 5 + r() * 22;
      const dark = r() < 0.45;
      const v = dark ? 70 + r() * 50 : 180 + r() * 62;
      const a = 0.06 + r() * 0.13;
      const ry = rad * (0.5 + r() * 0.45), rot = r() * 3, t = r();
      wrap((ox, oy) => {
        g.fillStyle = `rgba(${v | 0},${(v * 0.985) | 0},${(v * 0.84) | 0},${a})`;
        g.beginPath(); g.ellipse(x + ox, y + oy, rad, ry, rot, 0, Math.PI * 2); g.fill();
      });
    }
    // petits cailloux et grains de terre claire
    for (let i = 0; i < 190; i++) {
      const x = r() * w, y = r() * h, rad = 1 + r() * 3.4;
      const light = r() < 0.55;
      const col = light ? '226,220,200' : '84,72,52';
      const a = 0.25 + r() * 0.4;
      wrap((ox, oy) => { g.fillStyle = `rgba(${col},${a})`; g.beginPath(); g.ellipse(x + ox, y + oy, rad, rad * 0.72, r() * 3, 0, Math.PI * 2); g.fill(); });
    }
    // ombres portées sous les brins (donne du relief)
    for (let i = 0; i < 2300; i++) {
      const x = r() * w, y = r() * h, len = 7 + r() * 13, ang = -Math.PI / 2 + (r() - 0.5) * 1.9;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      wrap((ox, oy) => {
        g.strokeStyle = `rgba(22,30,16,${0.12 + r() * 0.16})`;
        g.lineWidth = 1.4 + r() * 1.6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + ox + 1.6, y + oy + 2.2); g.lineTo(ex + ox + 1.8, ey + oy + 2.4); g.stroke();
      });
    }
    // brins d'herbe courbés (trois passes de finesse)
    for (let i = 0; i < 8200; i++) {
      const x = r() * w, y = r() * h, len = 5 + r() * 13, ang = -Math.PI / 2 + (r() - 0.5) * 1.8;
      const lw = 0.8 + r() * 1.2;
      const tone = r();
      const lum = tone < 0.34 ? 74 + r() * 54 : tone < 0.72 ? 150 + r() * 44 : 218 + r() * 34;
      const alpha = 0.12 + r() * 0.3;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      const cxp = x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 4, cyp = y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 2.4;
      const tintR = (lum * (0.94 + r() * 0.08)) | 0, tintB = (lum * 0.82) | 0;
      wrap((ox, oy) => {
        g.strokeStyle = `rgba(${tintR},${lum | 0},${tintB},${alpha})`;
        g.lineWidth = lw; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(cxp + ox, cyp + oy, ex + ox, ey + oy); g.stroke();
      });
    }
    // touffes de trèfle (petites feuilles rondes groupées)
    for (let i = 0; i < 190; i++) {
      const x = r() * w, y = r() * h, s = 2 + r() * 2.6;
      const v = r() < 0.5 ? '132,176,96' : '104,148,74';
      wrap((ox, oy) => {
        g.fillStyle = `rgba(${v},${0.2 + r() * 0.2})`;
        for (let k = 0; k < 3; k++) {
          const a = k * 2.094 + r() * 0.5;
          g.beginPath(); g.arc(x + ox + Math.cos(a) * s, y + oy + Math.sin(a) * s, s * 0.85, 0, Math.PI * 2); g.fill();
        }
      });
    }
    // minuscules fleurs / pousses claires
    for (let i = 0; i < 340; i++) {
      const x = r() * w, y = r() * h, rad = 0.8 + r() * 1.8;
      const t = r();
      const tint = t < 0.24 ? '250,236,150' : t < 0.42 ? '244,226,232' : t < 0.7 ? '238,242,226' : '214,222,196';
      const a = 0.25 + r() * 0.4;
      wrap((ox, oy) => { g.fillStyle = `rgba(${tint},${a})`; g.beginPath(); g.arc(x + ox, y + oy, rad, 0, Math.PI * 2); g.fill(); });
    }
    // brins secs couchés
    for (let i = 0; i < 190; i++) {
      const x = r() * w, y = r() * h, len = 8 + r() * 16, ang = Math.PI * 0.15 + r() * Math.PI * 0.7;
      wrap((ox, oy) => {
        g.strokeStyle = `rgba(190,168,102,${0.2 + r() * 0.25})`;
        g.lineWidth = 0.9 + r() * 0.9;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len); g.stroke();
      });
    }
  });
}


/* Revêtement des routes de campagne : bitume granuleux, traces de pneus, fissures (1024). */
export function createRoadTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(313);
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#5a5f66'); bg.addColorStop(0.5, '#555a61'); bg.addColorStop(1, '#5c6168');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // grandes zones d'usure
    for (let i = 0; i < 44; i++) {
      const x = r() * w, y = r() * h, rad = 20 + r() * 84;
      const dark = r() > 0.45;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, dark ? 'rgba(26,28,32,0.14)' : 'rgba(208,212,218,0.08)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // granulats en trois tailles : poussière fine, gravier moyen, cailloux clairs
    for (let i = 0; i < 20000; i++) {
      const v = 48 + r() * 70;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 5) | 0},${0.12 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 0.8 + r() * 1.4, 0.8 + r() * 1.4);
    }
    for (let i = 0; i < 6000; i++) {
      const v = 70 + r() * 90;
      const s = 1.4 + r() * 2.4;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 4) | 0},${0.16 + r() * 0.24})`;
      g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 1100; i++) {
      const v = 150 + r() * 70;
      g.fillStyle = `rgba(${v | 0},${(v - 6) | 0},${(v - 22) | 0},${0.2 + r() * 0.3})`;
      const s = 1.6 + r() * 3.2;
      g.beginPath(); g.ellipse(r() * w, r() * h, s, s * 0.72, r() * 3, 0, Math.PI * 2); g.fill();
    }
    // bords plus clairs (poussière) et traces de pneus plus sombres sur deux voies
    for (const [x0, x1] of [[0, w * 0.07], [w * 0.93, w]]) {
      const grd = g.createLinearGradient(x0, 0, x1, 0);
      grd.addColorStop(0, 'rgba(186,178,160,0.16)'); grd.addColorStop(1, 'rgba(186,178,160,0)');
      g.fillStyle = grd; g.fillRect(x0, 0, x1 - x0, h);
    }
    for (const cx of [w * 0.27, w * 0.73]) {
      for (const dx of [-22, 22]) {
        const grd = g.createLinearGradient(cx + dx - 26, 0, cx + dx + 26, 0);
        grd.addColorStop(0, 'rgba(18,20,24,0)'); grd.addColorStop(0.5, 'rgba(18,20,24,0.13)'); grd.addColorStop(1, 'rgba(18,20,24,0)');
        g.fillStyle = grd; g.fillRect(cx + dx - 26, 0, 52, h);
      }
    }
    // fissures ramifiées
    for (let i = 0; i < 8; i++) {
      let x = r() * w, y = r() * h;
      const steps = 6 + Math.floor(r() * 8);
      const dxs = [];
      for (let k = 0; k < steps; k++) dxs.push((r() - 0.5) * 34);
      g.strokeStyle = `rgba(18,19,22,${0.2 + r() * 0.26})`;
      g.lineWidth = 0.7 + r() * 1.1;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < steps; k++) { x += dxs[k]; y += 14 + r() * 30; g.lineTo(x, y); }
      g.stroke();
      // ramification
      g.lineWidth = 0.5 + r() * 0.6;
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 46, y + 12 + r() * 26);
      g.stroke();
    }
    // reprises de goudron (bandes sombres brillantes) et taches d'huile
    for (let i = 0; i < 6; i++) {
      const x = r() * (w - 160), y = r() * h;
      g.fillStyle = `rgba(20,22,26,${0.24 + r() * 0.16})`;
      g.beginPath(); g.roundRect(x, y, 90 + r() * 110, 10 + r() * 16, 6); g.fill();
      g.fillStyle = 'rgba(140,146,154,0.10)';
      g.beginPath(); g.roundRect(x + 8, y + 2, 60, 3, 2); g.fill();
    }
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 22;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(10,10,12,0.24)'); grd.addColorStop(1, 'rgba(10,10,12,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}


/* Écorce d'arbre : plaques, sillons profonds, nœuds et lichen (tuilable, 256 x 512). */
export function createBarkTexture() {
  return canvasTexture(256, 512, (g, w, h) => {
    const r = makeRng(717);
    g.fillStyle = '#684831';
    g.fillRect(0, 0, w, h);
    const wrapY = (fn) => { for (const ox of [-w, 0, w]) fn(ox); };
    const wrap = (fn) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    // plaques d'écorce claires et sombres (rectangles arrondis irréguliers)
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, pw = 3 + r() * 12, ph = 10 + r() * 46;
      const light = r() > 0.52;
      const a = light ? 0.14 + r() * 0.22 : 0.16 + r() * 0.26;
      const col = light ? `${(148 + r() * 40) | 0},${(110 + r() * 30) | 0},${(74 + r() * 22) | 0}` : `${(40 + r() * 26) | 0},${(26 + r() * 18) | 0},${(16 + r() * 12) | 0}`;
      wrapY((ox) => {
        g.fillStyle = `rgba(${col},${a})`;
        g.beginPath(); g.roundRect(x + ox, y, pw, ph, 2); g.fill();
      });
    }
    // sillons verticaux profonds avec arête éclairée
    for (let i = 0; i < 74; i++) {
      const x0 = r() * w, amp = 1.6 + r() * 4.4, ph = r() * 6;
      const dark = r();
      const lw = 1.2 + r() * 3.0;
      for (const ox of [-w, 0, w]) {
        const pts = [];
        for (let y = 0; y <= h; y += 5) {
          const x = x0 + ox + Math.sin(y * 0.035 + ph) * amp + Math.sin(y * 0.11 + ph * 2.3) * amp * 0.45;
          pts.push([x, y]);
        }
        // arête claire à droite du sillon
        g.strokeStyle = `rgba(196,158,112,${0.16 + r() * 0.22})`;
        g.lineWidth = Math.max(1, lw * 0.7);
        g.beginPath();
        for (let k = 0; k < pts.length; k++) { const [x, y] = pts[k]; if (k === 0) g.moveTo(x + lw + 1.4, y); else g.lineTo(x + lw + 1.4, y); }
        g.stroke();
        g.strokeStyle = dark > 0.25 ? `rgba(22,14,8,${0.4 + r() * 0.4})` : `rgba(58,38,22,${0.3 + r() * 0.3})`;
        g.lineWidth = lw;
        g.beginPath();
        for (let k = 0; k < pts.length; k++) { const [x, y] = pts[k]; if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
    }
    // fissures horizontales courtes
    for (let i = 0; i < 170; i++) {
      const x = r() * w, y = r() * h, len = 4 + r() * 12;
      wrapY((ox) => {
        g.strokeStyle = `rgba(24,15,9,${0.3 + r() * 0.35})`;
        g.lineWidth = 0.8 + r() * 1.4;
        g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + len, y + (r() - 0.5) * 4); g.stroke();
      });
    }
    // nœuds : anneaux concentriques
    for (let i = 0; i < 5; i++) {
      const x = r() * w, y = r() * h, rx = 6 + r() * 10, ry = rx * (0.7 + r() * 0.5);
      wrap((ox, oy) => {
        for (let k = 3; k >= 1; k--) {
          g.strokeStyle = `rgba(30,19,11,${0.25 + (3 - k) * 0.1})`;
          g.lineWidth = 1.4;
          g.beginPath(); g.ellipse(x + ox, y + oy, rx * k * 0.5, ry * k * 0.5, 0.2, 0, Math.PI * 2); g.stroke();
        }
        g.fillStyle = 'rgba(26,16,9,0.55)';
        g.beginPath(); g.ellipse(x + ox, y + oy, rx * 0.28, ry * 0.28, 0.2, 0, Math.PI * 2); g.fill();
      });
    }
    // lichen et mousse (taches pâles verdâtres)
    for (let i = 0; i < 34; i++) {
      const x = r() * w, y = r() * h, rad = 4 + r() * 14;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(168,180,140,${0.12 + r() * 0.16})`); grd.addColorStop(1, 'rgba(168,180,140,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // mouchetures fines
    for (let i = 0; i < 4200; i++) {
      const v = 36 + r() * 140;
      g.fillStyle = `rgba(${v | 0},${(v * 0.72) | 0},${(v * 0.48) | 0},${0.1 + r() * 0.22})`;
      g.fillRect(r() * w, r() * h, 0.8 + r() * 2, 0.8 + r() * 2.6);
    }
  });
}


/* Feuillage détaillé : amas d'aiguilles (conifère) ou feuilles nervurées (feuillu), tuilable. */
export function createFoliageTexture(seed = 7, needle = true) {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(seed);
    g.fillStyle = needle ? '#b2b8ac' : '#b6bcae';
    g.fillRect(0, 0, w, h);
    const wrap = (fn) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    // creux sombres entre les masses de feuillage
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 36;
      const a = 0.16 + r() * 0.24;
      wrap((ox, oy) => {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        grd.addColorStop(0, `rgba(30,40,24,${a})`); grd.addColorStop(1, 'rgba(30,40,24,0)');
        g.fillStyle = grd; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      });
    }
    // masses intermédiaires (volume)
    for (let i = 0; i < 200; i++) {
      const x = r() * w, y = r() * h, rx = 5 + r() * 16, ry = rx * (0.5 + r() * 0.5);
      const dark = r() < 0.5;
      const v = dark ? 72 + r() * 48 : 156 + r() * 46;
      const a = 0.12 + r() * 0.16;
      wrap((ox, oy) => {
        g.fillStyle = `rgba(${(v * 0.96) | 0},${v | 0},${(v * 0.86) | 0},${a})`;
        g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, r() * 3, 0, Math.PI * 2); g.fill();
      });
    }
    if (needle) {
      // aiguilles en faisceaux (épines de conifère)
      for (let i = 0; i < 80; i++) {
        const bx = r() * w, by = r() * h, base = r() * Math.PI * 2, len = 10 + r() * 12;
        const lum = r() < 0.4 ? 84 + r() * 60 : 168 + r() * 70;
        const n = 9 + Math.floor(r() * 8);
        wrap((ox, oy) => {
          for (let k = 0; k < n; k++) {
            const a = base + (k - n / 2) * 0.19 + (r() - 0.5) * 0.1;
            const l = len * (0.7 + r() * 0.5);
            g.strokeStyle = `rgba(${lum | 0},${(lum * 1.03) | 0},${(lum * 0.88) | 0},${0.28 + r() * 0.34})`;
            g.lineWidth = 0.9 + r() * 0.9;
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(bx + ox, by + oy); g.lineTo(bx + ox + Math.cos(a) * l, by + oy + Math.sin(a) * l); g.stroke();
          }
        });
      }
      // aiguilles isolées
      for (let i = 0; i < 2400; i++) {
        const x = r() * w, y = r() * h, len = 5 + r() * 10, ang = (r() - 0.5) * 2.9 + (r() < 0.5 ? 0 : Math.PI);
        const lum = r() < 0.4 ? 86 + r() * 62 : 176 + r() * 72;
        const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
        wrap((ox, oy) => {
          g.strokeStyle = `rgba(${lum | 0},${(lum * 1.02) | 0},${(lum * 0.88) | 0},${0.2 + r() * 0.32})`;
          g.lineWidth = 0.8 + r() * 0.9; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(ex + ox, ey + oy); g.stroke();
        });
      }
    } else {
      // feuilles : forme ovale, nervure centrale et reflet
      for (let i = 0; i < 1050; i++) {
        const x = r() * w, y = r() * h, len = 5 + r() * 8, wid = len * (0.42 + r() * 0.2), ang = r() * Math.PI * 2;
        const lum = r() < 0.42 ? 86 + r() * 56 : 168 + r() * 74;
        const a = 0.3 + r() * 0.32;
        wrap((ox, oy) => {
          g.save();
          g.translate(x + ox, y + oy); g.rotate(ang);
          g.fillStyle = `rgba(${(lum * 0.94) | 0},${lum | 0},${(lum * 0.82) | 0},${a})`;
          g.beginPath(); g.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = `rgba(${Math.min(255, lum + 40) | 0},${Math.min(255, lum + 48) | 0},${(lum * 0.9) | 0},${a * 0.8})`;
          g.lineWidth = 0.7;
          g.beginPath(); g.moveTo(-len * 0.85, 0); g.lineTo(len * 0.85, 0); g.stroke();
          g.restore();
        });
      }
      // petites feuilles nouvelles et pétioles
      for (let i = 0; i < 800; i++) {
        const x = r() * w, y = r() * h, len = 2.5 + r() * 4, ang = r() * Math.PI * 2, lum = 150 + r() * 90;
        wrap((ox, oy) => {
          g.strokeStyle = `rgba(${lum | 0},${lum | 0},${(lum * 0.84) | 0},${0.24 + r() * 0.3})`;
          g.lineWidth = 1.2 + r() * 1.4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len); g.stroke();
        });
      }
    }
    // reflets clairs sur le dessus des feuilles
    for (let i = 0; i < 320; i++) {
      const x = r() * w, y = r() * h, rad = 0.9 + r() * 2.4;
      const a = 0.2 + r() * 0.32;
      wrap((ox, oy) => { g.fillStyle = `rgba(242,248,224,${a})`; g.beginPath(); g.arc(x + ox, y + oy, rad, 0, Math.PI * 2); g.fill(); });
    }
  });
}


/* Cartes de normales et textures pour les voitures                     */
/* ------------------------------------------------------------------ */

/* Carte de normales (relief) calculée depuis la luminance d'une texture. */
export function normalMapFromTexture(tex, strength = 2) {
  const src = tex.image;
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const out = g.createImageData(w, h);
  const lum = (x, y) => {
    const i = ((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4;
    return (sd[i] * 0.299 + sd[i + 1] * 0.587 + sd[i + 2] * 0.114) / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = lum(x - 1, y - 1), tc = lum(x, y - 1), tr = lum(x + 1, y - 1);
      const ml = lum(x - 1, y), mr = lum(x + 1, y);
      const bl = lum(x - 1, y + 1), bc = lum(x, y + 1), br = lum(x + 1, y + 1);
      let nx = (tl + 2 * ml + bl - tr - 2 * mr - br) * strength;
      let ny = (bl + 2 * bc + br - tl - 2 * tc - tr) * strength;
      const nz = 1;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l;
      const i = (y * w + x) * 4;
      out.data[i] = (nx * 0.5 + 0.5) * 255;
      out.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      out.data[i + 2] = (nz / l * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* Ciel et sol simplifiés pour les reflets de la peinture des voitures. */
export function createCarEnvTexture() {
  const t = canvasTexture(512, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#12356f');
    sky.addColorStop(0.28, '#4a82cf');
    sky.addColorStop(0.46, '#b9d3ee');
    sky.addColorStop(0.5, '#e8eef4');
    sky.addColorStop(0.505, '#8d9499');
    sky.addColorStop(0.62, '#565b61');
    sky.addColorStop(1, '#1d2024');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // bande lumineuse à l'horizon (reflet doux sur les flancs)
    const hz = g.createLinearGradient(0, h * 0.40, 0, h * 0.56);
    hz.addColorStop(0, 'rgba(255,255,255,0)');
    hz.addColorStop(0.55, 'rgba(255,252,240,0.55)');
    hz.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hz;
    g.fillRect(0, h * 0.40, w, h * 0.18);
    // soleil
    const sun = g.createRadialGradient(w * 0.72, h * 0.22, 0, w * 0.72, h * 0.22, 52);
    sun.addColorStop(0, 'rgba(255,255,246,1)');
    sun.addColorStop(0.28, 'rgba(255,250,226,0.55)');
    sun.addColorStop(1, 'rgba(255,250,226,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);
    // nuages
    const r = makeRng(55);
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = h * (0.12 + r() * 0.28), rad = 16 + r() * 48;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.20)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, { srgb: true, repeat: false });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

/* Plaque d'immatriculation de Nova City. */
export function createPlateTexture() {
  return canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#f3f4f0';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1b1e22';
    g.lineWidth = 5;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#1f4fa3';
    g.fillRect(6, 6, 30, h - 12);
    g.fillStyle = '#fff';
    g.font = 'bold 30px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', 21, h / 2 + 2);
    g.fillStyle = '#15181c';
    g.font = 'bold 40px Arial';
    g.fillText('NV ' + (100 + Math.floor(makeRng(77)() * 899)) + ' C', w / 2 + 18, h / 2 + 3);
    g.font = 'bold 16px Arial';
    g.fillText('NOVA CITY', w / 2 + 18, 14);
  }, { repeat: false });
}

/* Autocollant de portière (POLICE, TAXI, RALLYE). */
export function createCarDecalTexture(text, fill, bg, stroke) {
  return canvasTexture(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (bg) {
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(10, 14, w - 20, h - 28, 18);
      g.fill();
    }
    g.font = 'italic bold 76px Arial Black, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (stroke) {
      g.lineWidth = 8;
      g.strokeStyle = stroke;
      g.strokeText(text, w / 2, h / 2 + 4);
    }
    g.fillStyle = fill;
    g.fillText(text, w / 2, h / 2 + 4);
  }, { repeat: false });
}

/* Marbrures / micro-reflets de la peinture (relief très léger). */
export function createPaintNormalTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(404);
    g.fillStyle = '#8080ff';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, rad = 6 + r() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const dx = (r() - 0.5) * 0.18, dy = (r() - 0.5) * 0.18;
      gr.addColorStop(0, `rgba(${128 + dx * 255 | 0},${128 + dy * 255 | 0},255,0.10)`);
      gr.addColorStop(1, 'rgba(128,128,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, { srgb: false });
}
