import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bed, CameraRig, Car, Character, Desk, Look, Mood, Room } from "./lib/three-parts";
import { DuskLights, HQLights, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "drawings-alive" – in this town, whatever you draw comes to life. My stick figure dog runs away. ~100 s, comedy. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];
const lin = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], clamp);
const pop = (t: number, a: number, d = 0.35) => interpolate(t, [a, a + d * 0.6, a + d], [0, 1.15, 1], clamp);
/** head centre of a full-size Character standing at p */
const headOf = (p: V3): V3 => [p[0], p[1] + 4.62, p[2]];

const ME: Look = { skin: "#f1c27d", shirt: "#7c3aed", shirtStyle: "hoodie", accent: "#fde68a", jeans: ["#1f2937", "#4b5563"], hair: "#111111", hairStyle: "messy", seed: 81, face: "chill" };
const ZARA: Look = { skin: "#8d5524", shirt: "#fb7185", shirtStyle: "stripe", accent: "#ffffff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#1a1a1a", hairStyle: "long", seed: 82, face: "cute", acc: ["headphones"], accColor: "#22d3ee" };
const MAYOR: Look = { skin: "#f1c27d", shirt: "#1e293b", shirtStyle: "plain", accent: "#dc2626", jeans: ["#1e293b", "#334155"], hair: "#9ca3af", hairStyle: "bald", seed: 83, face: "classic" };
const MOM: Look = { skin: "#f1c27d", shirt: "#14b8a6", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#111111", hairStyle: "long", seed: 84, face: "smirk" };
const KIDS: Look[] = [
  { skin: "#c68642", shirt: "#f97316", shirtStyle: "plaid", accent: "#7c2d12", jeans: ["#22314f", "#58709c"], hair: "#3b2a1a", hairStyle: "short", seed: 91, face: "dot", acc: ["cap"], accColor: "#2563eb" },
  { skin: "#f1c27d", shirt: "#22c55e", shirtStyle: "star", accent: "#fef08a", jeans: ["#2b2b30", "#55555c"], hair: "#e0a040", hairStyle: "long", seed: 92, face: "freckles" },
  { skin: "#5a3825", shirt: "#3b82f6", shirtStyle: "hoodie", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "messy", seed: 93, face: "smirk", acc: ["glasses"] },
  { skin: "#e0ac69", shirt: "#eab308", shirtStyle: "stripe", accent: "#1e3a8a", jeans: ["#3a3a40", "#6a6a72"], hair: "#8a3b12", hairStyle: "short", seed: 94, face: "cute", acc: ["backpack"], accColor: "#db2777" },
];
const INK = "#141414";

/* ---------- canvas textures ---------- */
const texCache = new Map<string, THREE.Texture>();
const textTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  if (texCache.has(key)) return texCache.get(key)!;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
};
const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

/** a flat sign with text, facing +z */
const Sign: React.FC<{ text: string; pos: V3; h?: number; bg?: string; fg?: string; rotY?: number; tail?: boolean; scale?: number }> = ({ text, pos, h = 0.9, bg = "#ffffff", fg = "#111111", rotY = 0, tail, scale = 1 }) => {
  const W = 128 + text.length * 70;
  const tex = useMemo(
    () =>
      textTex(`sign|${text}|${bg}|${fg}|${tail}`, W, 200, (g) => {
        g.fillStyle = "#111";
        roundRect(g, 4, 4, W - 8, tail ? 150 : 192, 60);
        g.fill();
        g.fillStyle = bg;
        roundRect(g, 14, 14, W - 28, tail ? 130 : 172, 50);
        g.fill();
        if (tail) {
          g.fillStyle = "#111";
          g.beginPath();
          g.moveTo(W / 2 - 30, 150);
          g.lineTo(W / 2, 198);
          g.lineTo(W / 2 + 30, 150);
          g.fill();
        }
        g.fillStyle = fg;
        g.font = "900 110px 'DM Sans', sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, W / 2, tail ? 82 : 104);
      }),
    [text, bg, fg, tail, W],
  );
  if (scale <= 0.01) return null;
  return (
    <mesh position={pos} rotation={[0, rotY, 0]} renderOrder={5} scale={scale}>
      <planeGeometry args={[(h * W) / 200, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
};

type Drawing = "dog" | "me" | "cake" | "puppy" | "bird" | "prettybird" | "butterfly" | "bone" | "blank" | "potato" | "cage";
/** kid-style drawings on a sheet of paper */
const paperTex = (kind: Drawing) =>
  textTex(`paper|${kind}`, 512, 640, (g) => {
    g.fillStyle = "#fffdf5";
    g.fillRect(0, 0, 512, 640);
    g.strokeStyle = "#e7e2d2";
    g.lineWidth = 3;
    for (let y = 60; y < 640; y += 44) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    g.lineCap = "round";
    g.lineJoin = "round";
    const line = (pts: number[][], w = 12, col = INK) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const circ = (x: number, y: number, r: number, w = 12, fill?: string) => {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      g.strokeStyle = INK;
      g.lineWidth = w;
      g.stroke();
    };
    const dot = (x: number, y: number, r = 9) => {
      g.fillStyle = INK;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    if (kind === "dog") {
      line([[150, 380], [350, 370]]);
      [[160, 380, 140, 500], [190, 378, 200, 500], [320, 372, 300, 500], [350, 370, 370, 500]].forEach(([a, b, c, d]) => line([[a, b], [c, d]]));
      line([[350, 370], [380, 300]]);
      circ(400, 250, 60);
      dot(420, 240);
      line([[385, 275], [410, 285], [435, 272]], 8);
      line([[150, 380], [100, 290]]);
      line([[365, 200], [372, 160], [395, 195]], 10);
      g.fillStyle = "#555";
      g.font = "700 46px 'DM Sans', sans-serif";
      g.fillText("SCRIBBLES", 120, 600);
    }
    if (kind === "me") {
      circ(256, 190, 80);
      dot(228, 180);
      dot(286, 180);
      line([[220, 222], [256, 240], [292, 222]], 8);
      [[200, 110, 190, 70], [240, 104, 236, 60], [280, 106, 296, 64], [312, 120, 336, 86]].forEach(([a, b, c, d]) => line([[a, b], [c, d]], 10));
      line([[256, 270], [256, 440]]);
      line([[256, 320], [160, 400]]);
      line([[256, 320], [352, 260]]);
      line([[256, 440], [190, 580]]);
      line([[256, 440], [330, 580]]);
    }
    if (kind === "cake") {
      g.fillStyle = "#f9a8d4";
      g.fillRect(130, 330, 260, 170);
      g.fillStyle = "#fff7ed";
      g.fillRect(170, 240, 180, 95);
      line([[130, 330], [390, 330], [390, 500], [130, 500], [130, 330]], 9);
      line([[170, 335], [170, 240], [350, 240], [350, 335]], 9);
      [200, 260, 320].forEach((x) => {
        line([[x, 240], [x, 185]], 9, "#3b82f6");
        g.fillStyle = "#f59e0b";
        g.beginPath();
        g.ellipse(x, 170, 12, 20, 0, 0, Math.PI * 2);
        g.fill();
      });
    }
    if (kind === "puppy") {
      g.fillStyle = "#d9a066";
      g.beginPath();
      g.ellipse(250, 400, 120, 70, 0, 0, Math.PI * 2);
      g.fill();
      circ(360, 300, 70, 9, "#d9a066");
      dot(385, 290, 11);
      dot(425, 315, 13);
      line([[150, 440], [150, 520]], 14, "#a5703f");
      line([[330, 440], [330, 520]], 14, "#a5703f");
      line([[130, 380], [80, 320]], 14, "#a5703f");
    }
    if (kind === "prettybird") {
      g.fillStyle = "#60a5fa";
      g.beginPath();
      g.ellipse(256, 330, 120, 80, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#93c5fd";
      g.beginPath();
      g.ellipse(230, 300, 90, 40, -0.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#3b82f6";
      g.beginPath();
      g.arc(360, 260, 55, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#f59e0b";
      g.beginPath();
      g.moveTo(405, 255);
      g.lineTo(460, 270);
      g.lineTo(405, 285);
      g.fill();
      dot(370, 250, 8);
      ["#f472b6", "#a78bfa", "#34d399"].forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(120 + i * 140, 540, 30, 0, Math.PI * 2);
        g.fill();
      });
    }
    if (kind === "bird") {
      circ(250, 340, 110, 12, "#fde047");
      circ(330, 240, 40, 10, "#fde047");
      dot(340, 232);
      line([[365, 245], [420, 260], [365, 268]], 9, "#ea580c");
      line([[220, 450], [200, 540]], 10);
      line([[280, 450], [300, 540]], 10);
      line([[180, 300], [90, 220], [160, 360]], 10);
    }
    if (kind === "potato") {
      g.fillStyle = "#b08250";
      g.beginPath();
      g.ellipse(256, 340, 150, 100, 0.1, 0, Math.PI * 2);
      g.fill();
      dot(220, 310, 10);
      dot(290, 316, 10);
      [[160, 420, 140, 530], [220, 435, 215, 540], [300, 435, 310, 540], [360, 410, 380, 520]].forEach(([a, b, c, d]) => line([[a, b], [c, d]]));
      line([[160, 260], [170, 210], [200, 250]], 10);
      line([[330, 250], [350, 205], [370, 255]], 10);
    }
    if (kind === "butterfly") {
      ["#f472b6", "#a855f7", "#38bdf8", "#facc15"].forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(i % 2 ? 340 : 172, i < 2 ? 260 : 400, 100, i < 2 ? 110 : 80, 0, 0, Math.PI * 2);
        g.fill();
      });
      line([[256, 200], [256, 470]], 22);
    }
    if (kind === "bone") {
      line([[150, 320], [370, 320]], 46, "#d6d3d1");
      [[140, 295], [140, 345], [380, 295], [380, 345]].forEach(([x, y]) => circ(x, y, 34, 8, "#e7e5e4"));
      line([[150, 320], [370, 320]], 38, "#f5f5f4");
    }
    if (kind === "cage") {
      g.strokeStyle = "#ca8a04";
      for (let x = 120; x <= 400; x += 56) line([[x, 180], [x, 520]], 16, "#eab308");
      line([[100, 180], [420, 180]], 20, "#ca8a04");
      line([[100, 520], [420, 520]], 20, "#ca8a04");
    }
  });

/** wooden easel with a sheet of paper; draw 0..1 wipes the drawing in from the left (being drawn) */
const Easel: React.FC<{ pos: V3; rotY?: number; kind: Drawing; scale?: number }> = ({ pos, rotY = 0, kind, scale = 1 }) => {
  const tex = useMemo(() => paperTex(kind), [kind]);
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.15, 2.0, 0.05]} rotation={[0.12, 0, s * 0.08]} castShadow>
          <boxGeometry args={[0.18, 4.0, 0.18]} />
          <meshStandardMaterial color="#a0693c" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 2.4, -0.7]} rotation={[-0.32, 0, 0]} castShadow>
        <boxGeometry args={[0.16, 5, 0.16]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.1, 0.35]} castShadow>
        <boxGeometry args={[2.7, 0.16, 0.4]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.9, 0.2]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[2.7, 3.3, 0.12]} />
        <meshStandardMaterial color="#c9a27a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.9, 0.28]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[2.4, 3.0]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  );
};

/* ---------- stick figures (flat, made of ink lines) ---------- */
const lineMat = new THREE.MeshBasicMaterial({ color: INK });
const whiteMat = new THREE.MeshStandardMaterial({ color: "#fffdf5", roughness: 0.9, side: THREE.DoubleSide });
/** an ink line from a to b in the local xy plane */
const Seg: React.FC<{ a: [number, number]; b: [number, number]; w?: number; z?: number }> = ({ a, b, w = 0.09, z = 0 }) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  return (
    <group position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]} rotation={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]}>
      <mesh material={lineMat} castShadow>
        <cylinderGeometry args={[w, w, len + w, 8]} />
      </mesh>
    </group>
  );
};
/** leg/arm that swings around its top point */
const Limb: React.FC<{ at: [number, number]; len: number; ang: number; w?: number }> = ({ at: p, len, ang, w = 0.09 }) => (
  <group position={[p[0], p[1], 0]} rotation={[0, 0, ang]}>
    <mesh material={lineMat} position={[0, -len / 2, 0]} castShadow>
      <cylinderGeometry args={[w, w, len + w, 8]} />
    </mesh>
  </group>
);
const Ring: React.FC<{ c: [number, number]; r: number; w?: number }> = ({ c, r, w = 0.08 }) => (
  <group position={[c[0], c[1], 0]}>
    <mesh material={lineMat} castShadow>
      <torusGeometry args={[r, w, 8, 40]} />
    </mesh>
    <mesh material={whiteMat}>
      <circleGeometry args={[r, 32]} />
    </mesh>
  </group>
);
const Dot: React.FC<{ p: V3; r?: number }> = ({ p, r = 0.08 }) => (
  <mesh material={lineMat} position={p}>
    <sphereGeometry args={[r, 10, 8]} />
  </mesh>
);

/** Scribbles, the stick figure dog. Faces +x (flat in the xy plane). run = legs spin, hop bounces, lick shows the tongue */
const StickDog: React.FC<{ pos: V3; rotY?: number; t: number; run?: boolean; walk?: boolean; wag?: number; hop?: boolean; lick?: boolean; hat?: boolean; hotdog?: boolean; scale?: number; speed?: number; spin?: number }> = ({
  pos, rotY = 0, t, run, walk, wag = 0.5, hop, lick, hat, hotdog, scale = 1, speed = 0, spin = 0,
}) => {
  if (scale <= 0.01) return null;
  const f = run ? 24 : walk ? 10 : 0;
  const sw = run ? 0.8 : 0.35;
  const leg = (ph: number) => Math.sin(t * f + ph) * sw;
  const by = (hop ? Math.abs(Math.sin(t * 8)) * 0.5 : 0) + (run ? Math.abs(Math.sin(t * f)) * 0.18 : 0);
  const tail = Math.sin(t * 22) * 0.6 * wag;
  return (
    <group position={[pos[0], pos[1] + by * scale, pos[2]]} rotation={[0, rotY, spin]} scale={scale}>
      <Seg a={[-0.75, 1.05]} b={[0.75, 1.05]} />
      <Limb at={[-0.65, 1.05]} len={1.05} ang={leg(0)} />
      <Limb at={[-0.45, 1.05]} len={1.05} ang={leg(Math.PI)} />
      <Limb at={[0.5, 1.05]} len={1.05} ang={leg(Math.PI)} />
      <Limb at={[0.7, 1.05]} len={1.05} ang={leg(0)} />
      <Seg a={[0.75, 1.05]} b={[0.95, 1.5]} />
      <Ring c={[1.08, 1.9]} r={0.45} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Dot p={[1.22, 2.0, s * 0.05]} r={0.075} />
          <Seg a={[1.0, 1.72]} b={[1.2, 1.66]} w={0.04} z={s * 0.04} />
          <Seg a={[1.2, 1.66]} b={[1.38, 1.76]} w={0.04} z={s * 0.04} />
        </group>
      ))}
      <Seg a={[0.82, 2.25]} b={[0.86, 2.62]} w={0.07} />
      <Seg a={[0.86, 2.62]} b={[1.04, 2.3]} w={0.07} />
      {lick && (
        <mesh position={[1.5, 1.62, 0]} rotation={[0, 0, -0.4]}>
          <boxGeometry args={[0.35, 0.16, 0.06]} />
          <meshBasicMaterial color="#f472b6" />
        </mesh>
      )}
      <group position={[-0.75, 1.05, 0]} rotation={[0, 0, 0.55 + tail]}>
        <mesh material={lineMat} position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.85, 8]} />
        </mesh>
      </group>
      {speed > 0 &&
        [0.6, 1.05, 1.5, 1.95].map((y, i) => (
          <mesh key={i} material={lineMat} position={[-1.6 - (i % 2) * 0.4 - Math.sin(t * 30 + i) * 0.15, y, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, speed, 1]}>
            <cylinderGeometry args={[0.04, 0.04, 1.1, 6]} />
          </mesh>
        ))}
      {hat && (
        <group position={[1.08, 2.42, 0]} rotation={[0, 0, -0.25]}>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 0.08, 24]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.4, 0.9, 24]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.41, 0.41, 0.16, 24]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
        </group>
      )}
      {hotdog && (
        <group position={[1.55, 1.62, 0]} rotation={[0, 0, 0.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.8]}>
            <capsuleGeometry args={[0.16, 0.7, 6, 12]} />
            <meshStandardMaterial color="#f5c27a" roughness={0.8} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.1, 0]}>
            <capsuleGeometry args={[0.1, 0.8, 6, 12]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.5} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** stick-figure me: faces +z, flat in the xy plane, ~5 units tall. arms: 0 down, 1 up, 0.5 open (hug) */
const StickMe: React.FC<{ pos: V3; rotY?: number; t: number; walk?: boolean; arms?: number; whistle?: boolean; scale?: number; write?: boolean; wave?: boolean }> = ({
  pos, rotY = 0, t, walk, arms = 0, whistle, scale = 1, write, wave,
}) => {
  if (scale <= 0.01) return null;
  const sw = walk ? Math.sin(t * 9) * 0.45 : 0;
  const a = 0.45 + arms * 2.3;
  const wr = write ? Math.sin(t * 18) * 0.25 : 0;
  const wv = wave ? Math.sin(t * 10) * 0.4 : 0;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <Limb at={[0, 2.2]} len={2.3} ang={-0.28 + sw} />
      <Limb at={[0, 2.2]} len={2.3} ang={0.28 - sw} />
      <Seg a={[0, 2.2]} b={[0, 3.75]} />
      <Limb at={[0, 3.45]} len={1.55} ang={-a - wr} />
      <Limb at={[0, 3.45]} len={1.55} ang={write ? 0.9 + wr : a + wv} />
      <Ring c={[0, 4.45]} r={0.72} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Dot p={[-0.25, 4.58, s * 0.05]} r={0.08} />
          <Dot p={[0.25, 4.58, s * 0.05]} r={0.08} />
          {whistle ? (
            <mesh material={lineMat} position={[0, 4.15, s * 0.04]}>
              <torusGeometry args={[0.1, 0.035, 6, 16]} />
            </mesh>
          ) : (
            <>
              <Seg a={[-0.3, 4.25]} b={[0, 4.12]} w={0.04} z={s * 0.04} />
              <Seg a={[0, 4.12]} b={[0.3, 4.25]} w={0.04} z={s * 0.04} />
            </>
          )}
        </group>
      ))}
      {[[-0.5, 4.98, -0.75, 5.5], [-0.15, 5.15, -0.2, 5.7], [0.2, 5.15, 0.3, 5.68], [0.5, 4.98, 0.8, 5.45]].map(([x1, y1, x2, y2], i) => (
        <Seg key={i} a={[x1, y1]} b={[x2, y2]} w={0.07} />
      ))}
    </group>
  );
};

/** my drawn cat: a potato with legs */
const PotatoCat: React.FC<{ pos: V3; rotY?: number; t: number; walk?: boolean; hop?: number }> = ({ pos, rotY = 0, t, walk, hop = 0 }) => {
  const leg = (ph: number) => (walk ? Math.sin(t * 12 + ph) * 0.4 : 0);
  const hy = Math.sin(Math.min(1, hop) * Math.PI) * 1.2;
  return (
    <group position={[pos[0], pos[1] + hy, pos[2]]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 1.35, 0]} scale={[1.25, 0.82, 0.85]} castShadow>
        <sphereGeometry args={[0.85, 20, 14]} />
        <meshStandardMaterial color="#b08250" roughness={0.95} />
      </mesh>
      {[[-0.5, 0.3], [-0.5, -0.3], [0.5, 0.3], [0.5, -0.3]].map(([x, z], i) => (
        <group key={i} position={[x, 0.85, z]} rotation={[0, 0, leg(i % 2 ? Math.PI : 0)]}>
          <mesh material={lineMat} position={[0, -0.42, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.9, 6]} />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0.75, 1.75, s * 0.32]} rotation={[s * 0.3, 0, -0.3]}>
            <coneGeometry args={[0.16, 0.42, 4]} />
            <meshStandardMaterial color="#8b6239" roughness={0.9} />
          </mesh>
          <Dot p={[0.98, 1.5, s * 0.25]} r={0.09} />
        </group>
      ))}
    </group>
  );
};

/** my drawn bird: a lumpy yellow ball on stick legs. fall 0..1 tips it over */
const BadBird: React.FC<{ pos: V3; rotY?: number; t: number; walk?: boolean; fall?: number }> = ({ pos, rotY = 0, t, walk, fall = 0 }) => {
  const leg = (ph: number) => (walk ? Math.sin(t * 12 + ph) * 0.4 : 0);
  return (
    <group position={pos} rotation={[0, rotY, fall * 1.5]}>
      <mesh position={[0, 1.8, 0]} scale={[1.1, 0.95, 0.9]} castShadow>
        <sphereGeometry args={[0.8, 18, 12]} />
        <meshStandardMaterial color="#fde047" roughness={0.8} />
      </mesh>
      <mesh position={[0.6, 2.6, 0]} castShadow>
        <sphereGeometry args={[0.42, 16, 12]} />
        <meshStandardMaterial color="#fde047" roughness={0.8} />
      </mesh>
      <mesh position={[1.08, 2.55, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.14, 0.45, 6]} />
        <meshStandardMaterial color="#ea580c" />
      </mesh>
      {[-1, 1].map((s) => (
        <Dot key={s} p={[0.82, 2.7, s * 0.3]} r={0.07} />
      ))}
      {[-0.2, 0.25].map((x, i) => (
        <group key={i} position={[x, 1.1, 0]} rotation={[0, 0, leg(i * Math.PI)]}>
          <mesh material={lineMat} position={[0, -0.55, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.1, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Zara's bird: blue, flapping, flies */
const PrettyBird: React.FC<{ pos: V3; rotY?: number; t: number; scale?: number }> = ({ pos, rotY = 0, t, scale = 1 }) => {
  const flap = Math.sin(t * 18) * 0.8;
  if (scale <= 0.01) return null;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <mesh scale={[1.3, 0.8, 0.8]} castShadow>
        <sphereGeometry args={[0.45, 18, 12]} />
        <meshStandardMaterial color="#3b82f6" roughness={0.4} />
      </mesh>
      <mesh position={[0.5, 0.25, 0]}>
        <sphereGeometry args={[0.28, 14, 10]} />
        <meshStandardMaterial color="#60a5fa" roughness={0.4} />
      </mesh>
      <mesh position={[0.82, 0.22, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.08, 0.24, 6]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0.15, s * 0.25]} rotation={[s * flap, 0, 0]}>
          <mesh position={[0, 0, s * 0.45]} scale={[1, 0.15, 1]}>
            <sphereGeometry args={[0.45, 12, 8]} />
            <meshStandardMaterial color="#93c5fd" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const Butterfly: React.FC<{ pos: V3; t: number; scale?: number; rotY?: number }> = ({ pos, t, scale = 1, rotY = 0 }) => {
  const flap = 0.25 + Math.abs(Math.sin(t * 9)) * 1.1;
  if (scale <= 0.01) return null;
  const cols = ["#f472b6", "#a855f7", "#38bdf8", "#facc15"];
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <mesh rotation={[0, 0, 0]}>
        <capsuleGeometry args={[0.08, 0.8, 4, 8]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} rotation={[0, s * flap, 0]}>
          <mesh position={[s * 0.6, 0.25, 0]}>
            <circleGeometry args={[0.6, 20]} />
            <meshStandardMaterial color={cols[s > 0 ? 0 : 1]} side={THREE.DoubleSide} emissive={cols[s > 0 ? 0 : 1]} emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[s * 0.45, -0.4, 0.01]}>
            <circleGeometry args={[0.42, 20]} />
            <meshStandardMaterial color={cols[s > 0 ? 2 : 3]} side={THREE.DoubleSide} emissive={cols[s > 0 ? 2 : 3]} emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** a bone with stick legs */
const Bone: React.FC<{ pos: V3; rotY?: number; t: number; run?: boolean; scale?: number }> = ({ pos, rotY = 0, t, run, scale = 1 }) => {
  if (scale <= 0.01) return null;
  const leg = (ph: number) => (run ? Math.sin(t * 22 + ph) * 0.7 : 0);
  return (
    <group position={[pos[0], pos[1] + (run ? Math.abs(Math.sin(t * 22)) * 0.15 : 0), pos[2]]} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 1.1, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 1.8, 12]} />
        <meshStandardMaterial color="#f5f5f4" roughness={0.6} />
      </mesh>
      {[[-0.95, 0.22], [-0.95, -0.22], [0.95, 0.22], [0.95, -0.22]].map(([x, dy], i) => (
        <mesh key={i} position={[x, 1.1 + dy, 0]} castShadow>
          <sphereGeometry args={[0.3, 14, 10]} />
          <meshStandardMaterial color="#f5f5f4" roughness={0.6} />
        </mesh>
      ))}
      {[-0.5, 0.5].map((x, i) => (
        <group key={i} position={[x, 0.95, 0]} rotation={[0, 0, leg(i * Math.PI)]}>
          <mesh material={lineMat} position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.95, 6]} />
          </mesh>
        </group>
      ))}
      <Dot p={[0.95, 1.25, 0.32]} r={0.07} />
    </group>
  );
};

/** Zara's golden cage */
const Cage: React.FC<{ pos: V3; scale?: number }> = ({ pos, scale = 1 }) => {
  if (scale <= 0.01) return null;
  const bars: [number, number][] = [];
  for (let i = 0; i < 9; i++) {
    bars.push([-2.4 + i * 0.6, 1.6]);
    bars.push([-2.4 + i * 0.6, -1.6]);
  }
  for (let i = 1; i < 5; i++) {
    bars.push([-2.4, -1.6 + i * 0.64]);
    bars.push([2.4, -1.6 + i * 0.64]);
  }
  const gold = <meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} />;
  return (
    <group position={pos} scale={scale}>
      {bars.map(([x, z], i) => (
        <mesh key={i} position={[x, 1.9, z]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 3.8, 8]} />
          {gold}
        </mesh>
      ))}
      <mesh position={[0, 3.85, 0]} castShadow>
        <boxGeometry args={[5.1, 0.2, 3.5]} />
        {gold}
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[5.1, 0.12, 3.5]} />
        {gold}
      </mesh>
      <mesh position={[0, 4.4, 0]}>
        <torusGeometry args={[0.5, 0.08, 8, 24]} />
        {gold}
      </mesh>
    </group>
  );
};

/** the mayor: a Character plus mustache and top hat (props follow the body; keep him mostly still) */
const Mayor: React.FC<{ pos: V3; rotY?: number; t: number; mood?: Mood; talk?: boolean; stache?: number; hat?: boolean; armsUp?: number; armsForward?: number; startle?: number; red?: number; gaze?: number; flail?: number }> = ({
  pos, rotY = 0, t, mood = "happy", talk, stache = 1, hat = true, armsUp, armsForward, startle, red = 0, gaze, flail,
}) => {
  const hop = startle ? Math.sin(Math.min(1, startle) * Math.PI) * 0.5 : 0;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Character look={MAYOR} t={t} pos={[0, 0, 0]} mood={mood} talk={talk} armsUp={armsUp} armsForward={armsForward} startle={startle} gaze={gaze} flail={flail} />
      <group position={[0, hop, 0]}>
        {stache > 0.01 && (
          <group position={[0, 4.36, 0.66]} scale={stache}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.2, 0, 0]} rotation={[0, 0, s * 0.35]} scale={[1, 0.45, 0.5]}>
                <sphereGeometry args={[0.24, 14, 10]} />
                <meshStandardMaterial color="#3b2a1a" roughness={0.7} />
              </mesh>
            ))}
          </group>
        )}
        {hat && (
          <group position={[0, 5.2, -0.02]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.95, 0.95, 0.1, 28]} />
              <meshStandardMaterial color="#111827" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.6, 0]} castShadow>
              <cylinderGeometry args={[0.6, 0.62, 1.2, 28]} />
              <meshStandardMaterial color="#111827" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.63, 0.63, 0.22, 28]} />
              <meshStandardMaterial color="#dc2626" roughness={0.5} />
            </mesh>
          </group>
        )}
        {red > 0 && (
          <mesh position={[0, 4.62, 0]}>
            <sphereGeometry args={[0.8, 20, 14]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.35 * red} depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );
};

/** the mayor's campaign poster; stache 0..1 draws a mustache on it */
const Poster: React.FC<{ pos: V3; stache: number }> = ({ pos, stache }) => {
  const tex = useMemo(
    () =>
      textTex("poster", 400, 560, (g) => {
        g.fillStyle = "#1d4ed8";
        g.fillRect(0, 0, 400, 560);
        g.fillStyle = "#f1c27d";
        roundRect(g, 110, 90, 180, 190, 60);
        g.fill();
        g.fillStyle = "#111";
        g.fillRect(140, 30, 120, 70);
        g.fillRect(105, 95, 190, 14);
        g.beginPath();
        g.arc(160, 170, 10, 0, Math.PI * 2);
        g.arc(240, 170, 10, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#1e293b";
        g.fillRect(90, 290, 220, 120);
        g.fillStyle = "#fff";
        g.font = "900 64px 'DM Sans', sans-serif";
        g.textAlign = "center";
        g.fillText("MAYOR", 200, 480);
        g.font = "900 40px 'DM Sans', sans-serif";
        g.fillText("VOTE BOB", 200, 535);
      }),
    [],
  );
  return (
    <group position={pos}>
      <mesh position={[0, 0, -0.05]} castShadow>
        <boxGeometry args={[3.3, 4.5, 0.1]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <mesh>
        <planeGeometry args={[3, 4.2]} />
        <meshStandardMaterial map={tex} roughness={0.8} />
      </mesh>
      <mesh position={[0, -3.3, -0.1]}>
        <boxGeometry args={[0.2, 3, 0.2]} />
        <meshStandardMaterial color="#6b7280" />
      </mesh>
      {stache > 0 && (
        <group position={[0, 0.9, 0.03]} scale={[stache, 1, 1]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.28, 0, 0]} rotation={[0, 0, s * 0.3]} scale={[1, 0.4, 0.2]}>
              <sphereGeometry args={[0.32, 14, 10]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

const Cake: React.FC<{ pos: V3; t: number; scale?: number }> = ({ pos, t, scale = 1 }) => {
  if (scale <= 0.01) return null;
  return (
    <group position={pos} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[1.4, 1.4, 0.9, 32]} />
        <meshStandardMaterial color="#f9a8d4" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[1.0, 1.0, 0.55, 32]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.6} />
      </mesh>
      {[-0.5, 0, 0.5].map((x, i) => (
        <group key={i} position={[x, 1.42, 0.3]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.45, 6]} />
            <meshStandardMaterial color="#3b82f6" />
          </mesh>
          <mesh position={[0, 0.54, 0]} scale={[1, 1 + Math.sin(t * 20 + i) * 0.15, 1]}>
            <coneGeometry args={[0.07, 0.2, 8]} />
            <meshBasicMaterial color="#ffcc33" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** real puppy (blocky) */
const Puppy: React.FC<{ pos: V3; rotY?: number; t: number; scale?: number; hop?: boolean }> = ({ pos, rotY = 0, t, scale = 1, hop }) => {
  if (scale <= 0.01) return null;
  const fur = "#d9a066";
  const by = hop ? Math.abs(Math.sin(t * 7)) * 0.35 : 0;
  const tailA = Math.sin(t * 26) * 0.7;
  return (
    <group position={[pos[0], pos[1] + by, pos[2]]} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[0.55, 0.45, 0.95]} />
        <meshStandardMaterial color={fur} roughness={0.8} />
      </mesh>
      {[[-0.18, 0.3], [0.18, 0.3], [-0.18, -0.3], [0.18, -0.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.3, z]} castShadow>
          <boxGeometry args={[0.14, 0.55, 0.14]} />
          <meshStandardMaterial color={fur} roughness={0.8} />
        </mesh>
      ))}
      <group position={[0, 1.15, 0.5]}>
        <mesh castShadow>
          <sphereGeometry args={[0.38, 20, 16]} />
          <meshStandardMaterial color={fur} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.02, 0.45]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.3} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.15, 0.08, 0.3]}>
              <sphereGeometry args={[0.095, 14, 10]} />
              <meshStandardMaterial color="#111" roughness={0.15} />
            </mesh>
            <mesh position={[s * 0.3, 0.05, -0.02]} rotation={[0, 0, s * 0.3]} scale={[0.5, 1, 0.8]} castShadow>
              <sphereGeometry args={[0.25, 10, 8]} />
              <meshStandardMaterial color="#a5703f" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[0, 0.88, -0.46]} rotation={[-0.9, 0, tailA]}>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.45, 6]} />
          <meshStandardMaterial color={fur} roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

const Trophy: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh position={[0, 0.5, 0]} castShadow>
      <cylinderGeometry args={[0.55, 0.25, 0.9, 20]} />
      <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh position={[0, -0.05, 0]}>
      <cylinderGeometry args={[0.08, 0.08, 0.4, 8]} />
      <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh position={[0, -0.3, 0]}>
      <boxGeometry args={[0.6, 0.18, 0.6]} />
      <meshStandardMaterial color="#78350f" />
    </mesh>
  </group>
);

/* ---------- worlds ---------- */
const Classroom: React.FC = () => (
  <group>
    <Room w={26} d={20} h={10} wall="#fde7c8" floor="#c8b89a" />
    {[-7, 7].map((x) => [1, 7].map((z) => <Desk key={`${x},${z}`} x={x} z={z} />))}
  </group>
);

const ArtShow: React.FC = () => (
  <group>
    <Sign text="TOWN ART SHOW" pos={[0, 12.8, -4]} h={1.6} bg="#f472b6" fg="#ffffff" />
    {[-7.4, 7.4].map((x) => (
      <mesh key={x} position={[x, 6.4, -4.1]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 12.8, 8]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
    ))}
    <Easel pos={[-10, 0, 2]} rotY={0.3} kind="cake" />
    <Easel pos={[10, 0, 2]} rotY={-0.3} kind="potato" />
    <mesh position={[0, 0.3, 1]} receiveShadow castShadow>
      <boxGeometry args={[14, 0.6, 5]} />
      <meshStandardMaterial color="#b91c1c" roughness={0.9} />
    </mesh>
  </group>
);

const HomeRoom: React.FC = () => (
  <group>
    <Room w={24} d={18} h={9} wall="#cde7d8" floor="#a7835c" />
    <Bed x={-7} z={-3} rotY={Math.PI / 2} blanket="#a78bfa" />
    <Desk x={5} z={-2} />
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const DUSK = { top: "#3b2a6b", bottom: "#ff9a5a", fog: "#e8956a" };
const ROOM = { top: "#fde7c8", bottom: "#fde7c8", fog: "#fde7c8" };

/** cars driving along the road (z≈0) */
const Traffic: React.FC<{ t: number }> = ({ t }) => (
  <>
    {[0, 27, 52].map((o, i) => {
      const x = (((t * 14 + o) % 90) + 90) % 90 - 45;
      return <Car key={i} x={i % 2 ? -x : x} z={-2.2} rotY={i % 2 ? -Math.PI / 2 : Math.PI / 2} color={["#2563eb", "#f59e0b", "#e11d48"][i]} />;
    })}
  </>
);

/* ---------- scenes ---------- */
const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let world: "town" | "class" | "show" | "home" = "town";
  let dusk = false;
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0: {
      // hook: Scribbles jumps out of the paper
      const out = lin(t, ev(0) - 0.25, ev(0) + 0.35);
      const arc = Math.sin(out * Math.PI) * 1.4;
      cam = { pos: mix3(p, [1.2, 4.6, 12.5], [1.6, 4.2, 10.5]), look: [0.4, 3.4, 4], fov: 56 };
      actors = (
        <>
          <Easel pos={[-0.6, 0, 2]} kind={out > 0.05 ? "blank" : "dog"} />
          <StickDog pos={[-1.6 + out * 3, 3.3 * (1 - out) + arc, 2.4 + out * 2.6]} t={t} scale={0.4 + out * 0.6} rotY={0} hop={out >= 1} wag={1} />
        </>
      );
      break;
    }
    case 1: {
      const c = pop(t, ev(1));
      cam = { pos: mix3(p, [0.6, 5.2, 15], [0.3, 5.2, 13.5]), look: [0, 3.9, 4], fov: 58 };
      actors = (
        <>
          <Easel pos={[-2.6, 0, 3]} rotY={0.35} kind="cake" />
          <Character look={KIDS[0]} t={t} pos={[2.6, 0, 4.4]} rotY={-0.45} mood={c > 0.5 ? "laugh" : "happy"} armsUp={lin(t, ev(1), ev(1) + 0.3)} gaze={-1} />
          <Cake pos={[0, 0, 6]} t={t} scale={c * 1.3} />
        </>
      );
      break;
    }
    case 2: {
      const c = pop(t, ev(2));
      cam = { pos: mix3(p, [-0.8, 5.0, 14], [-0.5, 4.8, 12.5]), look: [0, 3.6, 4], fov: 58 };
      actors = (
        <>
          <Easel pos={[2.6, 0, 3]} rotY={-0.35} kind="puppy" />
          <Character look={KIDS[1]} t={t} pos={[-2.6, 0, 4.4]} rotY={0.45} mood={c > 0.5 ? "laugh" : "happy"} startle={lin(t, ev(2), ev(2) + 0.4)} gaze={1} />
          <Puppy pos={[0.4, 0, 6.4]} t={t} scale={c * 1.6} hop={c >= 1} rotY={-0.3} />
        </>
      );
      break;
    }
    case 3: {
      const st = pop(t, ev(3), 0.3);
      cam = { pos: mix3(p, [0.2, 5.8, 16.5], [0.1, 5.8, 15]), look: [-0.3, 5, 4], fov: 58 };
      actors = (
        <>
          <Poster pos={[-2.6, 5.2, 3.6]} stache={st} />
          <Mayor pos={[1.7, 0, 5]} rotY={-0.3} t={t} mood={st > 0.5 ? "shock" : "smug"} stache={st} startle={lin(t, ev(3), ev(3) + 0.4)} gaze={-1} />
        </>
      );
      break;
    }
    case 4: {
      world = "class";
      cam = { pos: mix3(p, [0, 7.5, 19], [0, 7, 17]), look: [0, 4.5, 2], fov: 60 };
      actors = (
        <>
          <Character look={KIDS[2]} t={t} pos={[-4.2, 0, 4]} rotY={0.3} mood="laugh" armsUp={0.8} />
          <Character look={KIDS[3]} t={t} pos={[4.2, 0, 4]} rotY={-0.3} mood="happy" wave={1} />
          <PrettyBird pos={[Math.sin(t * 1.6) * 4, 7 + Math.sin(t * 3) * 0.4, 1 + Math.cos(t * 1.6) * 2]} rotY={-t * 1.6} t={t} scale={1.3} />
          <Butterfly pos={[-2 + Math.sin(t * 2) * 1.5, 6 + Math.sin(t * 4) * 0.4, 3]} t={t} scale={0.9} />
          <Cake pos={[7, 2.75, 1]} t={t} scale={0.8} />
          <Puppy pos={[-1, 0, 6]} t={t} hop scale={1.4} />
        </>
      );
      break;
    }
    case 5: {
      world = "class";
      const P: V3 = [0.6, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, h[1] + 0.2, h[2] + 7.5], [0.4, h[1] + 0.2, h[2] + 6]), look: [-0.4, h[1] - 0.6, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={-0.15} mood="sad" headTilt={0.2} />
          <Easel pos={[-3.1, 0, 3.6]} rotY={0.3} kind="bird" scale={0.95} />
        </>
      );
      break;
    }
    case 6: {
      world = "class";
      const x = interpolate(t, [s, e], [-3.2, 2.2], clamp);
      cam = { pos: mix3(p, [0, 4.6, 15.5], [0, 4.6, 14]), look: [0, 3.0, 4], fov: 58 };
      actors = (
        <>
          <PotatoCat pos={[x, 0, 6.5]} t={t} walk rotY={0} hop={lin(t, ev(5), ev(5) + 0.5)} />
          <Character look={ME} t={t} pos={[2.2, 0, 2.6]} rotY={-0.5} mood="sleepy" armsForward={0.3} gaze={-1} />
        </>
      );
      break;
    }
    case 7: {
      world = "class";
      const P: V3 = [-0.8, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.6, h[1] + 0.4, h[2] + 8.5], [0.4, h[1] + 0.3, h[2] + 7]), look: [0.4, h[1] - 0.8, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={ZARA} t={t} pos={P} rotY={0.2} mood="smug" headTilt={-0.12} talk={false} />
          <Easel pos={[2.6, 0, 3.6]} rotY={-0.3} kind="prettybird" scale={0.95} />
        </>
      );
      break;
    }
    case 8: {
      world = "class";
      const fly = lin(t, s + 0.1, e);
      cam = { pos: mix3(p, [0, 5.5, 15], [0, 6.2, 14]), look: [0, 5.2, 3], fov: 58 };
      actors = (
        <>
          <Character look={ZARA} t={t} pos={[-2.2, 0, 4]} rotY={0.3} mood="laugh" armsUp={lin(t, s, s + 0.3) * 0.7} gaze={1} />
          <Easel pos={[2.4, 0, 2.6]} rotY={-0.3} kind="blank" />
          <PrettyBird pos={[2.2 - fly * 2.2 + Math.sin(t * 5) * 0.3, 4 + fly * 3.4, 3.4 + Math.cos(t * 5) * 0.3]} rotY={Math.PI} t={t} scale={1.3} />
          {fly > 0.3 && <Sign text="LA LA LA" pos={[0.6 - fly, 6.2, 3.4]} h={0.8} bg="#dbeafe" />}
        </>
      );
      break;
    }
    case 9: {
      world = "class";
      const hit = ev(6);
      const z = interpolate(t, [s, hit], [-2, -8.9], clamp);
      const fall = lin(t, hit, hit + 0.3);
      cam = { pos: mix3(p, [7.5, 4.2, -3], [6.6, 3.8, -4]), look: [0, 2, -7], fov: 56 };
      sh = shake(t, hit, 0.15, 0.35);
      actors = <BadBird pos={[0, 0, z]} rotY={Math.PI / 2} t={t} walk={t < hit} fall={fall} />;
      break;
    }
    case 10: {
      world = "show";
      cam = { pos: mix3(p, [0, 9, 26], [0, 8, 22]), look: [0, 5.5, 0], fov: 60 };
      actors = (
        <>
          <Mayor pos={[0, 0.6, 1]} t={t} mood="smug" armsUp={lin(t, ev(7), ev(7) + 0.3) * 0.6} />
          {[[-5.5, 7], [-2.2, 8.5], [2.2, 8.5], [5.5, 7]].map(([x, z], i) => (
            <Character key={i} look={KIDS[i]} t={t} phase={i} pos={[x, 0, z]} rotY={Math.PI - Math.sign(x) * 0.2} mood="happy" />
          ))}
        </>
      );
      break;
    }
    case 11: {
      world = "show";
      const b = pop(t, ev(8) - 0.3, 0.5);
      cam = { pos: mix3(p, [0.5, 6, 17], [0.3, 6, 15]), look: [0, 5.2, 4], fov: 58 };
      actors = (
        <>
          <Easel pos={[-2.6, 0, 4]} rotY={0.25} kind={b > 0.3 ? "blank" : "butterfly"} />
          <Character look={ZARA} t={t} pos={[-0.2, 0, 6]} rotY={0.1} mood="smug" gaze={-1} />
          <Character look={KIDS[1]} t={t} pos={[3.4, 0, 5]} rotY={-0.4} mood={b > 0.5 ? "cry" : "happy"} />
          <Butterfly pos={[-2.4 + b * 2.6 + Math.sin(t * 2) * 0.4, 4 + b * 3, 4.6]} t={t} scale={b * 1.4} />
        </>
      );
      break;
    }
    case 12: {
      world = "show";
      cam = { pos: mix3(p, [0.4, 5.6, 14.5], [0.3, 5.4, 13]), look: [0, 4.6, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[1.8, 0, 5]} rotY={-0.3} mood={t > ev(9) ? "smug" : "happy"} armsUp={lin(t, s + 0.2, s + 0.5) * 0.8} />
          <Easel pos={[-2.2, 0, 4]} rotY={0.3} kind="dog" />
        </>
      );
      break;
    }
    case 13: {
      world = "show";
      const jumpP = lin(t, s + 0.2, ev(10) - 0.1);
      const after = t > ev(10) + 0.4;
      const dx = mix3(jumpP, [-2.6, 2.8, 4.4], [0.2, 4.0, 5.8]);
      const arc = Math.sin(jumpP * Math.PI) * 1.5;
      cam = { pos: mix3(p, [0.6, 5.6, 14.5], [0.4, 5.5, 12.5]), look: [0, 4.8, 4], fov: 56 };
      actors = (
        <>
          <Easel pos={[-3.2, 0, 3.4]} rotY={0.3} kind={jumpP > 0.02 ? "blank" : "dog"} />
          <Mayor pos={[2.2, 0, 4.4]} rotY={-0.3} t={t} mood={t > ev(10) ? "shock" : "smug"} startle={lin(t, ev(10), ev(10) + 0.4)} gaze={-1} />
          <StickDog pos={after ? [0.4, 4.1 + Math.sin(t * 20) * 0.1, 5.9] : [dx[0], dx[1] + arc, dx[2]]} t={t} lick={t > ev(10) - 0.15} wag={1} scale={0.9} />
        </>
      );
      break;
    }
    case 14: {
      world = "show";
      const x = interpolate(t, [s, e], [0, 16], { ...clamp, easing: Easing.in(Easing.quad) });
      cam = { pos: [-2, 2.2, 12], look: [x * 0.6, 1.8, 5], fov: 56 };
      actors = (
        <>
          <StickDog pos={[x, 0, 6]} t={t} run wag={1} speed={1} />
          <Mayor pos={[-4, 0, 3]} rotY={0.6} t={t} mood="shock" hat={false} flail={1} />
        </>
      );
      break;
    }
    case 15: {
      const x = interpolate(t, [s, e], [-14, 10], clamp);
      cam = { pos: mix3(p, [x - 2, 2.6, 12], [x - 1, 2.6, 11]), look: [x + 0.5, 1.6, 4], fov: 54 };
      actors = <StickDog pos={[x, 0, 4]} t={t} run wag={1} speed={1.3} />;
      sh = shake(t, ev(12), 0.12, 0.3);
      break;
    }
    case 16: {
      const x = interpolate(t, [s, e], [-10, 8], clamp);
      cam = { pos: [x + 4, 4.8, 15], look: [x - 1, 2.8, 4], fov: 58 };
      actors = (
        <>
          <StickDog pos={[x, 0, 5]} t={t} run wag={1} speed={1} hat hotdog scale={1.1} />
          <Mayor pos={[x - 6.5, 0, 4.2]} rotY={Math.PI / 2} t={t} mood="angry" hat={false} flail={1} />
          <Character look={KIDS[0]} t={t} pos={[x - 10, 0, 6]} rotY={Math.PI / 2} run mood="shout" />
          <mesh position={[x - 0.2, 0.25, 6.3]} rotation={[0, 0.6, 0]}>
            <boxGeometry args={[0.5, 0.35, 0.9]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
        </>
      );
      break;
    }
    case 17: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.6, h[2] + 7.5], [0.2, h[1] + 0.5, h[2] + 5.8]), look: [0, h[1] + 0.4, h[2]], fov: 56 };
      sh = shake(t, ev(14), 0.25, 0.45);
      actors = <Mayor pos={P} t={t} mood={t > ev(14) - 0.6 ? "shout" : "angry"} talk hat={false} red={lin(t, s, s + 1)} armsUp={lin(t, ev(14) - 0.3, ev(14)) * 0.9} />;
      break;
    }
    case 18: {
      cam = { pos: mix3(p, [0, 6.5, 19], [0, 6, 16]), look: [0, 4.3, 4], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, 7.5]} mood="scared" gaze={0} />
          {[[-4.5, 4], [4.5, 4], [-1.8, 1.5], [1.8, 1.5]].map(([x, z], i) => (
            <Character key={i} look={i === 1 ? ZARA : KIDS[i]} t={t} phase={i} pos={[x, 0, z]} rotY={-Math.atan2(x, 7.5 - z) * 0.9} mood={i === 1 ? "sad" : "angry"} />
          ))}
          <Mayor pos={[0, 0, -1]} t={t} mood="angry" hat={false} />
        </>
      );
      break;
    }
    case 19: {
      const c = pop(t, ev(15), 0.45);
      cam = { pos: mix3(p, [1, 6.5, 19], [0.5, 6.2, 17]), look: [0, 3.6, 3], fov: 58 };
      actors = (
        <>
          <Character look={ZARA} t={t} pos={[-4.4, 0, 6]} rotY={0.5} mood={c > 0.5 ? "smug" : "happy"} armsForward={1 - lin(t, ev(15), ev(15) + 0.3)} armsUp={lin(t, ev(15), ev(15) + 0.3) * 0.8} />
          <Cage pos={[1.2, 0, 3]} scale={c} />
          <StickDog pos={[1.2, 0, 3]} t={t} rotY={0.3} wag={1} />
        </>
      );
      break;
    }
    case 20: {
      // only one line thick: turns edge-on and walks through the bars
      const turn = lin(t, s + 0.4, s + 0.9);
      const z = interpolate(t, [s + 0.9, ev(16)], [3, 6.2], clamp);
      cam = { pos: mix3(p, [3.6, 4.2, 13], [3, 4, 12]), look: [1.4, 2.4, 4], fov: 54 };
      actors = (
        <>
          <Cage pos={[1.2, 0, 3]} />
          <StickDog pos={[1.2, 0, z]} rotY={0.3 - turn * (Math.PI / 2 + 0.3)} t={t} walk={z > 3 && z < 6.2} wag={1} />
          <Character look={ZARA} t={t} pos={[-4.4, 0, 6]} rotY={0.5} mood={t > ev(16) ? "shock" : "smug"} startle={lin(t, ev(16), ev(16) + 0.4)} gaze={1} />
        </>
      );
      break;
    }
    case 21: {
      const P: V3 = [1.8, 0, 5];
      cam = { pos: mix3(p, [0.4, 5.4, 13.5], [0.3, 5.3, 12]), look: [0, 4.4, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={-0.6} mood="smug" armsForward={1} talk={false} />
          <Easel pos={[-1.6, 0, 3.4]} rotY={0.4} kind="bone" />
        </>
      );
      break;
    }
    case 22: {
      const go = lin(t, ev(18), e, 0, 1);
      const legsOn = t > ev(18) - 0.3;
      cam = { pos: mix3(p, [0.4, 4.6, 13], [0.3, 4.4, 12]), look: [0, 3, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.6, 0, 4]} rotY={0.4} mood={legsOn ? "shock" : "happy"} startle={lin(t, ev(18), ev(18) + 0.4)} armsUp={lin(t, ev(18), ev(18) + 0.3)} />
          <Bone pos={[0.8 + go * 12, legsOn ? 0 : -0.2, 6]} rotY={0} t={t} run={legsOn && go > 0} />
        </>
      );
      break;
    }
    case 23: {
      dusk = true;
      const x = interpolate(t, [s, e], [-12, -2], clamp);
      cam = { pos: mix3(p, [-15, 3.4, 15], [-7, 3.4, 14]), look: [x + 2, 1.6, 4], fov: 60 };
      actors = (
        <>
          <Traffic t={t} />
          <StickDog pos={[x, 0, 7.5 - (x + 12) * 0.15]} rotY={0.15} t={t} run wag={1} hat />
        </>
      );
      break;
    }
    case 24: {
      dusk = true;
      const P: V3 = [0, 0, 6];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, h[1] + 0.6, h[2] + 6.4], [0.3, h[1] + 0.5, h[2] + 5]), look: [0, h[1] + 0.5, h[2]], fov: 54 };
      sh = [Math.sin(t * 40) * 0.05, 0];
      actors = <Character look={ZARA} t={t} pos={P} mood="shout" talk armsForward={0.9} />;
      break;
    }
    case 25: {
      dusk = true;
      const P: V3 = [0, 0, 6];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.6, h[1] + 0.7, h[2] + 7], [0.4, h[1] + 0.6, h[2] + 5.8]), look: [0, h[1] + 0.6, h[2]], fov: 54 };
      actors = <Character look={ME} t={t} pos={P} mood="neutral" headTilt={0.3} gaze={1} headYaw={Math.sin(t * 3) * 0.2} />;
      break;
    }
    case 26: {
      dusk = true;
      const P: V3 = [0, 0, 6];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.8, h[2] + 7.5], [0.2, h[1] + 0.6, h[2] + 6]), look: [0, h[1] + 0.9, h[2]], fov: 54 };
      actors = <Character look={ME} t={t} pos={P} mood={t > ev(20) ? "happy" : "neutral"} startle={lin(t, ev(20), ev(20) + 0.4)} />;
      break;
    }
    case 27: {
      dusk = true;
      cam = { pos: mix3(p, [2.2, 5.6, 12.5], [1.6, 5.4, 11]), look: [-0.4, 4.2, 4], fov: 56 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[1.6, 0, 5.2]} rotY={-0.7} mood={p > 0.5 ? "laugh" : "smug"} armsForward={1} headYaw={Math.sin(t * 20) * 0.08} />
          <Easel pos={[-1.6, 0, 3.6]} rotY={0.45} kind="me" />
        </>
      );
      break;
    }
    case 28: {
      dusk = true;
      const c = pop(t, ev(21) - 0.15, 0.5);
      cam = { pos: mix3(p, [0, 5.6, 17], [0, 5.4, 15]), look: [0, 4.2, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[3, 0, 5]} rotY={-0.4} mood={c > 0.5 ? "shock" : "smug"} gaze={-1} startle={lin(t, ev(21), ev(21) + 0.4)} />
          <Easel pos={[-3.6, 0, 2.6]} rotY={0.4} kind={c > 0.2 ? "blank" : "me"} />
          <StickMe pos={[-0.8, 0, 5]} rotY={0.15} t={t} scale={c} arms={0.15} />
        </>
      );
      break;
    }
    case 29: {
      dusk = true;
      const P: V3 = [0, 0, 5];
      cam = { pos: mix3(p, [0.4, 4.9, 10], [0.3, 4.8, 8.6]), look: [0, 4.3, 5], fov: 54 };
      actors = (
        <>
          <StickMe pos={P} t={t} whistle={t > ev(22) - 0.3} arms={0.1} />
          {t > ev(22) && <Sign text="FWEEET!" pos={[0, 3.0, 5.6]} h={0.5} bg="#fef3c7" />}
        </>
      );
      break;
    }
    case 30: {
      dusk = true;
      const jumpAt = ev(23);
      const back = lin(t, s + 0.9, jumpAt - 0.35);
      const leap = lin(t, jumpAt - 0.35, jumpAt);
      const turn = lin(t, s + 0.5, s + 0.9);
      const x = t < s + 0.5 ? interpolate(t, [s, s + 0.5], [6, 7.5], clamp) : 7.5 - back * 5 - leap * 1;
      const y = leap > 0 ? Math.sin(leap * Math.PI) * 2.5 + leap * 2.2 : 0;
      const held = t > jumpAt;
      cam = { pos: mix3(p, [3, 4.8, 19], [2, 4.8, 17]), look: [2.5, 3.2, 4], fov: 58 };
      sh = shake(t, jumpAt, 0.15, 0.35);
      actors = (
        <>
          <Traffic t={t} />
          <StickMe pos={[0.8, 0, 5.5]} t={t} arms={held ? 0.55 : 0.5} rotY={0.2} />
          <StickDog pos={held ? [-0.1, 2.4, 6] : [x, y, 5.5]} rotY={turn > 0.5 ? Math.PI : 0} t={t} run={!held && back > 0} wag={1} hat={!held} spin={held ? 0.4 : 0} scale={held ? 0.85 : 1} />
        </>
      );
      break;
    }
    case 31: {
      dusk = true;
      world = "show";
      cam = { pos: mix3(p, [0.5, 6.2, 16], [0.3, 6, 14]), look: [0, 5, 3], fov: 58 };
      actors = (
        <>
          <Mayor pos={[-2.2, 0.6, 2]} rotY={0.3} t={t} mood="smug" talk gaze={1} />
          <StickMe pos={[2.4, 0.6, 2.4]} rotY={-0.3} t={t} arms={0.5} />
          <StickDog pos={[1.6, 3.2, 2.8]} rotY={-0.3} t={t} wag={1} spin={0.3} scale={0.8} />
        </>
      );
      break;
    }
    case 32: {
      dusk = true;
      world = "show";
      cam = { pos: mix3(p, [0, 7, 19], [0, 6.6, 17]), look: [0, 5, 2], fov: 60 };
      actors = (
        <>
          <Character look={ZARA} t={t} pos={[0, 0.6, 1.5]} mood="laugh" armsUp={1} jump />
          <Trophy pos={[0, 6.6 + Math.sin(t * 8) * 0.2, 2.2]} />
          <Character look={ME} t={t} pos={[-4.2, 0, 6]} rotY={0.4} mood="happy" wave={1} />
          <Mayor pos={[4.4, 0, 5]} rotY={-0.4} t={t} mood="happy" />
          <StickDog pos={[-1.6, 0, 7]} t={t} hop wag={1} rotY={0.3} />
        </>
      );
      break;
    }
    case 33: {
      world = "home";
      cam = { pos: mix3(p, [0.5, 5.6, 15], [0.4, 5.4, 13.5]), look: [-0.6, 4.2, 1], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[2.2, 0, 4]} rotY={-0.3} mood="sleepy" />
          <StickMe pos={[-3.2, 0, 0]} rotY={0.4} t={t} arms={0.2} wave />
          <StickDog pos={[-5.6, 1.9, -2.4]} rotY={0.5} t={t} wag={1} scale={0.8} />
        </>
      );
      break;
    }
    case 34: {
      world = "home";
      const hug = lin(t, s + 1.6, s + 2);
      cam = { pos: mix3(p, [0, 6, 14], [-0.3, 5.8, 12.5]), look: [1.6, 4, 0], fov: 58 };
      actors = (
        <>
          <StickMe pos={[5, 0, 0]} rotY={0} t={t} write />
          <Character look={MOM} t={t} pos={[1.8, 0, -0.6]} rotY={0.7} mood="laugh" wave={1 - hug} armsUp={hug * 0.5} />
          <Character look={ME} t={t} pos={[-1.0, 0, 6]} rotY={0.25} mood={t > ev(24) - 0.2 ? "angry" : "sad"} startle={lin(t, ev(24), ev(24) + 0.4)} />
        </>
      );
      break;
    }
    default: {
      // loop: stick-me draws a new dog → matches shot 0
      cam = { pos: mix3(p, [1.4, 4.4, 10.8], [1.2, 4.6, 12.5]), look: [0.2, 3.5, 3.5], fov: 56 };
      actors = (
        <>
          <Easel pos={[-0.6, 0, 2]} kind="dog" />
          <StickMe pos={[1.7, 0, 3.4]} rotY={-0.6} t={t} write scale={0.85} />
          <StickDog pos={[0.2, 0, 4.6]} t={t} hop wag={1} rotY={-0.2} scale={0.8} />
        </>
      );
    }
  }

  const sky = world === "class" || world === "home" ? ROOM : dusk ? DUSK : SKY;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      {dusk && world !== "home" ? <DuskLights k={0.8} /> : <HQLights warm={world === "class" || world === "home"} />}
      {(world === "town" || world === "show") && <TownHQ t={t} sky={!dusk} />}
      {world === "show" && <ArtShow />}
      {world === "class" && <Classroom />}
      {world === "home" && <HomeRoom />}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze12 = t > ev(9) && t < end(12) + 0.1;
  const danger = t > at(23) && t < ev(23) ? 0.08 + Math.max(0, Math.sin(t * 10)) * 0.14 : 0;
  const speed = interpolate(t, [at(14) - 0.1, at(14) + 0.2, end(16) - 0.3, end(16)], [0, 0.8, 0.8, 0], clamp)
    + interpolate(t, [at(23) - 0.1, at(23) + 0.3, end(23) - 0.2, end(23)], [0, 0.6, 0.6, 0], clamp);
  const outro = interpolate(t, [end(35) + 0.05, end(35) + 0.35], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze12) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={Math.min(1, speed)} />
      <ColorFlash t={t} at={ev(0)} color="#ffffff" peak={0.6} />
      <ColorFlash t={t} at={ev(14)} color="#ef4444" peak={0.5} dur={0.35} />
      <ColorFlash t={t} at={ev(20)} color="#fde68a" peak={0.55} dur={0.35} />
      <ColorFlash t={t} at={ev(21)} color="#ffffff" peak={0.6} />
      <ImpactText t={t} at={ev(1)} text="CAKE!" color="#f9a8d4" />
      <ImpactText t={t} at={ev(3)} text="HUH?!" color="#fde047" />
      <ImpactText t={t} at={ev(6)} text="BONK" color="#fde047" />
      <FreezeLabel t={t} from={ev(9)} to={end(12) + 0.1} text="My masterpiece:" />
      <ImpactText t={t} at={ev(10)} text="SLURP" color="#f9a8d4" />
      <ImpactText t={t} at={ev(12)} text="ZOOOM" color="#7dd3fc" />
      <ImpactText t={t} at={ev(14)} text="BANNED" color="#ef4444" />
      <ImpactText t={t} at={ev(16)} text="BRUH" color="#fde047" />
      <ImpactText t={t} at={ev(18)} text="NOPE" color="#fca5a5" />
      <ImpactText t={t} at={ev(20)} text="IDEA!" color="#fde047" />
      <ImpactText t={t} at={ev(23)} text="GOOD BOY!" color="#86efac" />
      <ImpactText t={t} at={ev(24)} text="RUDE" color="#fca5a5" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          What would YOU draw? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
