import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mouthAt } from "./timing";

/* ---------- texture helpers ---------- */
const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const rnd = (s: number) => {
  const x = Math.sin(s * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const denim = (dark: string, light: string, seed: number) =>
  canvasTex(128, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, dark);
    grd.addColorStop(0.55, light);
    grd.addColorStop(1, dark);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd(i + seed) > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.13)";
      g.fillRect(rnd(i * 3 + seed) * 128, rnd(i * 7 + seed) * 256, 2, 4);
    }
    g.strokeStyle = "rgba(230,180,90,0.7)";
    g.lineWidth = 2;
    g.strokeRect(8, 4, 112, 248);
    g.beginPath();
    g.moveTo(20, 10);
    g.quadraticCurveTo(30, 60, 70, 50);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.fillRect(20, 150, 88, 40);
  });

type ShirtStyle = "plain" | "stripe" | "plaid" | "star" | "hoodie";
const shirtTex = (color: string, style: ShirtStyle, accent: string, skin = "#f5cfa0") =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    const sh = g.createLinearGradient(0, 0, 0, 256);
    sh.addColorStop(0, "rgba(255,255,255,0.08)");
    sh.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = sh;
    g.fillRect(0, 0, 256, 256);
    if (style === "stripe") {
      g.fillStyle = accent;
      for (let y = 0; y < 256; y += 36) g.fillRect(0, y, 256, 16);
    }
    if (style === "plaid") {
      g.globalAlpha = 0.45;
      g.fillStyle = accent;
      for (let y = 0; y < 256; y += 48) g.fillRect(0, y, 256, 14);
      for (let x = 0; x < 256; x += 48) g.fillRect(x, 0, 14, 256);
      g.globalAlpha = 1;
    }
    if (style === "star") {
      g.fillStyle = accent;
      const star = (cx: number, cy: number, r: number) => {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rr = i % 2 ? r * 0.45 : r;
          g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.fill();
      };
      star(90, 150, 34);
      star(150, 120, 18);
      star(175, 175, 12);
    }
    if (style === "plaid") {
      // open overshirt over a white tee
      g.fillStyle = "#f2f2f2";
      g.fillRect(92, 0, 72, 256);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(88, 0, 4, 256);
      g.fillRect(164, 0, 4, 256);
    }
    if (style === "plain" || style === "stripe" || style === "star" || style === "plaid") {
      g.fillStyle = skin;
      g.beginPath();
      g.ellipse(128, 0, style === "plaid" ? 26 : 34, 22, 0, 0, Math.PI);
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(128, 0, style === "plaid" ? 28 : 36, 24, 0, 0, Math.PI);
      g.stroke();
    }
    if (style === "hoodie") {
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(60, 160, 136, 60);
      g.fillStyle = accent;
      g.fillRect(122, 0, 12, 256);
      g.fillStyle = "white";
      g.fillRect(98, 0, 6, 70);
      g.fillRect(152, 0, 6, 70);
    }
  });

export type Mood = "happy" | "sad" | "neutral" | "shout" | "shock" | "angry" | "smug" | "laugh" | "cry" | "scared" | "sleepy";
/** Face designs (like different Roblox faces). Leave it out and every character gets one from its seed. */
export type FaceStyle = "classic" | "dot" | "cute" | "chill" | "smirk" | "freckles";
const FACE_STYLES: FaceStyle[] = ["classic", "dot", "cute", "chill", "smirk", "freckles"];
const faceCache = new Map<string, THREE.Texture>();
type FaceArgs = { style: FaceStyle; mood: Mood; blink: boolean; level: number; round: boolean; gaze: number; brow: number };
const faceTex = (a: FaceArgs) => {
  const key = `${a.style}-${a.mood}-${a.blink}-${a.level}-${a.round}-${a.gaze}-${a.brow}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const { style, mood, blink, level, round, gaze, brow } = a;
  const tex = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const ink = "#1a1a1a";
    g.fillStyle = ink;
    g.strokeStyle = ink;
    g.lineCap = "round";
    g.lineJoin = "round";
    const L = 92, R = 164, EY = 112; // eye centres
    const gx = gaze * 6;
    const lift = brow * 8 + (mood === "shock" || mood === "scared" ? 10 : 0);

    // ---------- eyebrows ----------
    g.lineWidth = style === "dot" ? 0 : 7;
    if (style !== "dot") {
      g.beginPath();
      if (mood === "angry" || mood === "shout") {
        g.moveTo(70, 68); g.lineTo(108, 86); g.moveTo(186, 68); g.lineTo(148, 86);
      } else if (mood === "sad" || mood === "cry" || mood === "scared") {
        g.moveTo(72, 84 - lift * 0.5); g.lineTo(106, 70 - lift); g.moveTo(184, 84 - lift * 0.5); g.lineTo(150, 70 - lift);
      } else if (mood === "smug" || style === "smirk") {
        g.moveTo(74, 82); g.quadraticCurveTo(90, 78, 106, 80);
        g.moveTo(150, 72 - lift); g.quadraticCurveTo(166, 58 - lift, 182, 68 - lift);
      } else {
        g.moveTo(74, 80 - lift); g.quadraticCurveTo(90, 72 - lift, 106, 78 - lift);
        g.moveTo(150, 78 - lift); g.quadraticCurveTo(166, 72 - lift, 182, 80 - lift);
      }
      g.stroke();
    }

    // ---------- eyes ----------
    const closedArc = (x: number, up: boolean) => {
      g.beginPath();
      if (up) { g.moveTo(x - 13, EY + 6); g.quadraticCurveTo(x, EY - 12, x + 13, EY + 6); }
      else { g.moveTo(x - 12, EY); g.quadraticCurveTo(x, EY + 9, x + 12, EY); }
      g.stroke();
    };
    g.lineWidth = 7;
    if (mood === "laugh") {
      closedArc(L, true); closedArc(R, true);
    } else if (blink) {
      closedArc(L, false); closedArc(R, false);
    } else if (mood === "shock" || mood === "scared") {
      // big white eyes with tiny pupils
      [L, R].forEach((x) => {
        g.fillStyle = "white"; g.beginPath(); g.ellipse(x, EY, 19, 23, 0, 0, Math.PI * 2); g.fill();
        g.lineWidth = 5; g.stroke();
        g.fillStyle = ink; g.beginPath(); g.arc(x + gx * 0.8, EY + 2, 6, 0, Math.PI * 2); g.fill();
      });
    } else {
      const lid = mood === "sleepy" || mood === "smug" || style === "chill" ? 0.5 : mood === "angry" ? 0.3 : 0;
      [L, R].forEach((x, i) => {
        const cx = x + gx;
        if (style === "dot") {
          g.beginPath(); g.arc(cx, EY, 9, 0, Math.PI * 2); g.fill();
        } else {
          const rx = style === "cute" ? 17 : 13;
          const ry = style === "cute" ? 22 : 18;
          g.beginPath(); g.ellipse(cx, EY, rx, ry, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = "white";
          g.beginPath();
          g.arc(cx + 4, EY - 8, style === "cute" ? 7 : 5, 0, Math.PI * 2);
          if (style === "cute") g.arc(cx - 6, EY + 8, 3, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = ink;
          if (style === "cute") {
            g.lineWidth = 4; g.beginPath();
            const s = i === 0 ? -1 : 1;
            g.moveTo(x + s * 14, EY - 14); g.lineTo(x + s * 22, EY - 22);
            g.moveTo(x + s * 17, EY - 6); g.lineTo(x + s * 26, EY - 10);
            g.stroke(); g.lineWidth = 7;
          }
          if (lid > 0) {
            // eyelid: skin-coloured cover is not possible on a decal, so draw a heavy lid line and clear above it
            g.save(); g.globalCompositeOperation = "destination-out";
            g.fillRect(x - 24, EY - 26, 48, 26 * lid + 4);
            g.restore();
            g.beginPath(); g.moveTo(x - 16, EY - 26 + 26 * lid + 4); g.lineTo(x + 16, EY - 26 + 26 * lid + 4); g.stroke();
          }
        }
      });
    }
    // tears
    if (mood === "cry") {
      g.fillStyle = "rgba(80,170,255,0.85)";
      [L, R].forEach((x) => { g.beginPath(); g.moveTo(x - 4, EY + 16); g.quadraticCurveTo(x - 10, EY + 70, x + 2, EY + 80); g.quadraticCurveTo(x + 8, EY + 60, x + 4, EY + 16); g.fill(); });
      g.fillStyle = ink;
    }
    // cheeks / freckles
    if (mood === "happy" || mood === "laugh" || style === "cute") {
      g.fillStyle = "rgba(255,120,120,0.30)";
      g.beginPath(); g.ellipse(64, 150, 16, 9, 0, 0, Math.PI * 2); g.ellipse(192, 150, 16, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = ink;
    }
    if (style === "freckles") {
      g.fillStyle = "rgba(140,80,40,0.6)";
      [[60, 142], [70, 150], [56, 154], [196, 142], [186, 150], [200, 154]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = ink;
    }
    if (mood === "angry") {
      // anger vein
      g.strokeStyle = "#d63b3b"; g.lineWidth = 5; g.beginPath();
      g.moveTo(196, 44); g.lineTo(206, 54); g.moveTo(214, 44); g.lineTo(204, 54); g.moveTo(196, 64); g.lineTo(206, 54); g.moveTo(214, 64); g.lineTo(204, 54);
      g.stroke(); g.strokeStyle = ink;
    }

    // ---------- mouth ----------
    const MY = 172;
    const openMouth = (w: number, h: number, y = MY) => {
      g.fillStyle = "#3a1414"; g.beginPath(); g.ellipse(128, y, w, h, 0, 0, Math.PI * 2); g.fill();
      if (h > 9 && !round) { g.fillStyle = "white"; g.fillRect(128 - w * 0.6, y - h + 1, w * 1.2, Math.min(7, h * 0.3)); }
      if (h > 7) { g.fillStyle = "#e0605a"; g.beginPath(); g.ellipse(128, y + h * 0.5, w * 0.55, h * 0.32, 0, 0, Math.PI * 2); g.fill(); }
      g.lineWidth = 5; g.strokeStyle = ink; g.beginPath(); g.ellipse(128, y, w, h, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = ink;
    };
    g.lineWidth = 9;
    const boost = mood === "shout" || mood === "laugh" ? 1.35 : mood === "scared" ? 0.8 : 1;
    if (level > 0) {
      if (round) openMouth((7 + level * 3) * boost, (8 + level * 5) * boost);
      else openMouth((14 + level * 6) * boost, (5 + level * 7) * boost);
    } else if (mood === "laugh") {
      // big "D" grin
      g.fillStyle = "#3a1414"; g.beginPath(); g.moveTo(92, 160); g.lineTo(164, 160); g.quadraticCurveTo(160, 206, 128, 208); g.quadraticCurveTo(96, 206, 92, 160); g.fill();
      g.fillStyle = "white"; g.fillRect(96, 160, 64, 8);
      g.fillStyle = "#e0605a"; g.beginPath(); g.ellipse(128, 196, 18, 8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = ink;
    } else if (mood === "shout") {
      openMouth(26, 20);
    } else if (mood === "shock") {
      openMouth(12, 16);
    } else {
      g.beginPath();
      if (mood === "happy") {
        if (style === "dot") g.arc(128, 140, 40, 0.22 * Math.PI, 0.78 * Math.PI);
        else if (style === "smirk") { g.moveTo(104, 172); g.quadraticCurveTo(136, 184, 156, 162); }
        else g.arc(128, 146, 36, 0.2 * Math.PI, 0.8 * Math.PI);
      } else if (mood === "smug") { g.moveTo(106, 174); g.quadraticCurveTo(140, 180, 156, 160); }
      else if (mood === "sad" || mood === "cry") g.arc(128, 204, 30, 1.22 * Math.PI, 1.78 * Math.PI);
      else if (mood === "angry") { g.moveTo(106, 182); g.quadraticCurveTo(128, 168, 150, 182); }
      else if (mood === "scared") { g.moveTo(104, 176); for (let k = 0; k < 6; k++) g.lineTo(108 + k * 8, k % 2 ? 170 : 178); }
      else if (mood === "sleepy") { g.moveTo(116, 174); g.lineTo(140, 174); }
      else { g.moveTo(110, 172); g.lineTo(146, 172); }
      g.stroke();
    }
  });
  faceCache.set(key, tex);
  return tex;
};

/* text sprites */
const labelTex = (text: string, kind: "counter" | "bubble", color: string) => {
  const font = kind === "counter" ? "800 64px 'DM Sans', 'Fira Sans', sans-serif" : "700 58px 'DM Sans', 'Fira Sans', sans-serif";
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = font;
  const tw = Math.max(m.measureText(text).width, kind === "counter" ? 60 : 40);
  const w = Math.ceil(tw + (kind === "counter" ? 70 : 90));
  const h = kind === "counter" ? 100 : 150;
  const tex = canvasTex(w, h, (g) => {
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (kind === "counter") {
      g.fillStyle = "rgba(10,10,14,0.82)";
      g.strokeStyle = color;
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(5, 5, w - 10, h - 10, 45);
      g.fill();
      g.stroke();
      g.fillStyle = color;
      g.fillText(text, w / 2, h / 2 + 3);
    } else {
      g.fillStyle = "white";
      g.beginPath();
      g.roundRect(4, 4, w - 8, h - 44, 34);
      g.fill();
      g.beginPath();
      g.moveTo(w / 2 - 22, h - 42);
      g.lineTo(w / 2, h - 6);
      g.lineTo(w / 2 + 22, h - 42);
      g.fill();
      g.fillStyle = "#1b1b1b";
      g.fillText(text, w / 2, (h - 40) / 2 + 4);
    }
  });
  return { tex, aspect: w / h };
};

const Label: React.FC<{ text: string; kind: "counter" | "bubble"; color?: string; y: number; height: number; scale?: number }> = ({ text, kind, color = "#ffd54a", y, height, scale = 1 }) => {
  const { tex, aspect } = useMemo(() => labelTex(text, kind, color), [text, kind, color]);
  return (
    <sprite position={[0, y, 0]} scale={[height * aspect * scale, height * scale, 1]} renderOrder={10}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
};

/* ---------- character ---------- */
let fabricBump: THREE.Texture | null = null;
const getFabric = () => {
  if (fabricBump) return fabricBump;
  fabricBump = canvasTex(128, 128, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3000; i++) {
      const v = 100 + Math.floor(rnd(i) * 60);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rnd(i * 3) * 128, rnd(i * 5) * 128, 1, 2);
    }
  });
  fabricBump.colorSpace = THREE.NoColorSpace;
  return fabricBump;
};
// Roblox-like head: a cylinder with rounded top/bottom edges
const headGeo = (() => {
  const pts: THREE.Vector2[] = [];
  const R = 0.64, H = 0.6, c = 0.26;
  pts.push(new THREE.Vector2(0, -H));
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - c + Math.cos(a) * c, -H + c + Math.sin(a) * c));
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R - c + Math.cos(a) * c, H - c + Math.sin(a) * c));
  }
  pts.push(new THREE.Vector2(0, H));
  return new THREE.LatheGeometry(pts, 40);
})();
const faceGeo = new THREE.CylinderGeometry(0.646, 0.646, 1.0, 24, 1, true, -0.8, 1.6);
const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
const GEO = {
  limb: rounded(1, 2, 1, 0.08),
  torso: rounded(2, 2, 1, 0.08),
  head: rounded(1.25, 1.2, 1.2, 0.32),
  tuft: rounded(1, 1, 1, 0.3),
  belt: rounded(2.04, 0.2, 1.04, 0.05),
  shoe: rounded(1.06, 0.42, 1.22, 0.12),
  sole: rounded(1.08, 0.14, 1.26, 0.05),
  hood: rounded(1.6, 0.55, 0.6, 0.22),
};

export type Look = {
  skin: string;
  shirt: string;
  shirtStyle: ShirtStyle;
  accent: string;
  jeans: [string, string];
  hair: string;
  hairStyle: "messy" | "short" | "long" | "bald";
  seed: number;
  shoe?: string;
  /** accessories */
  acc?: ("cap" | "headphones" | "backpack" | "glasses")[];
  accColor?: string;
  /** face design; default picks one from seed so characters look different */
  face?: FaceStyle;
};

const Hair: React.FC<{ color: string; style: Look["hairStyle"]; seed: number }> = ({ color, style, seed }) => {
  const mats = useMemo(() => {
    const c = new THREE.Color(color);
    const hi = c.clone().multiplyScalar(1.15);
    const lo = c.clone().multiplyScalar(0.88);
    return [c, hi, lo].map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.05 }));
  }, [color]);
  if (style === "bald") return null;
  // [x, y, z, sx, sy, sz, rx, rz]
  const t: number[][] = [
    [0, 0.47, -0.05, 1.36, 0.42, 1.34, 0, 0],
    [0, 0.05, -0.56, 1.36, 1.0, 0.32, 0, 0],
    [-0.63, 0.12, -0.12, 0.2, 0.75, 1.1, 0, 0],
    [0.63, 0.12, -0.12, 0.2, 0.75, 1.1, 0, 0],
  ];
  if (style === "messy") {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      t.push([Math.cos(a) * 0.4, 0.66 + rnd(seed + i) * 0.06, Math.sin(a) * 0.4 - 0.05, 0.48, 0.24, 0.42, (rnd(seed + i * 3) - 0.5) * 0.35, (rnd(seed + i * 7) - 0.5) * 0.5]);
    }
    for (let i = 0; i < 6; i++) {
      t.push([-0.5 + i * 0.2, 0.5 - rnd(seed + i * 11) * 0.06, 0.56, 0.28, 0.3 + rnd(seed + i) * 0.08, 0.18, 0.35, (rnd(seed * 3 + i) - 0.5) * 0.5]);
    }
    for (let i = 0; i < 5; i++) t.push([-0.5 + i * 0.25, -0.38 - rnd(seed + i * 5) * 0.1, -0.6, 0.3, 0.42, 0.2, -0.15, (rnd(i + seed) - 0.5) * 0.4]);
  }
  if (style === "short") {
    t.push([0, 0.42, 0.5, 1.32, 0.26, 0.24, 0.2, 0]);
    for (let i = 0; i < 5; i++) t.push([-0.45 + i * 0.22, 0.66, -0.1 + rnd(seed + i) * 0.3, 0.42, 0.2, 0.5, 0, (rnd(seed + i * 2) - 0.5) * 0.4]);
  }
  if (style === "long") {
    t.push([0, 0.42, 0.52, 1.3, 0.3, 0.24, 0.2, 0.08]);
    t.push([-0.68, -0.5, -0.05, 0.26, 1.6, 1.0, 0, 0.04]);
    t.push([0.68, -0.5, -0.05, 0.26, 1.6, 1.0, 0, -0.04]);
    t.push([0, -0.55, -0.62, 1.36, 1.7, 0.28, 0, 0]);
  }
  return (
    <group>
      {t.map(([x, y, z, sx, sy, sz, rx, rz], i) => (
        <mesh key={i} geometry={GEO.tuft} material={mats[i < 4 ? 0 : i % 3]} position={[x, y, z]} scale={[sx, sy, sz]} rotation={[rx, 0, rz]} castShadow />
      ))}
    </group>
  );
};

export type CharProps = {
  look: Look;
  pos: [number, number, number];
  rotY?: number;
  t: number;
  walk?: boolean;
  /** running: faster, bigger strides with a forward lean */
  run?: boolean;
  /** pose blends: true/false or a number 0..1 to ease in/out (use interpolate over ~0.25 s) */
  wave?: boolean | number;
  armsUp?: boolean | number;
  flail?: boolean | number;
  armsForward?: boolean | number;
  /** small hop of surprise/shock, 0..1 progress of the hop (one-shot), e.g. interpolate(t,[t0,t0+0.4],[0,1]) */
  startle?: number;
  jump?: boolean;
  talk?: boolean;
  mood?: Mood;
  /** where the eyes look: -1 left, 0 centre, 1 right (default: wanders on its own) */
  gaze?: number;
  counter?: string;
  counterColor?: string;
  counterScale?: number;
  bubble?: string;
  tilt?: number;
  pitch?: number;
  headTilt?: number;
  headYaw?: number;
  phase?: number;
  /** Roblox-style sit: legs straight forward. Put pos y≈-0.1 on a Bench seat. */
  sit?: boolean;
};

export const Character: React.FC<CharProps> = ({
  look, pos, rotY = 0, t, walk, run, wave, armsUp, flail, armsForward, startle = 0, jump, talk, mood = "happy", counter, counterColor = "#ffd54a",
  counterScale = 1, bubble, tilt = 0, pitch = 0, headTilt = 0, headYaw = 0, phase = 0, sit, gaze,
}) => {
  const mats = useMemo(() => {
    const skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.6 });
    const bump = getFabric();
    const shirt = new THREE.MeshStandardMaterial({ map: shirtTex(look.shirt, look.shirtStyle, look.accent, look.skin), roughness: 0.85, bumpMap: bump, bumpScale: 1.2 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt).multiplyScalar(0.88), roughness: 0.85, bumpMap: bump, bumpScale: 1.2 });
    const sleeve = new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.85, bumpMap: bump, bumpScale: 1.2 });
    const cuff = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt).multiplyScalar(0.75), roughness: 0.85 });
    const jeans = new THREE.MeshStandardMaterial({ map: denim(look.jeans[0], look.jeans[1], look.seed), roughness: 0.9, bumpMap: bump, bumpScale: 1.5 });
    const belt = new THREE.MeshStandardMaterial({ color: "#2a211c", roughness: 0.6 });
    const acc = new THREE.MeshStandardMaterial({ color: look.accColor ?? "#e74c3c", roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: "#1d1d22", roughness: 0.4 });
    const shoe = new THREE.MeshStandardMaterial({ color: look.shoe ?? "#f4f4f4", roughness: 0.5 });
    const sole = new THREE.MeshStandardMaterial({ color: "#3a3a3a", roughness: 0.8 });
    return { skin, shirt, side, sleeve, cuff, jeans, shoe, sole, belt, acc, dark };
  }, [look]);

  const tt = t + phase;
  // blinking at an uneven rhythm (double blinks now and then)
  const bp = (tt + look.seed * 0.37) % 3.7;
  const blink = bp < 0.11 || (look.seed % 3 === 0 && bp > 0.28 && bp < 0.37);
  // lip sync from the narration audio (falls back to flapping without timing data)
  let level = 0;
  let roundM = false;
  if (talk) {
    const m = mouthAt(t);
    if (m) { level = m.level; roundM = m.round; }
    else level = Math.sin(tt * 22) > -0.1 ? 2 : 0;
  }
  // eyes wander a little when not told where to look
  const gz = gaze ?? Math.max(-1, Math.min(1, Math.round(Math.sin(tt * 0.55 + look.seed * 1.7) * 1.25)));
  const brow = talk && level >= 3 ? 1 : 0;
  const style: FaceStyle = look.face ?? FACE_STYLES[look.seed % FACE_STYLES.length];
  const face = faceTex({ style, mood, blink: blink && mood !== "laugh", level, round: roundM, gaze: gz, brow });

  const amt = (v: boolean | number | undefined) => (typeof v === "number" ? Math.max(0, Math.min(1, v)) : v ? 1 : 0);
  const mixA = (a: number, b: number, k: number) => a + (b - a) * k;
  const smooth = (k: number) => k * k * (3 - 2 * k);
  const moving = walk || run;
  const cyc = tt * (run ? 12.5 : 8.5);
  const stride = run ? 1.05 : 0.75;
  const swing = moving ? Math.sin(cyc) * stride : 0;
  const bob = moving ? Math.abs(Math.cos(cyc)) * (run ? 0.3 : 0.16) : 0;
  // jump with anticipation, squash on landing and stretch in the air
  const jp = jump ? (tt * 1.6) % 1 : 0;
  const air = jump ? Math.max(0, Math.sin(Math.min(1, Math.max(0, (jp - 0.15) / 0.7)) * Math.PI)) : 0;
  const crouch = jump ? (jp < 0.15 ? Math.sin((jp / 0.15) * Math.PI) : jp > 0.85 ? Math.sin(((jp - 0.85) / 0.15) * Math.PI) : 0) : 0;
  const st = Math.max(0, Math.min(1, startle));
  const startleHop = st > 0 && st < 1 ? Math.sin(st * Math.PI) * 0.6 : 0;
  const hop = air * 1.6 + startleHop;
  const squashY = 1 - crouch * 0.12 + air * 0.06;
  const squashXZ = 1 + crouch * 0.08 - air * 0.03;
  const breathe = Math.sin(tt * 2.1) * 0.025;
  const talkBounce = talk ? Math.abs(Math.sin(tt * 11)) * 0.03 : 0;
  const sway = moving ? Math.sin(cyc) * (run ? 0.14 : 0.08) : Math.sin(tt * 1.3) * 0.025;
  const lean = run ? 0.22 : walk ? 0.06 : 0;
  const idleArm = Math.sin(tt * 1.7) * 0.05;

  let rArm = moving ? swing * 0.9 : idleArm;
  let lArm = moving ? -swing * 0.9 : -idleArm;
  let rArmZ = 0.03;
  let lArmZ = -0.03;
  if (talk && !moving) {
    rArm = -0.35 + Math.sin(tt * 5) * 0.25;
    rArmZ = 0.12;
  }
  const kf = smooth(amt(armsForward));
  rArm = mixA(rArm, -1.45 + Math.sin(tt * 6) * 0.08, kf);
  lArm = mixA(lArm, -1.45 - Math.sin(tt * 6) * 0.08, kf);
  const kw = smooth(amt(wave));
  rArm = mixA(rArm, -2.6, kw);
  rArmZ = mixA(rArmZ, 0.35 + Math.sin(tt * 11) * 0.35, kw);
  const ku = smooth(Math.max(amt(armsUp), jump ? 1 : 0, st > 0 && st < 1 ? Math.sin(st * Math.PI) : 0));
  rArm = mixA(rArm, -2.9 + Math.sin(tt * 12) * 0.2, ku);
  lArm = mixA(lArm, -2.9 - Math.sin(tt * 12) * 0.2, ku);
  rArmZ = mixA(rArmZ, 0.2, ku);
  lArmZ = mixA(lArmZ, -0.2, ku);
  const kl = smooth(amt(flail));
  rArm = mixA(rArm, -2.2 + Math.sin(tt * 19) * 0.9, kl);
  lArm = mixA(lArm, -2.2 - Math.sin(tt * 19) * 0.9, kl);
  rArmZ = mixA(rArmZ, 0.5, kl);
  lArmZ = mixA(lArmZ, -0.5, kl);
  const legL = sit ? -1.5 : moving ? swing : jump ? -0.25 * air : 0;
  const legR = sit ? -1.5 : moving ? -swing : jump ? -0.25 * air : 0;
  // head: idle look-around, nods while talking, counter-bob while walking/running
  const headIdle = Math.sin(tt * 0.9) * 0.08 + (talk ? Math.sin(tt * 4.3) * 0.06 : 0);
  const headNod = (talk ? Math.sin(tt * 4.3) * 0.04 : 0) - (moving ? lean * 0.6 : 0) + (moving ? Math.cos(cyc * 2) * 0.03 : 0);

  return (
    <group position={[pos[0], pos[1] + bob + hop, pos[2]]} rotation={[pitch, rotY, tilt]} scale={[squashXZ, squashY, squashXZ]}>
      {/* legs with sneakers */}
      {[
        [-0.5, legL],
        [0.5, legR],
      ].map(([x, r]) => (
        <group key={x} position={[x, 2, 0]} rotation={[r, 0, 0]}>
          <mesh geometry={GEO.limb} material={mats.jeans} position={[0, -0.95, 0]} scale={[1, 0.95, 1]} castShadow />
          <mesh geometry={GEO.shoe} material={mats.shoe} position={[0, -1.8, 0.08]} castShadow />
          <mesh geometry={GEO.sole} material={mats.sole} position={[0, -1.95, 0.08]} />
          {[-0.54, 0.54].map((sx) => (
            <mesh key={sx} material={mats.acc} position={[sx, -1.76, 0.12]}>
              <boxGeometry args={[0.03, 0.12, 0.7]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* upper body sways */}
      <group position={[0, 2 + talkBounce, 0]} rotation={[lean, sway, Math.sin(tt * 1.3) * 0.015]}>
        <mesh geometry={GEO.torso} position={[0, 1 + breathe, 0]} castShadow>
          <primitive object={mats.side} attach="material-0" />
          <primitive object={mats.side} attach="material-1" />
          <primitive object={mats.side} attach="material-2" />
          <primitive object={mats.side} attach="material-3" />
          <primitive object={mats.shirt} attach="material-4" />
          <primitive object={mats.side} attach="material-5" />
        </mesh>
        <mesh geometry={GEO.belt} material={mats.belt} position={[0, 0.06, 0]} />
        <mesh position={[0, 0.06, 0.53]}>
          <boxGeometry args={[0.3, 0.16, 0.04]} />
          <meshStandardMaterial color="#d4af37" metalness={0.8} roughness={0.3} />
        </mesh>
        {look.acc?.includes("backpack") && (
          <group position={[0, 1.05 + breathe, -0.78]}>
            <mesh material={mats.acc} castShadow>
              <boxGeometry args={[1.5, 1.6, 0.6]} />
            </mesh>
            <mesh material={mats.dark} position={[0, -0.25, -0.32]}>
              <boxGeometry args={[1.1, 0.6, 0.08]} />
            </mesh>
            {[-0.5, 0.5].map((sx) => (
              <mesh key={sx} material={mats.dark} position={[sx, 0.35, 1.32]}>
                <boxGeometry args={[0.2, 1.3, 0.05]} />
              </mesh>
            ))}
          </group>
        )}
        {look.shirtStyle === "hoodie" && <mesh geometry={GEO.hood} material={mats.side} position={[0, 1.92 + breathe, -0.42]} rotation={[0.35, 0, 0]} castShadow />}
        {/* arms */}
        {[
          [-1, lArm, lArmZ],
          [1, rArm, rArmZ],
        ].map(([side, rx, rz]) => (
          <group key={side} position={[side * 1.5, 1.9 + breathe, 0]} rotation={[rx, 0, rz * side]}>
            <mesh geometry={GEO.limb} material={mats.sleeve} position={[0, -0.85, 0]} scale={[1, 0.66, 1]} castShadow />
            <mesh geometry={GEO.limb} material={mats.cuff} position={[0, -1.5, 0]} scale={[1.02, 0.08, 1.02]} />
            <mesh geometry={GEO.limb} material={mats.skin} position={[0, -1.66, 0]} scale={[0.94, 0.34, 0.94]} castShadow />
          </group>
        ))}
        {/* head */}
        <group position={[0, 2.62 + breathe, 0]} rotation={[headTilt + headNod, headYaw + headIdle, 0]}>
          <mesh geometry={headGeo} material={mats.skin} castShadow />
          <mesh geometry={faceGeo} position={[0, -0.02, 0]}>
            <meshBasicMaterial map={face} transparent />
          </mesh>
          <Hair color={look.hair} style={look.hairStyle} seed={look.seed} />
          {look.acc?.includes("cap") && (
            <group position={[0, 0.42, 0]}>
              <mesh material={mats.acc} castShadow>
                <sphereGeometry args={[0.72, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              <mesh material={mats.acc} position={[0, 0.02, 0.78]} rotation={[0.12, 0, 0]} castShadow>
                <boxGeometry args={[1.1, 0.07, 0.65]} />
              </mesh>
            </group>
          )}
          {look.acc?.includes("headphones") && (
            <group>
              <mesh material={mats.dark} position={[0, 0.05, 0]}>
                <torusGeometry args={[0.8, 0.07, 10, 32, Math.PI]} />
              </mesh>
              {[-0.74, 0.74].map((sx) => (
                <mesh key={sx} material={mats.acc} position={[sx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.3, 0.3, 0.22, 20]} />
                </mesh>
              ))}
            </group>
          )}
          {look.acc?.includes("glasses") && (
            <group position={[0, 0.08, 0.68]}>
              {[-0.21, 0.21].map((sx) => (
                <mesh key={sx} material={mats.dark} position={[sx, 0, 0]}>
                  <torusGeometry args={[0.15, 0.03, 8, 24]} />
                </mesh>
              ))}
              <mesh material={mats.dark}>
                <boxGeometry args={[0.14, 0.03, 0.03]} />
              </mesh>
            </group>
          )}
        </group>
      </group>
      {counter !== undefined && <Label text={counter} kind="counter" color={counterColor} y={6.25 - hop * 0} height={0.62} scale={counterScale} />}
      {bubble && <Label text={bubble} kind="bubble" y={7.2} height={0.8} />}
    </group>
  );
};

/* ---------- world ---------- */
const groundTex = () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = "#3cd357";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd(i) > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.035)";
      g.fillRect(rnd(i * 3) * 256, rnd(i * 5) * 256, 6, 6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  return t;
};

export const Ground: React.FC<{ minX?: number }> = ({ minX = -300 }) => {
  const map = useMemo(groundTex, []);
  const w = 300 - minX;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(minX + 300) / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, 600]} />
      <meshStandardMaterial map={map} roughness={0.95} />
    </mesh>
  );
};

export const Road: React.FC<{ z: number }> = ({ z }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, z]} receiveShadow>
      <planeGeometry args={[400, 7]} />
      <meshStandardMaterial color="#7b8089" roughness={0.9} />
    </mesh>
    {[-4.6, 4.6].map((o) => (
      <mesh key={o} position={[0, 0.12, z + o]} receiveShadow castShadow>
        <boxGeometry args={[400, 0.24, 2.2]} />
        <meshStandardMaterial color="#c9ccd2" roughness={0.9} />
      </mesh>
    ))}
    {Array.from({ length: 40 }).map((_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-200 + i * 10, 0.03, z]}>
        <planeGeometry args={[4, 0.25]} />
        <meshBasicMaterial color="#f0e6b0" />
      </mesh>
    ))}
  </group>
);

export const House: React.FC<{ x: number; z: number; w?: number; h?: number; d?: number; wall: string; roof: string; rotY?: number }> = ({ x, z, w = 10, h = 7, d = 9, wall, roof, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={wall} roughness={0.8} />
    </mesh>
    <mesh position={[0, h + 2.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[Math.max(w, d) * 0.82, 4.4, 4]} />
      <meshStandardMaterial color={roof} roughness={0.8} />
    </mesh>
    <mesh position={[0, 2, d / 2 + 0.05]}>
      <boxGeometry args={[2, 4, 0.2]} />
      <meshStandardMaterial color="#ffffff" roughness={0.6} />
    </mesh>
    {[-w * 0.3, w * 0.3].map((wx) => (
      <mesh key={wx} position={[wx, h * 0.6, d / 2 + 0.05]}>
        <boxGeometry args={[1.8, 1.6, 0.15]} />
        <meshStandardMaterial color="#cfefff" emissive="#7fc8ff" emissiveIntensity={0.15} roughness={0.2} />
      </mesh>
    ))}
  </group>
);

export const Tree: React.FC<{ x: number; z: number; s?: number }> = ({ x, z, s = 1 }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 2, 0]} castShadow>
      <cylinderGeometry args={[0.45, 0.55, 4, 10]} />
      <meshStandardMaterial color="#7a4a26" roughness={0.9} />
    </mesh>
    <mesh position={[0, 5.6, 0]} castShadow>
      <sphereGeometry args={[3, 28, 20]} />
      <meshStandardMaterial color="#1fb33c" roughness={0.65} />
    </mesh>
  </group>
);

export const Fence: React.FC<{ x: number; z: number; len: number }> = ({ x, z, len }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 1.4, 0]} castShadow>
      <boxGeometry args={[len, 0.35, 0.25]} />
      <meshStandardMaterial color="#b7895a" />
    </mesh>
    <mesh position={[0, 0.7, 0]} castShadow>
      <boxGeometry args={[len, 0.35, 0.25]} />
      <meshStandardMaterial color="#b7895a" />
    </mesh>
    {Array.from({ length: Math.floor(len / 2.5) + 1 }).map((_, i) => (
      <mesh key={i} position={[-len / 2 + i * 2.5, 0.9, 0]} castShadow>
        <boxGeometry args={[0.35, 1.8, 0.35]} />
        <meshStandardMaterial color="#9a6f45" />
      </mesh>
    ))}
  </group>
);

export const Town: React.FC = () => (
  <group>
    <Ground />
    <Road z={0} />
    <House x={-26} z={-14} wall="#2ec7ef" roof="#7fd36b" />
    <House x={-13} z={-15} wall="#f3e46c" roof="#6fcf65" h={8} />
    <House x={0} z={-14} wall="#f2f2f2" roof="#8fd780" w={12} />
    <House x={14} z={-15} wall="#ff9fc4" roof="#71c96a" />
    <House x={27} z={-14} wall="#2ec7ef" roof="#7fd36b" h={6} />
    <House x={-20} z={22} wall="#f3e46c" roof="#6fcf65" rotY={Math.PI} />
    <House x={8} z={24} wall="#2ec7ef" roof="#7fd36b" rotY={Math.PI} />
    {[-33, -19.5, -6.5, 7, 20.5, 34].map((x, i) => <Tree key={x} x={x} z={-9.5} s={0.85 + (i % 2) * 0.15} />)}
    <Tree x={-9} z={14} />
    <Tree x={18} z={13} s={0.9} />
    <Fence x={-6} z={-8} len={10} />
  </group>
);

export const Lake: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Ground minX={-300} />
    {/* water covers the ground on the right */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, 0.06, 0]}>
      <planeGeometry args={[72, 80]} />
      <meshStandardMaterial color="#2f9be8" roughness={0.15} metalness={0.1} transparent opacity={0.96} />
    </mesh>
    {Array.from({ length: 14 }).map((_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[8 + ((i * 5.3 + t * 0.8) % 40), 0.08, -14 + (i % 7) * 4.5]}>
        <planeGeometry args={[2.2, 0.18]} />
        <meshBasicMaterial color="#bfe8ff" transparent opacity={0.6} />
      </mesh>
    ))}
    <mesh position={[3.9, 0.15, 0]} receiveShadow>
      <boxGeometry args={[0.8, 0.3, 80]} />
      <meshStandardMaterial color="#d9c48f" />
    </mesh>
    <mesh position={[6.5, 0.35, -0.5]} castShadow receiveShadow>
      <boxGeometry args={[5, 0.25, 3]} />
      <meshStandardMaterial color="#a8774a" />
    </mesh>
    <House x={-14} z={-18} wall="#f3e46c" roof="#6fcf65" />
    <House x={30} z={-34} wall="#2ec7ef" roof="#7fd36b" />
    <Tree x={-6} z={-10} />
    <Tree x={-18} z={-6} s={0.9} />
    <Tree x={20} z={-28} s={1.1} />
    <Tree x={42} z={-30} />
  </group>
);

export const Splash: React.FC<{ p: number; x: number; z: number }> = ({ p, x, z }) => {
  if (p <= 0 || p >= 1) return null;
  return (
    <group position={[x, 0.2, z]}>
      {Array.from({ length: 22 }).map((_, i) => {
        const a = rnd(i + 1) * Math.PI * 2;
        const v = 2 + rnd(i + 30) * 3;
        const up = 6 + rnd(i + 60) * 6;
        return (
          <mesh key={i} position={[Math.cos(a) * v * p, up * p - 9 * p * p, Math.sin(a) * v * p]} scale={0.35 * (1 - p * 0.6)}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#e8f7ff" transparent opacity={1 - p} />
          </mesh>
        );
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} scale={1 + p * 4}>
        <ringGeometry args={[0.8, 1, 32]} />
        <meshBasicMaterial color="white" transparent opacity={1 - p} />
      </mesh>
    </group>
  );
};

export const CameraRig: React.FC<{ pos: [number, number, number]; look: [number, number, number]; fov?: number }> = ({ pos, look, fov = 64 }) => {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...pos);
  cam.fov = fov;
  cam.near = 0.1;
  cam.far = 500;
  cam.lookAt(...look);
  cam.updateProjectionMatrix();
  return null;
};

export const Lights: React.FC<{ warm?: boolean; dim?: boolean }> = ({ warm, dim }) => (
  <>
    <hemisphereLight args={[warm ? "#ffe2c4" : "#d6ecff", "#4c8a3f", dim ? 0.9 : 1.5]} />
    <ambientLight intensity={0.35} />
    <directionalLight
      position={warm ? [-25, 14, 18] : [14, 26, 16]}
      intensity={dim ? 1.2 : warm ? 2.4 : 2.6}
      color={warm ? "#ffcf96" : "#ffffff"}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-30}
      shadow-camera-right={30}
      shadow-camera-top={30}
      shadow-camera-bottom={-30}
      shadow-bias={-0.0004}
    />
  </>
);

export const skyTex = (top: string, bottom: string) =>
  canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  });

export const Background: React.FC<{ top: string; bottom: string; fog: string }> = ({ top, bottom, fog }) => {
  const { scene } = useThree();
  const tex = useMemo(() => skyTex(top, bottom), [top, bottom]);
  scene.background = tex;
  scene.fog = new THREE.Fog(fog, 60, 180);
  return null;
};

/* ---------- extra set pieces for new stories ---------- */
const wood = (c = "#8b5a33") => <meshStandardMaterial color={c} roughness={0.7} />;

/** Simple box room (open towards +z so the camera can look in). floor at y=0. */
export const Room: React.FC<{ w?: number; d?: number; h?: number; wall?: string; floor?: string; windowLight?: boolean }> = ({ w = 24, d = 18, h = 9, wall = "#f1ede4", floor = "#b9b4ab", windowLight = true }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, d + 20]} />
      <meshStandardMaterial color={floor} roughness={0.8} />
    </mesh>
    <mesh position={[0, h / 2, -d / 2]} receiveShadow>
      <boxGeometry args={[w, h, 0.4]} />
      <meshStandardMaterial color={wall} roughness={0.9} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[(s * w) / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, h, d]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
    ))}
    {windowLight && (
      <mesh position={[w * 0.25, h * 0.55, -d / 2 + 0.25]}>
        <boxGeometry args={[5, 3, 0.1]} />
        <meshStandardMaterial color="#cfefff" emissive="#9fd8ff" emissiveIntensity={0.5} />
      </mesh>
    )}
    <mesh position={[-w * 0.2, h * 0.55, -d / 2 + 0.25]}>
      <boxGeometry args={[7, 3.5, 0.15]} />
      <meshStandardMaterial color="#24343a" roughness={0.9} />
    </mesh>
    <pointLight position={[0, h - 1, 0]} intensity={60} distance={40} color="#fff6e8" />
  </group>
);

export const Desk: React.FC<{ x: number; z: number; rotY?: number }> = ({ x, z, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
      <boxGeometry args={[4, 0.3, 2.4]} />
      {wood("#a0693c")}
    </mesh>
    {[[-1.8, -1], [1.8, -1], [-1.8, 1], [1.8, 1]].map(([dx, dz], i) => (
      <mesh key={i} position={[dx, 1.25, dz]} castShadow>
        <boxGeometry args={[0.25, 2.5, 0.25]} />
        <meshStandardMaterial color="#555" />
      </mesh>
    ))}
  </group>
);

export const Bed: React.FC<{ x: number; z: number; rotY?: number; blanket?: string }> = ({ x, z, rotY = 0, blanket = "#e9d9a6" }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
      <boxGeometry args={[4.5, 1.8, 8]} />
      {wood()}
    </mesh>
    <mesh position={[0, 2.0, 0.6]} castShadow>
      <boxGeometry args={[4.3, 0.6, 6.4]} />
      <meshStandardMaterial color={blanket} roughness={0.95} />
    </mesh>
    <mesh position={[0, 2.2, -3.1]} castShadow>
      <boxGeometry args={[3.2, 0.7, 1.4]} />
      <meshStandardMaterial color="#ffffff" roughness={0.95} />
    </mesh>
  </group>
);

export const Bench: React.FC<{ x: number; z: number; rotY?: number }> = ({ x, z, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
      <boxGeometry args={[6, 0.3, 1.8]} />
      {wood("#9a6234")}
    </mesh>
    <mesh position={[0, 3.0, -0.8]} castShadow>
      <boxGeometry args={[6, 1.4, 0.25]} />
      {wood("#9a6234")}
    </mesh>
    {[-2.6, 2.6].map((dx) => (
      <mesh key={dx} position={[dx, 0.8, 0]} castShadow>
        <boxGeometry args={[0.3, 1.6, 1.6]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    ))}
  </group>
);

export const StreetLamp: React.FC<{ x: number; z: number; on?: boolean | number }> = ({ x, z, on }) => {
  const k = typeof on === "number" ? Math.max(0, Math.min(1, on)) : on ? 1 : 0;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 4, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.2, 8, 8]} />
        <meshStandardMaterial color="#2f3136" />
      </mesh>
      <mesh position={[0, 8.2, 0]}>
        <boxGeometry args={[0.9, 0.6, 0.9]} />
        <meshStandardMaterial color="#fff3c4" emissive="#ffd27a" emissiveIntensity={k * 2.4} />
      </mesh>
      {k > 0.02 && <pointLight position={[0, 7.6, 0]} intensity={45 * k} distance={16} color="#ffd9a0" />}
    </group>
  );
};

/** Falling rain streaks; pass t (seconds). */
export const Rain: React.FC<{ t: number; center?: [number, number] }> = ({ t, center = [0, 5] }) => (
  <group>
    {Array.from({ length: 260 }).map((_, i) => {
      const x = center[0] + (rnd(i + 1) - 0.5) * 40;
      const z = center[1] + (rnd(i + 99) - 0.5) * 30;
      const y = 20 - ((rnd(i + 7) * 20 + t * 24) % 20);
      return (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[0.04, 0.9, 0.04]} />
          <meshBasicMaterial color="#cfe3ff" transparent opacity={0.55} />
        </mesh>
      );
    })}
  </group>
);

/** Night lighting: moonlight + soft fill. Use with <Background top="#0b1430" bottom="#2b3d6b" fog="#1a2547" />. */
export const NightLights: React.FC = () => (
  <>
    <hemisphereLight args={["#6f86c9", "#1d2b1c", 0.7]} />
    <ambientLight intensity={0.2} />
    <directionalLight position={[-12, 22, 10]} intensity={0.9} color="#b9c8ff" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-0.0004} />
  </>
);

/** A simple car (front faces +z). */
export const Car: React.FC<{ x: number; z: number; rotY?: number; color?: string }> = ({ x, z, rotY = 0, color = "#e53935" }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 1.4, 0]} castShadow>
      <boxGeometry args={[4.4, 1.6, 8.5]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
    </mesh>
    <mesh position={[0, 2.8, -0.6]} castShadow>
      <boxGeometry args={[4, 1.4, 4.4]} />
      <meshStandardMaterial color="#bfe4ff" roughness={0.1} />
    </mesh>
    {[[-2.1, 2.6], [2.1, 2.6], [-2.1, -2.6], [2.1, -2.6]].map(([dx, dz], i) => (
      <mesh key={i} position={[dx, 0.8, dz]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.8, 0.8, 0.6, 16]} />
        <meshStandardMaterial color="#1b1b1b" />
      </mesh>
    ))}
  </group>
);

/** A small personal rain cloud floating above a character; rain falls inside `radius`. scale 0..1 to grow it. */
export const RainCloud: React.FC<{ x: number; z: number; t: number; scale?: number; y?: number; radius?: number; raining?: boolean; dark?: boolean }> = ({ x, z, t, scale = 1, y = 8.3, radius = 1.6, raining = true, dark = true }) => {
  if (scale <= 0.01) return null;
  const col = dark ? "#8d96a3" : "#f4f6f8";
  const puffs: [number, number, number, number][] = [[0, 0, 0, 1.1], [-1.0, -0.15, 0.1, 0.85], [1.0, -0.1, -0.1, 0.9], [-0.45, 0.45, -0.2, 0.8], [0.5, 0.4, 0.2, 0.75], [0, -0.25, 0.6, 0.8]];
  return (
    <group position={[x, y, z]} scale={scale}>
      {puffs.map(([px, py, pz, r], i) => (
        <mesh key={i} position={[px, py + Math.sin(t * 1.5 + i) * 0.05, pz]} castShadow>
          <sphereGeometry args={[r, 20, 14]} />
          <meshStandardMaterial color={col} roughness={0.9} />
        </mesh>
      ))}
      {raining &&
        Array.from({ length: 40 }).map((_, i) => {
          const a = rnd(i + 3) * Math.PI * 2;
          const r = Math.sqrt(rnd(i + 50)) * radius;
          const fall = (rnd(i + 9) * 9 + t * 14) % 9;
          return (
            <mesh key={`d${i}`} position={[Math.cos(a) * r, -0.6 - fall, Math.sin(a) * r]}>
              <boxGeometry args={[0.05, 0.55, 0.05]} />
              <meshBasicMaterial color="#9fc6ff" transparent opacity={0.75} />
            </mesh>
          );
        })}
    </group>
  );
};

/** Rainbow arc (faces +z). p 0..1 grows it in. */
export const Rainbow: React.FC<{ x: number; y: number; z: number; size?: number; p?: number }> = ({ x, y, z, size = 2, p = 1 }) => {
  if (p <= 0.01) return null;
  const cols = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#0a84ff", "#5e5ce6"];
  return (
    <group position={[x, y, z]} scale={size}>
      {cols.map((c, i) => (
        <mesh key={c} rotation={[0, 0, 0]}>
          <torusGeometry args={[1.2 - i * 0.1, 0.05, 8, 48, Math.PI * p]} />
          <meshBasicMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
};
