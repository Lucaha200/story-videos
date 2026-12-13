// The 2D cast: flat cartoon people drawn on a canvas every frame, then stood in the 3D world (Character.tsx).
// A character = a Look (who they are) + a Pose (what they do this frame). Everything is plain data, so a new
// character is one line in cast.ts, and a pose is a few numbers on a spoken word.
import { INK } from './ink';
import { shade } from './paint';

export type Hat = 'none' | 'sailor' | 'tricorn' | 'bandana' | 'chef' | 'bowler' | 'cap' | 'top' | 'helmet' | 'crown' | 'beanie';
export type Coat = 'plain' | 'stripes' | 'vest' | 'jacket' | 'apron' | 'uniform' | 'robe';
export type Expr = 'calm' | 'smug' | 'happy' | 'shock' | 'angry' | 'sad' | 'disgust' | 'sick' | 'sly' | 'wink' | 'scared';
export type Look = {
  skin?: string; hat?: Hat; hatColor?: string; coat?: Coat; coatColor?: string; trim?: string; pants?: string;
  hair?: 'none' | 'tuft' | 'side' | 'long' | 'bun'; hairColor?: string; beard?: 'none' | 'stubble' | 'full' | 'moustache';
  height?: number; width?: number; cheeks?: boolean; scar?: boolean;
};
export type Arm = [number, number];   // shoulder angle (deg, 0 = straight down, + = forward/up toward facing side), elbow bend (deg)
export type Pose = {
  expr?: Expr; talk?: number; blink?: number; look?: number; lookY?: number; armF?: Arm; armB?: Arm; walk?: number; step?: number;
  lean?: number; bob?: number; face?: 1 | -1; hold?: 'none' | 'spoon' | 'bowl' | 'mug' | 'scope' | 'paper' | 'cane' | 'barrel' | 'plate' | 'sword';
  sweat?: number; squash?: number; green?: number; jump?: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const S = 512, H = 1024;               // canvas size; the figure stands on the bottom edge
export const CANVAS = { w: S, h: H };

export const drawToon = (g: CanvasRenderingContext2D, L: Look, P: Pose) => {
  g.clearRect(0, 0, S, H);
  const skin = L.skin || '#fff3e6', coat = L.coatColor || '#2f9e8f', trim = L.trim || '#f4d35e', pants = L.pants || '#3b3340';
  const face = P.face ?? 1, talk = P.talk || 0, sq = P.squash || 0;
  const lw = 10;                                       // ink width on the canvas
  const headR = 112 * (L.width || 1) ** 0.3, bodyW = 150 * (L.width || 1), bodyH = 250;
  const legLen = 330 * (L.height || 1);
  const bob = (P.bob || 0) + Math.abs(Math.sin((P.walk || 0) * Math.PI)) * 10 * (P.step ?? 1) - (P.jump || 0);
  const floor = H - 22;
  const hipY = floor - legLen - bob + sq * 30, cx = S / 2;
  g.save(); g.translate(cx, hipY); g.rotate(rad(P.lean || 0) * face); g.scale(face * (1 + sq * 0.08), 1 - sq * 0.08); g.translate(-cx, -hipY);
  g.lineJoin = g.lineCap = 'round';

  // legs (thin ink lines with small shoes)
  const ph = (P.walk || 0) * Math.PI, st = P.step ?? 1;
  const leg = (side: number, k: number) => {
    const sw = Math.sin(ph + k) * 26 * st;
    const kx = cx + side * 26 + sw * 0.5, ky = hipY + legLen * 0.5 + bob * 0.5;
    const fx = cx + side * 30 + sw, fy = floor - Math.max(0, Math.sin(ph + k)) * 22 * st + (hipY - (floor - legLen)) * 0 ;
    g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.moveTo(cx + side * 30, hipY); g.quadraticCurveTo(kx, ky, fx, fy - 6); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.ellipse(fx + 14, fy - 6, 26, 12, 0, 0, 7); g.fill();
  };
  leg(-1, 0); leg(1, Math.PI);

  // body: a soft bean with the coat
  const by = hipY - bodyH + 30;
  const bean = () => { g.beginPath(); g.moveTo(cx - bodyW * 0.42, by + 20); g.bezierCurveTo(cx - bodyW * 0.55, by + bodyH * 0.55, cx - bodyW * 0.62, by + bodyH, cx - bodyW * 0.3, by + bodyH);
    g.lineTo(cx + bodyW * 0.3, by + bodyH); g.bezierCurveTo(cx + bodyW * 0.62, by + bodyH, cx + bodyW * 0.55, by + bodyH * 0.55, cx + bodyW * 0.42, by + 20);
    g.quadraticCurveTo(cx, by - 14, cx - bodyW * 0.42, by + 20); g.closePath(); };

  // back arm first (behind the body)
  const arm = (a: Arm, front: boolean) => {
    const sx = cx + (front ? 1 : -1) * bodyW * 0.36, sy = by + 52;
    const s = rad(a[0]), e = rad(a[0] + a[1]), u = 105, f = 100;
    const ex = sx + Math.sin(s) * u * (front ? 1 : -0.6) + (front ? 8 : -8), ey = sy + Math.cos(s) * u;
    const hx = ex + Math.sin(e) * f * (front ? 1 : -0.6), hy = ey + Math.cos(e) * f;
    g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, hx, hy); g.stroke();
    // a sleeve stub in the coat colour
    g.fillStyle = shade(coat, -0.05); g.beginPath(); g.ellipse(sx, sy + 8, 22, 30, Math.sin(s) * 0.6, 0, 7); g.fill(); g.lineWidth = 7; g.stroke();
    g.fillStyle = skin; g.beginPath(); g.arc(hx, hy, 17, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
    return [hx, hy] as const;
  };
  if (P.hold === 'barrel') { /* drawn with front arm */ }
  arm(P.armB || [8, 10], false);

  bean(); g.fillStyle = coat; g.fill();
  g.save(); bean(); g.clip();
  // shading on the coat: a cool shadow side and a warm rim
  g.fillStyle = shade(coat, -0.22, 0.03); g.globalAlpha = 0.55; g.fillRect(cx - bodyW, by, bodyW * 0.55, bodyH); g.globalAlpha = 1;
  g.fillStyle = shade(coat, 0.25); g.globalAlpha = 0.4; g.beginPath(); g.ellipse(cx + bodyW * 0.22, by + 60, 18, 60, 0.2, 0, 7); g.fill(); g.globalAlpha = 1;
  const c = L.coat || 'plain';
  if (c === 'stripes') { g.fillStyle = '#ffffff'; for (let y = by + 40; y < by + bodyH; y += 44) g.fillRect(cx - bodyW, y, bodyW * 2, 18); }
  if (c === 'vest' || c === 'jacket' || c === 'uniform') {
    g.fillStyle = c === 'uniform' ? '#ffffff' : shade(coat, 0.55); g.beginPath(); g.moveTo(cx - 34, by); g.lineTo(cx, by + bodyH * (c === 'uniform' ? 0.95 : 0.6)); g.lineTo(cx + 34, by); g.fill();
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 34, by); g.lineTo(cx, by + bodyH * 0.6); g.lineTo(cx + 34, by); g.stroke();
    if (c === 'vest') { g.fillStyle = trim; g.beginPath(); g.moveTo(cx - 4, by + 26); g.lineTo(cx - 26, by + 6); g.lineTo(cx - 26, by + 44); g.fill(); g.beginPath(); g.moveTo(cx + 4, by + 26); g.lineTo(cx + 26, by + 6); g.lineTo(cx + 26, by + 44); g.fill(); }
    for (let i = 0; i < 4; i++) { g.fillStyle = trim; g.beginPath(); g.arc(cx + (c === 'uniform' ? 46 : 18), by + 110 + i * 34, 9, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); }
    if (c === 'uniform') for (let i = 0; i < 4; i++) { g.fillStyle = trim; g.beginPath(); g.arc(cx - 46, by + 110 + i * 34, 9, 0, 7); g.fill(); g.stroke(); }
  }
  if (c === 'apron') { g.fillStyle = '#f7f3ea'; g.beginPath(); g.roundRect(cx - bodyW * 0.32, by + 70, bodyW * 0.64, bodyH, 20); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); }
  if (c === 'robe') { g.strokeStyle = trim; g.lineWidth = 14; g.beginPath(); g.moveTo(cx - 40, by); g.lineTo(cx + 10, by + bodyH); g.stroke(); }
  if (c === 'plain') for (let i = 0; i < 3; i++) { g.fillStyle = trim; g.beginPath(); g.arc(cx, by + 80 + i * 46, 8, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
  // belt / trousers band
  g.fillStyle = pants; g.fillRect(cx - bodyW, by + bodyH - 34, bodyW * 2, 40);
  if (c !== 'robe') { g.fillStyle = trim; g.fillRect(cx - 16, by + bodyH - 32, 32, 24); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(cx - 16, by + bodyH - 32, 32, 24); }
  if (c === 'uniform') { g.fillStyle = trim; g.fillRect(cx - bodyW, by + 6, bodyW * 2, 12); }
  g.restore();
  bean(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  if (c === 'uniform') { g.fillStyle = trim; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * bodyW * 0.4, by + 22, 30, 12, s * 0.3, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); } }
  // neck scarf for sailors
  if (L.hat === 'sailor' || L.coat === 'stripes') { g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(cx - 30, by + 4); g.lineTo(cx + 30, by + 4); g.lineTo(cx + 6, by + 46); g.lineTo(cx - 10, by + 40); g.closePath(); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); }

  // head
  const hy = by - headR + 18 + Math.sin((P.walk || 0) * Math.PI * 2) * 3 * st, hx = cx + 4;
  if (L.hair === 'long') { g.fillStyle = L.hairColor || '#5a3a22'; g.beginPath(); g.ellipse(hx - 10, hy + 40, headR * 1.05, headR * 1.1, 0, 0, 7); g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
  g.fillStyle = skin; g.beginPath(); g.ellipse(hx, hy, headR, headR * 0.98, 0, 0, 7); g.fill();
  if (P.green) { g.fillStyle = `rgba(120,190,60,${0.55 * P.green})`; g.fill(); }
  g.save(); g.beginPath(); g.ellipse(hx, hy, headR, headR * 0.98, 0, 0, 7); g.clip();
  g.fillStyle = 'rgba(70,90,160,.13)'; g.beginPath(); g.ellipse(hx - headR * 0.9, hy + 20, headR * 0.7, headR * 1.2, 0, 0, 7); g.fill(); // cool shadow side
  if (L.hair === 'side' || L.hair === 'tuft' || L.hair === 'bun') { g.fillStyle = L.hairColor || '#5a3a22'; g.beginPath(); g.ellipse(hx - headR * 0.75, hy - headR * 0.15, headR * 0.42, headR * 0.6, 0.4, 0, 7); g.fill(); }
  if (L.beard === 'stubble' || L.beard === 'full') { g.fillStyle = L.beard === 'full' ? (L.hairColor || '#5a3a22') : 'rgba(90,70,60,.25)'; g.beginPath(); g.ellipse(hx + 10, hy + headR * 0.75, headR * 0.85, headR * 0.5, 0, 0, 7); g.fill(); }
  g.restore();
  g.beginPath(); g.ellipse(hx, hy, headR, headR * 0.98, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  if (L.hair === 'bun') { g.fillStyle = L.hairColor || '#5a3a22'; g.beginPath(); g.arc(hx - 20, hy - headR - 6, 34, 0, 7); g.fill(); g.lineWidth = 7; g.stroke(); }
  if (L.hair === 'tuft') { g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(hx, hy - headR); g.quadraticCurveTo(hx + 10, hy - headR - 40, hx + 34, hy - headR - 30); g.stroke(); }

  // face (looks toward the facing side)
  const fx = hx + 26 + (P.look || 0) * 12, fy = hy + 4 + (P.lookY || 0) * 8, e = P.expr || 'calm';
  const blink = (P.blink || 0) > 0.5;
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 7;
  const eye = (x: number, kind: string) => {
    if (blink || kind === 'happy') { g.beginPath(); g.arc(x, fy - 2, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
    if (kind === 'shock' || kind === 'scared') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, fy - 6, 22, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x + 3, fy - 4, 6, 0, 7); g.fill(); return; }
    g.beginPath(); g.ellipse(x, fy - 4, 8, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 3, fy - 9, 3, 0, 7); g.fill(); g.fillStyle = INK;
    if (kind === 'smug' || kind === 'sly' || kind === 'sick') { g.fillStyle = L.skin || '#fff3e6'; g.fillRect(x - 14, fy - 24, 28, 14); g.fillStyle = INK; g.beginPath(); g.moveTo(x - 14, fy - 10); g.lineTo(x + 14, fy - 10); g.stroke(); }
  };
  eye(fx - 30, e === 'wink' ? 'calm' : e); if (e === 'wink') { g.beginPath(); g.arc(fx + 22, fy - 2, 12, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } else eye(fx + 22, e);
  // brows
  const brow = (x: number, s: number) => {
    const t = e === 'angry' ? 0.45 * s : e === 'sad' || e === 'scared' ? -0.4 * s : e === 'shock' ? 0 : e === 'smug' || e === 'sly' ? 0.15 * s : 0.05 * s;
    const yy = fy - (e === 'shock' || e === 'scared' ? 44 : 30);
    g.beginPath(); g.moveTo(x - 13, yy - Math.sin(t) * 13); g.lineTo(x + 13, yy + Math.sin(t) * 13); g.stroke();
  };
  if (e !== 'calm' && e !== 'happy') { brow(fx - 30, 1); brow(fx + 22, -1); }
  // mouth
  const mx = fx - 4, my = fy + 42;
  g.lineWidth = 7;
  if (talk > 0.05) {
    g.fillStyle = '#5a1f1f'; g.beginPath(); g.ellipse(mx, my, 16 + talk * 6, 4 + talk * 18, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#e86a6a'; g.beginPath(); g.ellipse(mx, my + talk * 8, 9, 3 + talk * 6, 0, 0, Math.PI); g.fill();
  } else if (e === 'happy' || e === 'smug' || e === 'sly' || e === 'wink') {
    g.beginPath(); g.arc(mx + (e === 'smug' || e === 'sly' ? 8 : 0), my - 10, 20, Math.PI * 0.15, Math.PI * (e === 'smug' || e === 'sly' ? 0.6 : 0.85)); g.stroke();
  } else if (e === 'shock' || e === 'scared') { g.fillStyle = '#5a1f1f'; g.beginPath(); g.ellipse(mx, my + 4, 12, 16, 0, 0, 7); g.fill(); g.stroke(); }
  else if (e === 'angry' || e === 'sad') { g.beginPath(); g.arc(mx, my + 16, 18, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
  else if (e === 'disgust' || e === 'sick') { g.beginPath(); g.moveTo(mx - 20, my); for (let i = 1; i <= 4; i++) g.lineTo(mx - 20 + i * 10, my + (i % 2 ? -6 : 4)); g.stroke(); }
  else { g.beginPath(); g.moveTo(mx - 14, my); g.lineTo(mx + 12, my); g.stroke(); }
  if (L.beard === 'moustache') { g.fillStyle = L.hairColor || '#5a3a22'; g.beginPath(); g.ellipse(mx - 12, my - 12, 18, 8, 0.25, 0, 7); g.ellipse(mx + 12, my - 12, 18, 8, -0.25, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); }
  if (L.cheeks) { g.fillStyle = 'rgba(240,110,110,.35)'; g.beginPath(); g.arc(fx - 52, fy + 26, 14, 0, 7); g.arc(fx + 44, fy + 26, 14, 0, 7); g.fill(); }
  if (P.sweat) { g.globalAlpha = P.sweat; g.fillStyle = '#9fd6ff'; g.beginPath(); g.moveTo(hx - headR * 0.75, hy - 50); g.quadraticCurveTo(hx - headR * 0.9, hy - 18, hx - headR * 0.75, hy - 14); g.quadraticCurveTo(hx - headR * 0.6, hy - 18, hx - headR * 0.75, hy - 50); g.fill(); g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; }
  if (L.scar) { g.lineWidth = 4; g.beginPath(); g.moveTo(fx + 40, fy - 30); g.lineTo(fx + 56, fy + 10); g.stroke(); }

  // hat
  const hc = L.hatColor || '#2b2d42', top = hy - headR * 0.98;
  g.strokeStyle = INK; g.lineWidth = 8;
  const hat = L.hat || 'none';
  if (hat === 'sailor') { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(hx, top + 30, headR * 0.85, 34, 0, Math.PI, 0); g.lineTo(hx + headR * 0.85, top + 40); g.lineTo(hx - headR * 0.85, top + 40); g.closePath(); g.fill(); g.stroke(); g.fillStyle = hc; g.fillRect(hx - headR * 0.86, top + 26, headR * 1.72, 16); g.strokeRect(hx - headR * 0.86, top + 26, headR * 1.72, 16); }
  if (hat === 'tricorn') { g.fillStyle = hc; g.beginPath(); g.moveTo(hx - headR * 1.25, top + 36); g.quadraticCurveTo(hx, top - 70, hx + headR * 1.25, top + 36); g.quadraticCurveTo(hx, top + 8, hx - headR * 1.25, top + 36); g.fill(); g.stroke(); g.strokeStyle = '#f4d35e'; g.lineWidth = 6; g.beginPath(); g.moveTo(hx - headR * 1.1, top + 30); g.quadraticCurveTo(hx, top + 4, hx + headR * 1.1, top + 30); g.stroke(); g.strokeStyle = INK; }
  if (hat === 'bandana') { g.fillStyle = hc; g.beginPath(); g.ellipse(hx, top + 34, headR * 0.98, 46, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(hx - headR * 0.9, top + 34); g.lineTo(hx - headR * 1.35, top + 70); g.lineTo(hx - headR * 1.1, top + 20); g.fill(); g.stroke(); g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(hx - 60 + i * 30, top + 10 + (i % 2) * 12, 5, 0, 7); g.fill(); } }
  if (hat === 'chef') { g.fillStyle = '#ffffff'; g.fillRect(hx - headR * 0.7, top - 20, headR * 1.4, 54); g.strokeRect(hx - headR * 0.7, top - 20, headR * 1.4, 54); for (const dx of [-0.45, 0, 0.45]) { g.beginPath(); g.arc(hx + dx * headR, top - 40, 46, 0, 7); g.fill(); g.stroke(); } g.fillRect(hx - headR * 0.66, top - 30, headR * 1.32, 50); }
  if (hat === 'bowler' || hat === 'top') { const th = hat === 'top' ? 120 : 64; g.fillStyle = hc; g.beginPath(); g.roundRect(hx - headR * 0.62, top - th + 30, headR * 1.24, th, hat === 'top' ? 8 : [60, 60, 8, 8]); g.fill(); g.stroke(); g.beginPath(); g.ellipse(hx, top + 28, headR * 1.0, 16, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = shade(hc, 0.3); g.fillRect(hx - headR * 0.6, top + 2, headR * 1.2, 12); }
  if (hat === 'cap' || hat === 'beanie' || hat === 'helmet') { g.fillStyle = hc; g.beginPath(); g.ellipse(hx, top + 40, headR * 0.98, 62, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); if (hat === 'cap') { g.beginPath(); g.ellipse(hx + headR * 0.75, top + 40, 52, 12, 0, 0, 7); g.fill(); g.stroke(); } if (hat === 'beanie') { g.fillStyle = shade(hc, 0.3); g.fillRect(hx - headR, top + 26, headR * 2, 20); g.beginPath(); g.arc(hx, top - 26, 18, 0, 7); g.fill(); g.stroke(); } }
  if (hat === 'crown') { g.fillStyle = '#f4c430'; g.beginPath(); g.moveTo(hx - 70, top + 30); g.lineTo(hx - 70, top - 30); g.lineTo(hx - 35, top); g.lineTo(hx, top - 44); g.lineTo(hx + 35, top); g.lineTo(hx + 70, top - 30); g.lineTo(hx + 70, top + 30); g.closePath(); g.fill(); g.stroke(); }

  // front arm, with what it holds
  const [ax, ay] = arm(P.armF || [-8, 10], true);
  const h = P.hold || 'none';
  g.lineWidth = 7; g.strokeStyle = INK;
  if (h === 'spoon') { g.strokeStyle = '#c9ced6'; g.lineWidth = 9; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 50, ay - 50); g.stroke(); g.fillStyle = '#c9ced6'; g.beginPath(); g.ellipse(ax + 58, ay - 60, 14, 20, 0.8, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = '#d8e8a0'; g.beginPath(); g.ellipse(ax + 58, ay - 64, 10, 12, 0.8, 0, 7); g.fill(); }
  if (h === 'bowl' || h === 'plate') { g.fillStyle = h === 'bowl' ? '#e9ecef' : '#ffffff'; g.beginPath(); g.ellipse(ax + 10, ay - 6, 50, h === 'bowl' ? 22 : 10, 0, 0, Math.PI); g.lineTo(ax - 40, ay - 6); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = '#e9e3a8'; g.beginPath(); g.ellipse(ax + 10, ay - 8, 44, 10, 0, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 6; i++) { g.strokeStyle = '#c8b860'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax - 20 + i * 9, ay - 12); g.lineTo(ax - 10 + i * 9, ay - 4); g.stroke(); } }
  if (h === 'mug') { g.fillStyle = '#b5651d'; g.beginPath(); g.roundRect(ax - 10, ay - 60, 44, 56, 6); g.fill(); g.stroke(); }
  if (h === 'scope') { g.fillStyle = '#b08a3e'; g.save(); g.translate(ax, ay); g.rotate(-0.5); g.fillRect(0, -12, 130, 24); g.strokeRect(0, -12, 130, 24); g.fillStyle = '#6b4f1d'; g.fillRect(90, -15, 44, 30); g.strokeRect(90, -15, 44, 30); g.restore(); }
  if (h === 'paper') { g.fillStyle = '#f8f1dc'; g.save(); g.translate(ax, ay - 70); g.rotate(-0.1); g.fillRect(-10, 0, 90, 120); g.strokeRect(-10, 0, 90, 120); g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(4, 20 + i * 16); g.lineTo(64, 20 + i * 16); g.stroke(); } g.restore(); }
  if (h === 'cane' || h === 'sword') { g.strokeStyle = h === 'cane' ? '#6b4423' : '#d0d6de'; g.lineWidth = 10; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 30, ay + (h === 'cane' ? 200 : -180)); g.stroke(); }
  g.restore();
};
