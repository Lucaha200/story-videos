// Hand-painted looking textures, drawn in code (seeded, so every frame and every render is identical).
// paint('planks', {base:'#b8763e'}) returns a cached THREE.CanvasTexture that repeats.
import * as THREE from 'three';

export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hex = (c: string) => new THREE.Color(c);
export const shade = (c: string, k: number, hue = 0) => {   // k < 0 darker (and a little cooler), k > 0 lighter (warmer)
  const col = hex(c); const hsl = { h: 0, s: 0, l: 0 }; col.getHSL(hsl);
  const h = hsl.h + hue + (k < 0 ? 0.02 * -k : -0.015 * k);
  return '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, Math.min(1, hsl.s * (k < 0 ? 1 + 0.25 * -k : 1)), Math.max(0, Math.min(1, hsl.l + k * 0.5))).getHexString();
};

type Opt = { base?: string; seed?: number; size?: number; rep?: [number, number] };
const cache = new Map<string, THREE.CanvasTexture>();

const mk = (size: number) => { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')!] as const; };

// Strokes that read as paint: many short, slightly varied dabs.
const dabs = (g: CanvasRenderingContext2D, r: () => number, size: number, n: number, cols: string[], w: [number, number], h: [number, number], alpha = 0.35) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * (0.5 + r() * 0.5); g.fillStyle = cols[Math.floor(r() * cols.length)];
    const x = r() * size, y = r() * size, ww = w[0] + r() * (w[1] - w[0]), hh = h[0] + r() * (h[1] - h[0]);
    g.beginPath(); g.ellipse(x, y, ww, hh, r() * 0.3 - 0.15, 0, Math.PI * 2); g.fill();
    // wrap so the texture tiles
    if (x < ww) { g.beginPath(); g.ellipse(x + size, y, ww, hh, 0, 0, 7); g.fill(); }
    if (y < hh) { g.beginPath(); g.ellipse(x, y + size, ww, hh, 0, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
};

const painters: Record<string, (g: CanvasRenderingContext2D, s: number, r: () => number, b: string) => void> = {
  planks: (g, s, r, b) => {   // wooden boards: grain, dark gaps, knots, each board its own shade
    const n = 6, bw = s / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = shade(b, (r() - 0.5) * 0.18); g.fillRect(i * bw, 0, bw, s);
      for (let k = 0; k < 26; k++) { // grain
        g.strokeStyle = shade(b, -0.12 - r() * 0.12); g.globalAlpha = 0.45; g.lineWidth = 1 + r() * 2.2;
        const x = i * bw + 6 + r() * (bw - 12); g.beginPath(); g.moveTo(x, 0);
        for (let y = 0; y <= s; y += 32) g.lineTo(x + Math.sin(y * 0.02 + k) * 3 * r(), y); g.stroke();
      }
      g.globalAlpha = 1;
      if (r() < 0.6) { const ky = r() * s; g.fillStyle = shade(b, -0.3); g.beginPath(); g.ellipse(i * bw + bw / 2, ky, 7, 12, 0, 0, 7); g.fill(); }
      g.fillStyle = shade(b, 0.18); g.globalAlpha = 0.35; g.fillRect(i * bw + 3, 0, 4, s); g.globalAlpha = 1;
      g.fillStyle = '#2a1408'; g.fillRect(i * bw, 0, 4, s);           // the dark gap between boards
      const cut = r() * s; g.fillRect(i * bw, cut, bw, 3);            // a board end
    }
  },
  cobble: (g, s, r, b) => {
    g.fillStyle = shade(b, -0.35); g.fillRect(0, 0, s, s);
    const rows = 9, h = s / rows;
    for (let y = 0; y < rows; y++) {
      let x = (y % 2) * -h * 0.6;
      while (x < s) {
        const w = h * (0.9 + r() * 0.7); g.fillStyle = shade(b, (r() - 0.5) * 0.25);
        const rr = 10; g.beginPath(); g.roundRect(x + 3, y * h + 3, w - 6, h - 6, rr); g.fill();
        g.fillStyle = shade(b, 0.15); g.globalAlpha = 0.5; g.beginPath(); g.roundRect(x + 7, y * h + 6, w - 18, (h - 12) * 0.35, 8); g.fill(); g.globalAlpha = 1;
        x += w;
      }
    }
  },
  gravel: (g, s, r, b) => {
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    const cols = [shade(b, -0.25), shade(b, 0.15), shade(b, -0.1), '#8a5a4a', '#5f6b8a', '#c9a27a'];
    for (let i = 0; i < 1400; i++) {
      const x = r() * s, y = r() * s, rr = 3 + r() * 9; g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.beginPath(); g.ellipse(x, y, rr, rr * (0.6 + r() * 0.3), r() * 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x - rr * 0.3, y - rr * 0.3, rr * 0.4, rr * 0.25, 0, 0, 7); g.fill();
    }
  },
  grass: (g, s, r, b) => {
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    dabs(g, r, s, 900, [shade(b, -0.12), shade(b, 0.12), shade(b, -0.2), shade(b, 0.2, -0.03)], [4, 14], [2, 6], 0.5);
    for (let i = 0; i < 500; i++) { // blades
      g.strokeStyle = shade(b, (r() - 0.3) * 0.4); g.lineWidth = 2; const x = r() * s, y = r() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 8 - r() * 10); g.stroke();
    }
  },
  plaster: (g, s, r, b) => {
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    dabs(g, r, s, 300, [shade(b, -0.08), shade(b, 0.08), shade(b, -0.14)], [20, 60], [10, 30], 0.35);
    for (let i = 0; i < 12; i++) { g.strokeStyle = shade(b, -0.3); g.globalAlpha = 0.5; g.lineWidth = 2; const x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 * r(), y + 30 * r()); g.lineTo(x + 10, y + 50 * r()); g.stroke(); }
    g.globalAlpha = 1;
  },
  bricks: (g, s, r, b) => {
    g.fillStyle = '#3a2218'; g.fillRect(0, 0, s, s);
    const rows = 12, h = s / rows, w = s / 4;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) {
      g.fillStyle = shade(b, (r() - 0.5) * 0.3); const ox = (y % 2) * w / 2;
      g.fillRect(x * w + ox + 3, y * h + 3, w - 6, h - 6);
      g.fillStyle = shade(b, 0.18); g.globalAlpha = 0.4; g.fillRect(x * w + ox + 5, y * h + 5, w - 12, 5); g.globalAlpha = 1;
    }
  },
  roof: (g, s, r, b) => {   // overlapping tiles
    g.fillStyle = shade(b, -0.35); g.fillRect(0, 0, s, s);
    const rows = 8, h = s / rows, w = s / 6;
    for (let y = rows; y >= -1; y--) for (let x = -1; x < 7; x++) {
      const ox = (y % 2) * w / 2; g.fillStyle = shade(b, (r() - 0.5) * 0.25);
      g.beginPath(); g.roundRect(x * w + ox + 2, y * h, w - 4, h * 1.2, [0, 0, 18, 18]); g.fill();
      g.fillStyle = shade(b, -0.25); g.fillRect(x * w + ox + 2, y * h + h * 1.1, w - 4, 4);
    }
  },
  rock: (g, s, r, b) => {   // layered stone, strata
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    let y = 0; while (y < s) { const h = 10 + r() * 40; g.fillStyle = shade(b, (r() - 0.5) * 0.3); g.fillRect(0, y, s, h); g.fillStyle = shade(b, -0.3); g.globalAlpha = 0.6; g.fillRect(0, y + h - 3, s, 3); g.globalAlpha = 1; y += h; }
    dabs(g, r, s, 300, [shade(b, -0.2), shade(b, 0.15)], [10, 50], [3, 8], 0.4);
  },
  water: (g, s, r, b) => {
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) { g.strokeStyle = r() < 0.6 ? shade(b, 0.25) : 'rgba(255,255,255,.7)'; g.lineWidth = 3 + r() * 4; g.globalAlpha = 0.6; const x = r() * s, y = r() * s, w = 30 + r() * 80; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8, x + w, y); g.stroke(); }
    g.globalAlpha = 1;
  },
  kraut: (g, s, r, b) => {   // shredded cabbage: pale strands over a darker bed
    g.fillStyle = shade(b, -0.25); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      g.strokeStyle = r() < 0.5 ? shade(b, 0.15) : r() < 0.5 ? b : shade(b, -0.12); g.lineWidth = 3 + r() * 4; g.lineCap = 'round';
      const x = r() * s, y = r() * s, a = r() * 6.3, l = 18 + r() * 40;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 1) * l * 0.6, y + Math.sin(a + 1) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  },
  cloth: (g, s, r, b) => { g.fillStyle = b; g.fillRect(0, 0, s, s); dabs(g, r, s, 200, [shade(b, -0.1), shade(b, 0.1)], [20, 80], [4, 10], 0.3); },
  flat: (g, s, r, b) => { g.fillStyle = b; g.fillRect(0, 0, s, s); dabs(g, r, s, 160, [shade(b, -0.07), shade(b, 0.07)], [20, 70], [10, 30], 0.3); },
};

export const paint = (kind: keyof typeof painters | string, o: Opt = {}) => {
  const base = o.base || '#c08040', seed = o.seed ?? 7, size = o.size || 512, rep = o.rep || [1, 1];
  const key = `${kind}|${base}|${seed}|${size}|${rep}`;
  const hit = cache.get(key); if (hit) return hit;
  const [c, g] = mk(size); (painters[kind] || painters.flat)(g, size, rng(seed), base);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(key, t); return t;
};

// The sky: a vertical gradient painted with soft cloud bands, used as the scene background.
export const skyTexture = (top: string, mid: string, low: string, seed = 3) => {
  const key = `sky|${top}|${mid}|${low}|${seed}`; const hit = cache.get(key); if (hit) return hit;
  const [c, g] = mk(1024); const r = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, low);
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.filter = 'blur(18px)';
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(r() * 1024, 200 + r() * 500, 120 + r() * 220, 18 + r() * 30, 0, 0, 7); g.fill(); }
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); return t;
};

// A flat cartoon cloud with an ink outline, as a sprite texture.
export const cloudTexture = (seed = 1) => {
  const key = `cloud|${seed}`; const hit = cache.get(key); if (hit) return hit;
  const [c, g] = mk(512); const r = rng(seed);
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) blobs.push([110 + i * 58 + r() * 20, 280 - Math.sin((i / 5) * Math.PI) * 70 - r() * 20, 55 + Math.sin((i / 5) * Math.PI) * 45 + r() * 15]);
  const draw = (pad: number, col: string) => { g.fillStyle = col; for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y, rr + pad, 0, 7); g.fill(); } g.fillRect(110 - pad, 280 - 10, 300 + 2 * pad, 50 + pad); };
  draw(9, '#26201f'); draw(0, '#ffffff');
  g.fillStyle = '#dbe6f7'; for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x + 6, y + rr * 0.45, rr * 0.6, 0, 7); g.fill(); }
  g.fillStyle = '#ffffff'; g.fillRect(110, 300, 300, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); return t;
};

// Painted lettering for signs, labels and crates (plain words only).
export const labelTexture = (text: string, bg = '#e9d9b0', ink = '#2a1a10', w = 512, h = 256) => {
  const key = `label|${text}|${bg}|${ink}|${w}x${h}`; const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); const r = rng(text.length);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,60,30,${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 60, 6 + r() * 14, 0, 0, 7); g.fill(); }
  g.strokeStyle = ink; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = h * 0.5; g.font = `900 ${fs}px Georgia, serif`; while (g.measureText(text).width > w * 0.82) { fs -= 4; g.font = `900 ${fs}px Georgia, serif`; }
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); return t;
};
