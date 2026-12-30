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
    g.fillStyle = '#26292e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const s = r() * 2.2 + 0.4;
      const v = 24 + r() * 46;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.25 + r() * 0.35})`;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // subtle patches and tar lines
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(12,13,16,${0.12 + r() * 0.15})`;
      g.lineWidth = 1 + r() * 2.5;
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 90;
        y += (r() - 0.5) * 90;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 30 + r() * 80;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(${10 + r() * 20},${10 + r() * 18},${12 + r() * 16},0.22)`);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createSidewalkTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(22);
    g.fillStyle = '#9b9890';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 110 + r() * 70;
      g.fillStyle = `rgba(${v},${v - 2},${v - 8},${0.18 + r() * 0.25})`;
      const s = r() * 3 + 0.5;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // slabs, 4 x 4 per tile
    g.strokeStyle = 'rgba(55,53,50,0.48)';
    g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * w;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(w, p);
      g.stroke();
    }
    // stains
    for (let i = 0; i < 12; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 20 + r() * 60;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, 'rgba(55,50,44,0.16)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

export function createConcreteTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(33);
    g.fillStyle = '#62666b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      const v = 70 + r() * 60;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.15 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, r() * 4 + 1, r() * 4 + 1);
    }
    g.strokeStyle = 'rgba(20,22,25,0.35)';
    g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      const p = (i / 2) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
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

/* Détail organique du terrain : mottes, touffes et brins d'herbe (tuilable). */
export function createTerrainDetailTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(91);
    g.fillStyle = '#cbcbcb';
    g.fillRect(0, 0, w, h);
    const wrap = (fn) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    // grandes taches douces (humus, herbe grasse)
    for (let i = 0; i < 80; i++) {
      const x = r() * w, y = r() * h, rad = 22 + r() * 78;
      const dark = r() > 0.42;
      const col = dark ? '62,72,48' : '246,248,238';
      const a = 0.05 + r() * 0.1;
      wrap((ox, oy) => {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        grd.addColorStop(0, `rgba(${col},${a})`); grd.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grd; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      });
    }
    // mottes plus petites
    for (let i = 0; i < 240; i++) {
      const x = r() * w, y = r() * h, rad = 4 + r() * 12;
      const v = 130 + r() * 110;
      const a = 0.08 + r() * 0.12;
      wrap((ox, oy) => {
        g.fillStyle = `rgba(${v | 0},${(v * 0.98) | 0},${(v * 0.82) | 0},${a})`;
        g.beginPath(); g.ellipse(x + ox, y + oy, rad, rad * (0.55 + r() * 0.4), r() * 3, 0, Math.PI * 2); g.fill();
      });
    }
    // brins d'herbe courbés, clairs et sombres
    for (let i = 0; i < 11000; i++) {
      const x = r() * w, y = r() * h, len = 4 + r() * 9, ang = -Math.PI / 2 + (r() - 0.5) * 1.7;
      const lw = 0.8 + r() * 0.9;
      const lum = r() < 0.5 ? 92 + r() * 52 : 208 + r() * 46;
      const alpha = 0.1 + r() * 0.24;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      const cxp = x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 3, cyp = y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 2;
      wrap((ox, oy) => {
        g.strokeStyle = `rgba(${lum | 0},${(lum * 0.98) | 0},${(lum * 0.86) | 0},${alpha})`;
        g.lineWidth = lw; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(cxp + ox, cyp + oy, ex + ox, ey + oy); g.stroke();
      });
    }
    // minuscules fleurs / pousses claires
    for (let i = 0; i < 420; i++) {
      const x = r() * w, y = r() * h, rad = 0.7 + r() * 1.4;
      const tint = r() < 0.3 ? '250,238,170' : '238,242,226';
      const a = 0.25 + r() * 0.35;
      wrap((ox, oy) => { g.fillStyle = `rgba(${tint},${a})`; g.beginPath(); g.arc(x + ox, y + oy, rad, 0, Math.PI * 2); g.fill(); });
    }
  });
}

/* Revêtement des routes de campagne : bitume granuleux, traces de pneus, fissures. */
export function createRoadTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = makeRng(313);
    g.fillStyle = '#5d6269';
    g.fillRect(0, 0, w, h);
    // granulats
    for (let i = 0; i < 26000; i++) {
      const v = 55 + r() * 95;
      const a = 0.12 + r() * 0.22;
      const s = 0.8 + r() * 2.2;
      g.fillStyle = `rgba(${v | 0},${(v + 2) | 0},${(v + 5) | 0},${a})`;
      g.fillRect(r() * w, r() * h, s, s);
    }
    // taches d'usure
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 26 + r() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, r() > 0.5 ? 'rgba(28,30,34,0.16)' : 'rgba(210,214,220,0.08)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // traces de pneus plus sombres (deux voies)
    for (const cx of [w * 0.27, w * 0.73]) {
      const grd = g.createLinearGradient(cx - 42, 0, cx + 42, 0);
      grd.addColorStop(0, 'rgba(20,22,26,0)'); grd.addColorStop(0.5, 'rgba(20,22,26,0.11)'); grd.addColorStop(1, 'rgba(20,22,26,0)');
      g.fillStyle = grd; g.fillRect(cx - 42, 0, 84, h);
    }
    // fines fissures et reprises de goudron discrètes
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = `rgba(24,25,28,${0.12 + r() * 0.12})`;
      g.lineWidth = 0.7 + r() * 0.7;
      g.beginPath();
      let x = r() * w, y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 26; y += 10 + r() * 22; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = r() * (w - 120), y = r() * h;
      g.fillStyle = `rgba(22,24,28,${0.035 + r() * 0.035})`;
      g.fillRect(x, y, 70 + r() * 90, 40 + r() * 70);
    }
  });
}

/* Écorce d'arbre : sillons verticaux et éclats (tuilable). */
export function createBarkTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    const r = makeRng(717);
    g.fillStyle = '#6d4d33';
    g.fillRect(0, 0, w, h);
    // plaques d'écorce
    for (let i = 0; i < 120; i++) {
      const x = r() * w, y = r() * h, pw = 4 + r() * 10, ph = 12 + r() * 34;
      const v = r();
      g.fillStyle = v > 0.5 ? `rgba(140,104,70,${0.16 + r() * 0.2})` : `rgba(38,26,16,${0.16 + r() * 0.24})`;
      g.fillRect(x, y, pw, ph);
    }
    // sillons verticaux ondulés
    for (let i = 0; i < 46; i++) {
      const x0 = r() * w, amp = 1.5 + r() * 3, ph = r() * 6;
      const dark = r() > 0.32;
      g.strokeStyle = dark ? `rgba(26,17,10,${0.35 + r() * 0.35})` : `rgba(168,132,94,${0.18 + r() * 0.2})`;
      g.lineWidth = dark ? 1.2 + r() * 2.2 : 0.8 + r() * 1.2;
      for (const ox of [-w, 0, w]) {
        g.beginPath();
        for (let y = 0; y <= h; y += 6) {
          const x = x0 + ox + Math.sin(y * 0.06 + ph) * amp + Math.sin(y * 0.17 + ph * 2) * amp * 0.4;
          if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    // mouchetures
    for (let i = 0; i < 1400; i++) {
      const v = 40 + r() * 120;
      g.fillStyle = `rgba(${v | 0},${(v * 0.72) | 0},${(v * 0.48) | 0},${0.1 + r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 3);
    }
  });
}

/* Feuillage : aiguilles / feuilles en amas (luminance, tuilable ; teinté par les couleurs d'instance). */
export function createFoliageTexture(seed = 7, needle = true) {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = makeRng(seed);
    g.fillStyle = '#bdbdbd';
    g.fillRect(0, 0, w, h);
    const wrap = (fn) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    // creux sombres entre les amas
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 26;
      const a = 0.16 + r() * 0.2;
      wrap((ox, oy) => {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        grd.addColorStop(0, `rgba(38,46,30,${a})`); grd.addColorStop(1, 'rgba(38,46,30,0)');
        g.fillStyle = grd; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      });
    }
    // amas de feuilles / aiguilles
    const n = needle ? 3000 : 2000;
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h;
      const len = needle ? 5 + r() * 8 : 4 + r() * 7;
      const ang = needle ? (r() - 0.5) * 2.6 : r() * Math.PI * 2;
      const lum = r() < 0.4 ? 96 + r() * 62 : 196 + r() * 58;
      const alpha = 0.18 + r() * 0.3;
      const lw = needle ? 0.8 + r() * 0.9 : 1.4 + r() * 2.4;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      wrap((ox, oy) => {
        g.strokeStyle = `rgba(${lum | 0},${(lum * 1.02) | 0},${(lum * 0.9) | 0},${alpha})`;
        g.lineWidth = lw; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(ex + ox, ey + oy); g.stroke();
      });
    }
    // reflets clairs
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, rad = 1 + r() * 2.2;
      const a = 0.2 + r() * 0.3;
      wrap((ox, oy) => { g.fillStyle = `rgba(240,246,224,${a})`; g.beginPath(); g.arc(x + ox, y + oy, rad, 0, Math.PI * 2); g.fill(); });
    }
  });
}
