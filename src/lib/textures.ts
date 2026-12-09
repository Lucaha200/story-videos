/* Procedural surface textures (canvas, grayscale-ish, tinted by the material colour) – gives the town
 * Roblox-like material detail: wood siding, roof shingles, bricks, asphalt, sidewalk tiles, grass. */
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();
const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const make = (key: string, size: number, draw: (g: CanvasRenderingContext2D, n: number) => void) => {
  if (cache.has(key)) return cache.get(key)!;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
};
const noise = (g: CanvasRenderingContext2D, n: number, amount: number, seed = 1, dots = 9000) => {
  for (let i = 0; i < dots; i++) {
    const v = rnd(i + seed) > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${amount * rnd(i * 7 + seed)})`;
    g.fillRect(rnd(i * 3 + seed) * n, rnd(i * 5 + seed) * n, 2, 2);
  }
};

/** a texture clone with its own repeat (textures are shared, repeat is per-use) */
export const rep = (t: THREE.Texture, x: number, y: number) => {
  const key = `${t.uuid}|${x.toFixed(2)}|${y.toFixed(2)}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  cache.set(key, c);
  return c;
};

/** horizontal wood siding: 8 boards per tile */
export const siding = () =>
  make("siding", 256, (g, n) => {
    g.fillStyle = "#f4f4f4";
    g.fillRect(0, 0, n, n);
    const b = n / 8;
    for (let i = 0; i < 8; i++) {
      const gr = g.createLinearGradient(0, i * b, 0, (i + 1) * b);
      gr.addColorStop(0, "rgba(255,255,255,0.35)");
      gr.addColorStop(0.85, "rgba(0,0,0,0.0)");
      gr.addColorStop(1, "rgba(0,0,0,0.28)");
      g.fillStyle = gr;
      g.fillRect(0, i * b, n, b);
    }
    noise(g, n, 0.05, 3);
  });

/** roof shingles in staggered rows */
export const shingles = () =>
  make("shingles", 256, (g, n) => {
    g.fillStyle = "#ececec";
    g.fillRect(0, 0, n, n);
    const rows = 8;
    const h = n / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? h * 0.75 : 0;
      for (let c = -1; c < 7; c++) {
        const x = c * h * 1.5 + off;
        const v = 0.8 + rnd(r * 17 + c) * 0.2;
        g.fillStyle = `rgb(${255 * v},${255 * v},${255 * v})`;
        g.fillRect(x + 1, r * h + 1, h * 1.5 - 2, h - 2);
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.fillRect(x, (r + 1) * h - 4, h * 1.5, 4);
      }
    }
    noise(g, n, 0.06, 5);
  });

/** bricks (for chimneys and foundations) */
export const bricks = () =>
  make("bricks", 256, (g, n) => {
    g.fillStyle = "#cfcfcf";
    g.fillRect(0, 0, n, n);
    const rows = 8;
    const h = n / rows;
    const w = h * 2;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? w / 2 : 0;
      for (let c = -1; c < 5; c++) {
        const v = 0.82 + rnd(r * 13 + c * 7) * 0.18;
        g.fillStyle = `rgb(${255 * v},${245 * v},${240 * v})`;
        g.fillRect(c * w + off + 3, r * h + 3, w - 6, h - 6);
      }
    }
    noise(g, n, 0.07, 9);
  });

export const asphalt = () =>
  make("asphalt", 512, (g, n) => {
    g.fillStyle = "#d8d8d8";
    g.fillRect(0, 0, n, n);
    noise(g, n, 0.16, 11, 40000);
    for (let i = 0; i < 10; i++) {
      g.strokeStyle = "rgba(0,0,0,0.12)";
      g.lineWidth = 2;
      g.beginPath();
      let x = rnd(i * 31) * n;
      let y = rnd(i * 37) * n;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rnd(i * 41 + k) - 0.5) * 60;
        y += (rnd(i * 43 + k) - 0.5) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });

/** square concrete slabs with joints */
export const tiles = () =>
  make("tiles", 256, (g, n) => {
    g.fillStyle = "#f2f2f2";
    g.fillRect(0, 0, n, n);
    noise(g, n, 0.08, 13, 15000);
    g.fillStyle = "rgba(0,0,0,0.22)";
    g.fillRect(0, 0, n, 3);
    g.fillRect(0, 0, 3, n);
  });

export const grass = () =>
  make("grass", 512, (g, n) => {
    g.fillStyle = "#d9d9d9";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {
      const v = 0.8 + rnd(i * 3) * 0.25;
      g.fillStyle = `rgba(${255 * v},${255 * v},${255 * v},0.45)`;
      g.beginPath();
      g.arc(rnd(i) * n, rnd(i * 7) * n, 10 + rnd(i * 11) * 40, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 9000; i++) {
      const v = rnd(i * 5) > 0.5 ? 255 : 120;
      g.strokeStyle = `rgba(${v},${v},${v},0.25)`;
      g.lineWidth = 1.5;
      const x = rnd(i * 13) * n;
      const y = rnd(i * 17) * n;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd(i * 19) - 0.5) * 4, y - 6);
      g.stroke();
    }
  });
