import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bench, CameraRig, Character, Desk, Look, Mood, Room } from "./lib/three-parts";
import { HQLights, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "sneeze-teleport" – in this town, every time you sneeze, you teleport. Kai, the locked school and a pepper shaker. ~95 s, comedy. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];
const lin = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], clamp);
const pop = (t: number, a: number, d = 0.35) => interpolate(t, [a, a + d * 0.6, a + d], [0, 1.15, 1], clamp);
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const headOf = (p: V3): V3 => [p[0], p[1] + 4.62, p[2]];
const HIDDEN: V3 = [0, -50, 0];

const ME: Look = { skin: "#f1c27d", shirt: "#f59e0b", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1f2937", "#4b5563"], hair: "#1a1a1a", hairStyle: "messy", seed: 121, face: "freckles", acc: ["headphones"], accColor: "#6366f1" };
const KAI: Look = { skin: "#e0ac69", shirt: "#22c55e", shirtStyle: "plaid", accent: "#14532d", jeans: ["#1c2f55", "#4d6fa8"], hair: "#c2410c", hairStyle: "short", seed: 122, face: "classic", acc: ["glasses"] };
const GRIZZLE: Look = { skin: "#f1c27d", shirt: "#7c3aed", shirtStyle: "plaid", accent: "#c4b5fd", jeans: ["#2b2b30", "#55555c"], hair: "#9ca3af", hairStyle: "long", seed: 123, face: "smirk", acc: ["glasses"] };
const PRINCIPAL: Look = { skin: "#8d5524", shirt: "#1e3a8a", shirtStyle: "plain", accent: "#dc2626", jeans: ["#1e293b", "#334155"], hair: "#111", hairStyle: "short", seed: 124, face: "dot" };
const KIDS: Look[] = [
  { skin: "#c68642", shirt: "#ec4899", shirtStyle: "stripe", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#3b2a1a", hairStyle: "long", seed: 131, face: "cute" },
  { skin: "#f1c27d", shirt: "#0ea5e9", shirtStyle: "star", accent: "#fef08a", jeans: ["#2b2b30", "#55555c"], hair: "#e0a040", hairStyle: "messy", seed: 132, face: "smirk", acc: ["cap"], accColor: "#ef4444" },
  { skin: "#5a3825", shirt: "#facc15", shirtStyle: "plain", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "short", seed: 133, face: "chill" },
  { skin: "#e0ac69", shirt: "#ef4444", shirtStyle: "hoodie", accent: "#fff", jeans: ["#3a3a40", "#6a6a72"], hair: "#7c2d12", hairStyle: "long", seed: 134, face: "dot", acc: ["backpack"], accColor: "#0ea5e9" },
  { skin: "#f1c27d", shirt: "#14b8a6", shirtStyle: "plaid", accent: "#134e4a", jeans: ["#22314f", "#58709c"], hair: "#d4d4d8", hairStyle: "bald", seed: 135, face: "classic" },
];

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
const Sign: React.FC<{ text: string; pos: V3; h?: number; bg?: string; fg?: string; rotY?: number; scale?: number }> = ({ text, pos, h = 0.9, bg = "#ffffff", fg = "#111111", rotY = 0, scale = 1 }) => {
  const W = 128 + text.length * 70;
  const tex = useMemo(
    () =>
      textTex(`sign|${text}|${bg}|${fg}`, W, 200, (g) => {
        g.fillStyle = "#111";
        roundRect(g, 4, 4, W - 8, 192, 60);
        g.fill();
        g.fillStyle = bg;
        roundRect(g, 14, 14, W - 28, 172, 50);
        g.fill();
        g.fillStyle = fg;
        g.font = "900 110px 'DM Sans', sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(text, W / 2, 104);
      }),
    [text, bg, fg, W],
  );
  if (scale <= 0.01) return null;
  return (
    <mesh position={pos} rotation={[0, rotY, 0]} renderOrder={5} scale={scale}>
      <planeGeometry args={[(h * W) / 200, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
};

/* ---------- teleport + sneeze pieces ---------- */
/** teleport poof: smoke puffs + sparkles around o (feet level), ~0.75 s */
const Poof: React.FC<{ o: V3; t: number; at: number; size?: number }> = ({ o, t, at: t0, size = 1 }) => {
  const k = (t - t0) / 0.75;
  if (k < 0 || k > 1) return null;
  const e = Easing.out(Easing.cubic)(k);
  return (
    <group position={o} scale={size}>
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const r = 0.6 + e * 2.2;
        return (
          <mesh key={i} position={[Math.cos(a) * r, 2.4 + Math.sin(a) * r * 1.1, 0.4]} scale={0.6 + e * 0.9}>
            <sphereGeometry args={[0.8, 14, 10]} />
            <meshStandardMaterial color="#f8fafc" transparent opacity={(1 - k) * 0.9} depthWrite={false} roughness={1} />
          </mesh>
        );
      })}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const r = 1 + e * 3.6;
        return (
          <mesh key={`s${i}`} position={[Math.cos(a) * r, 2.4 + Math.sin(a) * r, 1]} rotation={[0, 0, t * 6]} scale={(1 - k) * 0.35}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={i % 2 ? "#fde047" : "#a5f3fc"} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Kai: a Character plus a red nose; red 0..1 tints the face red, purple 0..1 then purple; banana hat */
const Kai: React.FC<{ pos: V3; rotY?: number; t: number; mood?: Mood; talk?: boolean; red?: number; purple?: number; sneeze?: number; banana?: boolean; sit?: boolean; armsUp?: number; wave?: number; startle?: number; gaze?: number; armsForward?: number; jump?: boolean; flail?: number; walk?: boolean; headTilt?: number; visible?: boolean }> = ({
  pos, rotY = 0, t, mood = "happy", talk, red = 0, purple = 0, sneeze = 0, banana, sit, armsUp, wave, startle, gaze, armsForward, jump, flail, walk, headTilt, visible = true,
}) => {
  if (!visible) return null;
  const hy = sit ? -0.95 : 0;
  const jerk = Math.sin(Math.min(1, sneeze) * Math.PI) * 0.35;
  const tint = purple > 0 ? new THREE.Color("#ef4444").lerp(new THREE.Color("#7e22ce"), purple) : new THREE.Color("#ef4444");
  const amt = Math.max(red, purple);
  const shakeX = amt > 0.2 ? Math.sin(t * 45) * 0.04 * amt : 0;
  return (
    <group position={[pos[0] + shakeX, pos[1], pos[2]]} rotation={[0, rotY, 0]}>
      <Character look={KAI} t={t} pos={[0, 0, 0]} mood={mood} talk={talk} sit={sit} armsUp={armsUp} wave={wave} startle={startle} gaze={gaze} armsForward={armsForward} jump={jump} flail={flail} walk={walk} pitch={jerk} headTilt={headTilt} />
      {!jump && !walk && (
        <group position={[0, hy + (startle ? Math.sin(Math.min(1, startle) * Math.PI) * 0.5 : 0), 0]} rotation={[jerk, 0, 0]}>
          <mesh position={[0, 4.42, 0.7]}>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshStandardMaterial color="#f87171" roughness={0.4} />
          </mesh>
          {amt > 0.01 && (
            <mesh position={[0, 4.62, 0.02]}>
              <sphereGeometry args={[0.82, 20, 14]} />
              <meshBasicMaterial color={tint} transparent opacity={0.4 * amt} depthWrite={false} />
            </mesh>
          )}
          {banana && (
            <group position={[0, 5.35, 0]}>
              {[0, 1, 2, 3].map((i) => (
                <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 0.3, -0.15, Math.sin((i * Math.PI) / 2) * 0.3]} rotation={[Math.sin((i * Math.PI) / 2) * 1.1, 0, -Math.cos((i * Math.PI) / 2) * 1.1]}>
                  <capsuleGeometry args={[0.13, 0.7, 4, 8]} />
                  <meshStandardMaterial color="#facc15" roughness={0.6} />
                </mesh>
              ))}
              <mesh position={[0, 0.15, 0]}>
                <cylinderGeometry args={[0.05, 0.08, 0.35, 6]} />
                <meshStandardMaterial color="#713f12" />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  );
};

const Cat: React.FC<{ pos: V3; rotY?: number; t: number; scale?: number }> = ({ pos, rotY = 0, t, scale = 1 }) => (
  <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
    <mesh position={[0, 0.7, 0]} castShadow>
      <boxGeometry args={[0.8, 0.8, 1.3]} />
      <meshStandardMaterial color="#f59e0b" roughness={0.8} />
    </mesh>
    <mesh position={[0, 1.35, 0.55]} castShadow>
      <boxGeometry args={[0.8, 0.7, 0.7]} />
      <meshStandardMaterial color="#f59e0b" roughness={0.8} />
    </mesh>
    {[-1, 1].map((s) => (
      <group key={s}>
        <mesh position={[s * 0.25, 1.8, 0.55]} rotation={[0, 0, s * -0.2]}>
          <coneGeometry args={[0.16, 0.35, 4]} />
          <meshStandardMaterial color="#d97706" />
        </mesh>
        <mesh position={[s * 0.18, 1.42, 0.91]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshBasicMaterial color="#111" />
        </mesh>
      </group>
    ))}
    <group position={[0, 0.9, -0.6]} rotation={[-0.8 + Math.sin(t * 4) * 0.2, 0, 0]}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 1.0, 6]} />
        <meshStandardMaterial color="#d97706" />
      </mesh>
    </group>
    {[[-0.25, 0.45], [0.25, 0.45], [-0.25, -0.45], [0.25, -0.45]].map(([x, z], i) => (
      <mesh key={i} position={[x, 0.2, z]}>
        <boxGeometry args={[0.18, 0.4, 0.18]} />
        <meshStandardMaterial color="#d97706" />
      </mesh>
    ))}
  </group>
);

const WeddingCake: React.FC<{ pos: V3; splat?: number }> = ({ pos, splat = 0 }) => (
  <group position={pos}>
    {[[2.4, 1.4, 0.7], [1.8, 1.2, 2.0], [1.2, 1.0, 3.1]].map(([r, h, y], i) => (
      <mesh key={i} position={[0, y, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, h, 32]} />
        <meshStandardMaterial color={i === 1 ? "#fce7f3" : "#ffffff"} roughness={0.6} />
      </mesh>
    ))}
    {splat > 0 &&
      Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const r = 1.2 + splat * 2.5;
        return (
          <mesh key={i} position={[Math.cos(a) * r, 3.5 + Math.sin(splat * Math.PI) * 1.5 - splat * 3 * rnd(i), Math.sin(a) * r]} scale={0.3}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#fff" />
          </mesh>
        );
      })}
  </group>
);

const Flower: React.FC<{ pos: V3; scale?: number }> = ({ pos, scale = 1 }) =>
  scale <= 0.01 ? null : (
    <group position={pos} scale={scale}>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 1.2, 6]} />
        <meshStandardMaterial color="#16a34a" />
      </mesh>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} position={[Math.cos((i / 6) * Math.PI * 2) * 0.28, Math.sin((i / 6) * Math.PI * 2) * 0.28, 0]}>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshStandardMaterial color="#f472b6" />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.08]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial color="#fde047" />
      </mesh>
    </group>
  );

const Sock: React.FC<{ pos: V3; scale?: number }> = ({ pos, scale = 1 }) =>
  scale <= 0.01 ? null : (
    <group position={pos} scale={scale} rotation={[0, 0, 0.3]}>
      <mesh>
        <boxGeometry args={[0.45, 1.2, 0.3]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0.25, -0.55, 0]}>
        <boxGeometry args={[0.8, 0.4, 0.32]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[0, 0.45, 0.01]}>
        <boxGeometry args={[0.47, 0.2, 0.32]} />
        <meshStandardMaterial color="#ef4444" />
      </mesh>
      <mesh position={[0, 0.25, 0.01]}>
        <boxGeometry args={[0.47, 0.1, 0.32]} />
        <meshStandardMaterial color="#3b82f6" />
      </mesh>
    </group>
  );

const DustCloud: React.FC<{ t: number; c: V3; n?: number; spread?: number }> = ({ t, c, n = 70, spread = 8 }) => (
  <group>
    {Array.from({ length: n }).map((_, i) => (
      <mesh key={i} position={[c[0] + (rnd(i + 1) - 0.5) * spread + Math.sin(t * 0.8 + i) * 0.4, c[1] + rnd(i + 7) * 7 + Math.sin(t * 0.6 + i * 2) * 0.3, c[2] + (rnd(i + 13) - 0.5) * spread * 0.6]}>
        <sphereGeometry args={[0.06 + rnd(i) * 0.06, 6, 4]} />
        <meshBasicMaterial color="#d6d3d1" transparent opacity={0.8} />
      </mesh>
    ))}
  </group>
);

const Snow: React.FC<{ t: number; c?: [number, number] }> = ({ t, c = [0, 5] }) => (
  <group>
    {Array.from({ length: 220 }).map((_, i) => {
      const x = c[0] + (rnd(i + 1) - 0.5) * 36 + Math.sin(t + i) * 0.4;
      const z = c[1] + (rnd(i + 99) - 0.5) * 24;
      const y = 16 - ((rnd(i + 7) * 16 + t * 2.2) % 16);
      return (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[0.07, 6, 4]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      );
    })}
  </group>
);

const Shaker: React.FC<{ pos: V3; rot?: V3; scale?: number }> = ({ pos, rot = [0, 0, 0], scale = 1 }) => (
  <group position={pos} rotation={rot} scale={scale}>
    <mesh position={[0, 0.5, 0]} castShadow>
      <cylinderGeometry args={[0.3, 0.32, 1.0, 16]} />
      <meshStandardMaterial color="#e5e7eb" transparent opacity={0.85} roughness={0.1} />
    </mesh>
    <mesh position={[0, 0.35, 0]}>
      <cylinderGeometry args={[0.27, 0.29, 0.65, 16]} />
      <meshStandardMaterial color="#292524" roughness={0.9} />
    </mesh>
    <mesh position={[0, 1.0, 0]}>
      <sphereGeometry args={[0.31, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
    </mesh>
  </group>
);

const PepperDust: React.FC<{ t: number; from: V3 }> = ({ t, from }) => (
  <group>
    {Array.from({ length: 40 }).map((_, i) => {
      const q = (t * 1.5 + rnd(i)) % 1;
      return (
        <mesh key={i} position={[from[0] + (rnd(i + 3) - 0.5) * 0.8 * q, from[1] - q * 1.6, from[2] + (rnd(i + 5) - 0.5) * 0.8 * q]}>
          <sphereGeometry args={[0.035, 5, 4]} />
          <meshBasicMaterial color="#1c1917" />
        </mesh>
      );
    })}
  </group>
);

const Feather: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos} rotation={[0, 0, 0.9 + Math.sin(t * 18) * 0.25]}>
    <mesh scale={[0.35, 1.3, 0.06]}>
      <sphereGeometry args={[0.6, 14, 10]} />
      <meshStandardMaterial color="#fdf4ff" roughness={0.9} />
    </mesh>
    <mesh position={[0, -0.6, 0]}>
      <cylinderGeometry args={[0.025, 0.025, 1.6, 5]} />
      <meshStandardMaterial color="#e9d5ff" />
    </mesh>
  </group>
);

const TrashCan: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh position={[0, 1.5, 0]} castShadow>
      <cylinderGeometry args={[1.3, 1.1, 3, 20, 1, true]} />
      <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 0.05, 0]}>
      <cylinderGeometry args={[1.1, 1.1, 0.1, 20]} />
      <meshStandardMaterial color="#475569" />
    </mesh>
    <mesh position={[0, 3.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[1.3, 0.08, 8, 30]} />
      <meshStandardMaterial color="#475569" metalness={0.6} />
    </mesh>
  </group>
);

const BigDoor: React.FC<{ pos: V3; lock?: number }> = ({ pos, lock = 1 }) => (
  <group position={pos}>
    <mesh position={[0, 3.5, 0]} castShadow>
      <boxGeometry args={[5, 7, 0.4]} />
      <meshStandardMaterial color="#7c4a26" roughness={0.8} />
    </mesh>
    <mesh position={[0, 3.5, 0.21]}>
      <boxGeometry args={[0.08, 7, 0.05]} />
      <meshStandardMaterial color="#3b2412" />
    </mesh>
    {lock > 0.01 && (
      <group scale={lock}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 3.5, 0.35]} rotation={[0, 0, s * 0.6]}>
            <boxGeometry args={[6.5, 0.25, 0.15]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 3.2, 0.55]} castShadow>
          <boxGeometry args={[1.2, 1.0, 0.4]} />
          <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 3.9, 0.55]}>
          <torusGeometry args={[0.38, 0.1, 8, 20, Math.PI]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    )}
  </group>
);

/* ---------- worlds ---------- */
const Classroom: React.FC = () => (
  <group>
    <Room w={26} d={20} h={10} wall="#e0f2fe" floor="#c8b89a" />
    <Sign text="MATH TEST" pos={[-5.2, 5.6, -9.5]} h={1.0} bg="#24343a" fg="#ffffff" />
    {[-7, 0, 7].map((x) => <Desk key={x} x={x} z={1} />)}
  </group>
);
const Office: React.FC = () => (
  <group>
    <Room w={22} d={18} h={9} wall="#e7d3b3" floor="#7c5a3c" windowLight />
    <Sign text="PRINCIPAL" pos={[-4.4, 7.6, -8.6]} h={0.8} bg="#1e3a8a" fg="#ffffff" />
  </group>
);
const Gym: React.FC = () => (
  <group>
    <Room w={30} d={24} h={14} wall="#e5e7eb" floor="#d6a35c" windowLight={false} />
    <mesh position={[0, 9.5, -11.5]} castShadow>
      <boxGeometry args={[5, 3.2, 0.2]} />
      <meshStandardMaterial color="#ffffff" />
    </mesh>
    <mesh position={[0, 8.2, -10.6]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.9, 0.08, 8, 24]} />
      <meshStandardMaterial color="#f97316" />
    </mesh>
  </group>
);
const Cafeteria: React.FC = () => (
  <group>
    <Room w={26} d={20} h={10} wall="#d9f99d" floor="#cbd5e1" windowLight />
    <Sign text="CAFETERIA" pos={[-5.2, 7.4, -9.5]} h={0.9} bg="#f97316" fg="#ffffff" />
    <Desk x={-6} z={-3} />
    <Desk x={6} z={-3} />
  </group>
);
const Library: React.FC = () => {
  const cols = ["#7f1d1d", "#1e3a8a", "#14532d", "#78350f", "#4c1d95"];
  return (
    <group>
      <Room w={26} d={20} h={11} wall="#d6c7a8" floor="#7c5a3c" windowLight={false} />
      {[-6.5, 0, 6.5].map((x) => (
        <group key={x} position={[x, 0, -8.6]}>
          <mesh position={[0, 4, -0.2]} castShadow>
            <boxGeometry args={[6, 8, 1.4]} />
            <meshStandardMaterial color="#5b3a1e" roughness={0.9} />
          </mesh>
          {[1.4, 3.4, 5.4].map((y, r) =>
            Array.from({ length: 9 }).map((_, i) => (
              <mesh key={`${r}-${i}`} position={[-2.4 + i * 0.6, y + 0.65, 0.6]}>
                <boxGeometry args={[0.45, 1.3 - (i % 3) * 0.15, 1.0]} />
                <meshStandardMaterial color={cols[(i + r) % cols.length]} roughness={0.9} />
              </mesh>
            )),
          )}
        </group>
      ))}
    </group>
  );
};
const Kitchen: React.FC = () => (
  <group>
    <Room w={24} d={18} h={9} wall="#fef3c7" floor="#a7835c" />
    <mesh position={[-7, 3.5, -6]} castShadow>
      <boxGeometry args={[3, 7, 2.5]} />
      <meshStandardMaterial color="#f1f5f9" roughness={0.3} />
    </mesh>
    <Desk x={3} z={-1} />
  </group>
);
/** school building exterior with flat roof (roof top at y=10.3), front at z=-8 */
const School: React.FC<{ t: number; gate?: boolean }> = ({ t, gate }) => (
  <group>
    <TownHQ t={t} sky={!gate} />
    <mesh position={[0, 5, -14]} castShadow receiveShadow>
      <boxGeometry args={[28, 10, 12]} />
      <meshStandardMaterial color="#b45309" roughness={0.85} />
    </mesh>
    <mesh position={[0, 10.15, -14]}>
      <boxGeometry args={[28.6, 0.3, 12.6]} />
      <meshStandardMaterial color="#78716c" />
    </mesh>
    {[-10, -5, 5, 10].map((x) =>
      [3, 7].map((y) => (
        <mesh key={`${x}${y}`} position={[x, y, -7.95]}>
          <boxGeometry args={[2.6, 2, 0.1]} />
          <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.2} />
        </mesh>
      )),
    )}
    <mesh position={[0, 2.2, -7.95]}>
      <boxGeometry args={[3.2, 4.4, 0.1]} />
      <meshStandardMaterial color="#7c2d12" />
    </mesh>
    <Sign text="SCHOOL" pos={[0, 8.2, -7.85]} h={1.3} bg="#fde047" />
    {gate &&
      Array.from({ length: 26 }).map((_, i) => {
        const x = -16 + i * 1.28;
        if (Math.abs(x) < 2.2) return null;
        return (
          <mesh key={i} position={[x, 1.8, 2.5]} castShadow>
            <boxGeometry args={[0.18, 3.6, 0.18]} />
            <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.4} />
          </mesh>
        );
      })}
    {gate && (
      <mesh position={[0, 3.5, 2.5]}>
        <boxGeometry args={[33, 0.2, 0.2]} />
        <meshStandardMaterial color="#1f2937" metalness={0.6} />
      </mesh>
    )}
  </group>
);
const Palm: React.FC<{ x: number; z: number; s?: number }> = ({ x, z, s = 1 }) => (
  <group position={[x, 0, z]} scale={s}>
    {Array.from({ length: 7 }).map((_, i) => (
      <mesh key={i} position={[i * 0.12, 0.6 + i * 1.1, 0]} rotation={[0, 0, -0.1]} castShadow>
        <cylinderGeometry args={[0.35 - i * 0.02, 0.4 - i * 0.02, 1.15, 10]} />
        <meshStandardMaterial color={i % 2 ? "#a16207" : "#854d0e"} roughness={0.9} />
      </mesh>
    ))}
    {Array.from({ length: 7 }).map((_, i) => (
      <group key={i} position={[0.8, 8, 0]} rotation={[0, (i / 7) * Math.PI * 2, 0]}>
        <mesh position={[1.6, -0.3, 0]} rotation={[0, 0, -0.45]} scale={[2.2, 0.12, 0.6]} castShadow>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#16a34a" roughness={0.7} />
        </mesh>
      </group>
    ))}
  </group>
);
const Beach: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial color="#f5d9a0" roughness={1} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05 + Math.sin(t * 1.5) * 0.05, -160]}>
      <planeGeometry args={[400, 300]} />
      <meshStandardMaterial color="#0ea5e9" roughness={0.2} metalness={0.2} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, -10.2 + Math.sin(t * 1.5) * 0.3]}>
      <planeGeometry args={[400, 0.8]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
    <mesh position={[40, 30, -150]}>
      <sphereGeometry args={[8, 24, 16]} />
      <meshBasicMaterial color="#fff3b0" />
    </mesh>
    <Palm x={-9} z={-2} s={1.1} />
    <Palm x={10} z={-4} />
    <Palm x={-14} z={-8} s={0.9} />
    <Sign text="ALOHA!" pos={[6.5, 5.2, -2]} h={1.0} bg="#f472b6" fg="#ffffff" />
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const WINTER = { top: "#94a3b8", bottom: "#e2e8f0", fog: "#e2e8f0" };
const ROOM = { top: "#fde7c8", bottom: "#fde7c8", fog: "#fde7c8" };
const TROPIC = { top: "#38bdf8", bottom: "#e0f7ff", fog: "#e0f7ff" };

/* ---------- scenes ---------- */
const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let world: "town" | "kitchen" | "class" | "office" | "gym" | "cafe" | "library" | "school" | "gate" | "beach" = "town";
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0: {
      // hook: Kai sneezes and pops up somewhere else
      const b = ev(0);
      const A: V3 = [-1.9, 0, 5.5];
      const B: V3 = [2.4, 0, 3.5];
      cam = { pos: mix3(p, [0.3, 5.6, 18.5], [0.2, 5.5, 17]), look: [0, 4.4, 4.5], fov: 58 };
      actors = (
        <>
          <Kai pos={A} rotY={0.3} t={t} visible={t < b} mood={t > b - 0.8 ? "shock" : "happy"} sneeze={lin(t, b - 0.25, b)} red={lin(t, s + 0.5, b - 0.2)} />
          <Poof o={A} t={t} at={b - 0.05} />
          <Kai pos={B} rotY={-0.4} t={t} visible={t > b + 0.25} mood="shock" startle={lin(t, b + 0.25, b + 0.65)} gaze={-1} />
          <Poof o={B} t={t} at={b + 0.2} />
        </>
      );
      break;
    }
    case 1: {
      world = "kitchen";
      const b = ev(1);
      const P: V3 = [-1.4, 0, 3];
      cam = { pos: mix3(p, [0.4, 5.8, 15], [0.3, 5.6, 13.5]), look: [0, 4.4, 2], fov: 58 };
      actors = (
        <>
          <Character look={KIDS[4]} t={t} pos={t > b - 0.05 ? P : HIDDEN} mood={t > b + 0.3 ? "shock" : "neutral"} armsUp={lin(t, b + 0.3, b + 0.6) * 0.5} startle={lin(t, b + 0.1, b + 0.5)} />
          {t > b &&
            Array.from({ length: 10 }).map((_, i) => {
              const q = ((t - b) * 1.6 + rnd(i)) % 1;
              return (
                <mesh key={i} position={[P[0] + (rnd(i + 2) - 0.5) * 2.6, 5.5 - q * 5.5, P[2] + (rnd(i + 4) - 0.5) * 1.6 + 0.8]}>
                  <sphereGeometry args={[0.09, 8, 6]} />
                  <meshStandardMaterial color="#38bdf8" />
                </mesh>
              );
            })}
          <Character look={KIDS[0]} t={t} pos={[3.6, 0, 1.5]} rotY={-0.5} mood={t > b ? "laugh" : "happy"} gaze={-1} />
          <Poof o={P} t={t} at={b - 0.1} />
        </>
      );
      break;
    }
    case 2: {
      const b = ev(2);
      const land = lin(t, b - 0.35, b);
      cam = { pos: mix3(p, [0.4, 6.6, 19], [0.3, 6.4, 17.5]), look: [0, 5.2, 4], fov: 58 };
      sh = shake(t, b, 0.15, 0.35);
      actors = (
        <>
          <WeddingCake pos={[0, 0, 5]} splat={lin(t, b, b + 0.5)} />
          <Sign text="JUST MARRIED" pos={[0, 7.0, 1]} h={0.7} bg="#fce7f3" />
          {t > b - 0.35 && <Character look={KIDS[4]} t={t} pos={[0, 10 - land * 6.4, 5]} mood="shock" flail={1} />}
          <Poof o={[0, 8, 5]} t={t} at={b - 0.4} />
          <Character look={KIDS[0]} t={t} pos={[-4.6, 0, 4]} rotY={0.4} mood={t > b ? "shock" : "happy"} startle={lin(t, b, b + 0.4)} />
          <Character look={KIDS[2]} t={t} pos={[4.6, 0, 4]} rotY={-0.4} mood={t > b ? "laugh" : "happy"} />
        </>
      );
      break;
    }
    case 3: {
      const pts: V3[] = [[-4, 0, 4], [0, 0, 2.5], [4, 0, 4]];
      const tp = [s + 0.5, s + 1.0, s + 1.5];
      cam = { pos: mix3(p, [0, 5.2, 16], [0, 4.6, 14]), look: [0, 3.2, 5], fov: 58 };
      actors = (
        <>
          <Cat pos={[0, 0, 7.5]} t={t} scale={1.3} />
          {pts.map((q, i) => (
            <group key={i}>
              {t < tp[i] && <Character look={KIDS[i]} t={t} pos={q} rotY={-q[0] * 0.08} mood="shock" pitch={Math.sin(lin(t, tp[i] - 0.25, tp[i]) * Math.PI) * 0.3} />}
              <Poof o={q} t={t} at={tp[i] - 0.05} />
            </group>
          ))}
        </>
      );
      break;
    }
    case 4: {
      cam = { pos: mix3(p, [0.4, 5.6, 15.5], [0.3, 5.5, 13.5]), look: [0, 4.6, 5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 5.5]} rotY={0.3} mood="happy" gaze={1} />
          <Kai pos={[2.2, 0, 5.5]} rotY={-0.3} t={t} mood="sad" red={0.3} />
        </>
      );
      break;
    }
    case 5: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      const items = [s + 0.15, s + 0.6, s + 1.1, ev(4) - 0.1];
      const j = items.filter((x) => t > x).length;
      cam = { pos: mix3(p, [0.3, h[1] - 0.2, h[2] + 9], [0.2, h[1] - 0.2, h[2] + 7.5]), look: [0, h[1] - 0.6, h[2]], fov: 58 };
      actors = (
        <>
          <Kai pos={P} t={t} mood={j >= 4 ? "cry" : "shock"} sneeze={lin(t, items[Math.max(0, j - 1)], items[Math.max(0, j - 1)] + 0.25)} red={j * 0.15} />
          {j >= 1 && <DustCloud t={t} c={[-2.6, 3, 6]} n={25} spread={2} />}
          <Flower pos={[2.6, 5.6, 6]} scale={pop(t, items[1])} />
          {t > items[2] && <Cat pos={[-2.6, 0, 6.5]} t={t} rotY={0.5} />}
          <Sock pos={[2.6, 3, 6.3]} scale={pop(t, items[3])} />
        </>
      );
      break;
    }
    case 6: {
      const spots: V3[] = [[-3, 0, 5], [3, 0, 3], [0, 0, 7], [-3.5, 0, 2.5], [3.5, 0, 6.5]];
      const n = Math.floor((t - s) / 0.45);
      const idx = n % spots.length;
      const since = t - s - n * 0.45;
      cam = { pos: mix3(p, [0, 6.5, 19], [0, 6.2, 17]), look: [0, 4, 4], fov: 60 };
      actors = (
        <>
          <Kai pos={spots[idx]} rotY={-spots[idx][0] * 0.1} t={t} mood={idx % 2 ? "shock" : "sad"} sneeze={lin(since, 0.25, 0.45)} />
          <Poof o={spots[idx]} t={since} at={0} />
          <Sign text={`x${Math.min(40, 1 + n * 7)}`} pos={[0, 7.6, 4]} h={0.9} bg="#fde047" />
        </>
      );
      break;
    }
    case 7: {
      world = "school";
      const b = ev(5);
      cam = { pos: mix3(p, [0, 11, 14], [0, 11.5, 10]), look: [1, 11.5, -12], fov: 58 };
      actors = (
        <>
          <Kai pos={[2, 10.3, -12]} t={t} visible={t > s + 1.2} mood="shock" flail={lin(t, b, b + 0.3)} startle={lin(t, s + 1.2, s + 1.6)} />
          <Poof o={[2, 10.3, -12]} t={t} at={s + 1.15} />
        </>
      );
      break;
    }
    case 8: {
      world = "class";
      cam = { pos: mix3(p, [0, 7.5, 19], [0, 7, 17]), look: [0, 4.5, 1], fov: 60 };
      actors = (
        <>
          <Character look={KIDS[0]} t={t} pos={[-7, 0, 3.3]} rotY={Math.PI} mood="sad" />
          <Kai pos={[0, 0, 3.3]} rotY={Math.PI} t={t} mood="scared" />
          <Character look={ME} t={t} pos={[7, 0, 3.3]} rotY={Math.PI} mood="neutral" />
          <Character look={GRIZZLE} t={t} pos={[3, 0, -5.5]} mood="smug" />
        </>
      );
      break;
    }
    case 9: {
      world = "class";
      const P: V3 = [0, 0, 0];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] + 7.5], [0.2, h[1] + 0.3, h[2] + 5.8]), look: [0, h[1] + 0.2, h[2]], fov: 56 };
      actors = <Character look={GRIZZLE} t={t} pos={P} mood={p > 0.45 ? "shout" : "angry"} talk armsForward={lin(t, s + 1.2, s + 1.5) * 0.8} />;
      break;
    }
    case 10: {
      world = "class";
      const P: V3 = [0, 0, 4];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.2, h[2] + 8], [0.2, h[1] + 0.2, h[2] + 5.6]), look: [0, h[1], h[2]], fov: 56 };
      actors = <Kai pos={P} t={t} mood="scared" red={lin(t, s + 0.4, s + 1.3)} purple={lin(t, s + 1.6, e - 0.2)} />;
      break;
    }
    case 11: {
      world = "class";
      const b = ev(8);
      const P: V3 = [0, 0, 4.2];
      cam = { pos: mix3(p, [0.3, 6.5, 15], [0.2, 6.3, 13]), look: [0, 4.4, 3], fov: 58 };
      sh = shake(t, b, 0.3, 0.5);
      actors = (
        <>
          <Kai pos={P} t={t} visible={t < b + 0.05} mood="shout" sneeze={lin(t, b - 0.2, b + 0.05)} purple={1} />
          <Poof o={P} t={t} at={b} size={1.3} />
          {t > b &&
            Array.from({ length: 8 }).map((_, i) => {
              const q = lin(t, b, b + 1.2);
              return (
                <mesh key={i} position={[(rnd(i) - 0.5) * 8 * q, 3 + q * 4 - q * q * 3, 2 + rnd(i + 3) * 3 * q]} rotation={[q * 6 + i, q * 4, i]}>
                  <planeGeometry args={[0.8, 1.0]} />
                  <meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} />
                </mesh>
              );
            })}
        </>
      );
      break;
    }
    case 12: {
      world = "office";
      const land = lin(t, s + 0.05, s + 0.35);
      cam = { pos: mix3(p, [0.4, 6.4, 15.5], [0.3, 6.2, 14]), look: [0, 4.6, 1], fov: 58 };
      actors = (
        <>
          <Bench x={0} z={0} />
          <Character look={PRINCIPAL} t={t} pos={[0, -0.1, 0.2]} sit mood={t > s + 0.4 ? "shock" : "happy"} startle={lin(t, s + 0.35, s + 0.75)} />
          <Kai pos={[1.0, 1.4 + (1 - land) * 5, 1.4]} t={t} sit mood={t > ev(9) - 0.2 ? "smug" : "shock"} purple={0.3} wave={lin(t, ev(9) - 0.2, ev(9)) * 0.9} />
          <Poof o={[0, 4, 1.4]} t={t} at={s - 0.05} />
        </>
      );
      break;
    }
    case 13: {
      world = "office";
      const lk = pop(t, ev(10), 0.4);
      const P: V3 = [1.8, 0, 3];
      cam = { pos: mix3(p, [-0.4, 6.0, 15.5], [-0.4, 5.9, 14]), look: [-0.4, 4.6, 0.5], fov: 58 };
      sh = shake(t, ev(10), 0.2, 0.4);
      actors = (
        <>
          <Character look={PRINCIPAL} t={t} pos={P} rotY={-0.25} mood={p > 0.3 ? "shout" : "angry"} talk armsUp={lin(t, ev(10) - 0.2, ev(10)) * 0.7} />
          <BigDoor pos={[-3.2, 0, -1.5]} lock={lk} />
        </>
      );
      break;
    }
    case 14: {
      world = "office";
      cam = { pos: mix3(p, [0.3, 5.8, 15], [0.2, 5.7, 13.5]), look: [0, 5.3, 1], fov: 58 };
      actors = (
        <>
          <BigDoor pos={[0, 0, -2]} lock={1} />
          <Sign text="WINTER BREAK IN 60:00" pos={[0, 7.6, -1.5]} h={0.6} bg="#e0f2fe" />
          <Character look={ME} t={t} pos={[-2.4, 0, 3.5]} rotY={0.3} mood={t > ev(11) ? "cry" : "sad"} />
          <Kai pos={[2.4, 0, 3.5]} rotY={-0.3} t={t} mood={t > ev(11) ? "cry" : "sad"} />
        </>
      );
      break;
    }
    case 15: {
      world = "class";
      const push = Math.max(0, Math.sin((t - s) * 8)) * 0.3;
      cam = { pos: mix3(p, [6.5, 5.4, 4], [6.3, 5.3, 3]), look: [6.5, 4.2, -9], fov: 58 };
      sh = shake(t, ev(12), 0.12, 0.3);
      actors = (
        <>
          <Character look={ME} t={t} pos={[6.5, 0, -6.4 - push]} rotY={Math.PI} mood="angry" armsForward={1} />
          <Sign text="LOCKED" pos={[6.5, 7.4, -9.4]} h={0.8} bg="#ef4444" fg="#ffffff" scale={pop(t, ev(12))} />
        </>
      );
      break;
    }
    case 16: {
      world = "class";
      const P: V3 = [1.6, 0, 4];
      const h = headOf(P);
      cam = { pos: mix3(p, [-0.6, h[1] - 0.2, h[2] + 9], [-0.4, h[1] - 0.2, h[2] + 7.5]), look: [-0.4, h[1] - 0.6, h[2]], fov: 58 };
      actors = (
        <>
          <Kai pos={P} rotY={-0.4} t={t} mood={p > 0.5 ? "laugh" : "neutral"} red={p * 0.6} />
          <Character look={ME} t={t} pos={[-2.2, 0, 4]} rotY={0.5} mood="smug" armsForward={0.8} />
          <Feather pos={[0.6, h[1] - 0.3, h[2] + 1.2]} t={t} />
        </>
      );
      break;
    }
    case 17: {
      world = "cafe";
      const b = ev(13);
      const rise = lin(t, b, b + 0.3);
      cam = { pos: mix3(p, [0.3, 5.0, 12], [0.2, 4.8, 10.5]), look: [0, 3.4, 2], fov: 58 };
      actors = (
        <>
          <TrashCan pos={[0, 0, 2]} />
          {t > b && <Kai pos={[0, -2.6 + rise * 1.6, 2]} t={t} mood="sad" />}
          <Poof o={[0, 1.2, 2]} t={t} at={b - 0.05} />
        </>
      );
      break;
    }
    case 18: {
      world = "class";
      const b = ev(14);
      cam = { pos: mix3(p, [0.4, 5.6, 15], [0.3, 5.5, 13.5]), look: [0, 4.8, 4], fov: 58 };
      actors = (
        <>
          <Kai pos={[2.2, 0, 5]} rotY={-0.35} t={t} banana mood="smug" startle={lin(t, s, s + 0.4)} />
          <Poof o={[2.2, 0, 5]} t={t} at={s - 0.1} />
          <Character look={ME} t={t} pos={[-2.2, 0, 5]} rotY={0.35} mood={t > b - 0.2 ? "laugh" : "shock"} gaze={1} />
        </>
      );
      break;
    }
    case 19: {
      world = "library";
      const P: V3 = [1.8, 0, 3];
      cam = { pos: mix3(p, [0.3, 5.6, 15], [0.2, 5.4, 13]), look: [0, 4.4, 2], fov: 58 };
      actors = (
        <>
          <DustCloud t={t} c={[0, 0.5, 2]} n={90} spread={12} />
          <Character look={ME} t={t} pos={[-2.2, 0, 4]} rotY={0.4} mood="smug" armsUp={0.4} />
          <Kai pos={P} rotY={-0.3} t={t} mood={p > 0.6 ? "shock" : "sad"} red={p} sneeze={lin(t, e - 0.4, e - 0.1)} />
        </>
      );
      break;
    }
    case 20: {
      // montage inside one shot: gym, roof, office, gym
      const hits = [ev(15), ev(16), ev(17), ev(18)];
      const j = Math.max(0, hits.filter((x) => t > x).length - 1);
      const since = t - hits[j];
      world = (["gym", "school", "office", "gym"] as const)[j];
      const pos: V3 = j === 1 ? [1, 10.3, -12] : [0, 0, 2];
      cam = j === 1 ? { pos: [0, 11.5, 11], look: [1, 11.5, -12], fov: 58 } : { pos: [0.3, 5.2, 13], look: [0, 4, 1], fov: 58 };
      actors = (
        <>
          <Kai pos={pos} t={t} mood={j === 3 ? "cry" : "shock"} startle={lin(since, 0, 0.35)} purple={j === 3 ? 0.3 : 0} />
          <Poof o={pos} t={since} at={0} />
          {j === 2 && <Character look={PRINCIPAL} t={t} pos={[4, 0, 0]} rotY={-0.4} mood="angry" />}
        </>
      );
      break;
    }
    case 21: {
      world = "office";
      cam = { pos: mix3(p, [0.3, 4.2, 12], [0.2, 4, 10.5]), look: [0, 2.6, 0], fov: 58 };
      actors = (
        <>
          <BigDoor pos={[0, 0, -2.5]} />
          <Character look={ME} t={t} pos={[-1.8, -0.9, 0]} sit mood="sad" headTilt={0.2} />
          <Kai pos={[1.8, -0.9, 0]} t={t} sit mood="cry" />
        </>
      );
      break;
    }
    case 22: {
      world = "cafe";
      const g = lin(t, ev(19) - 0.2, ev(19) + 0.3);
      cam = { pos: mix3(p, [-6, 4.6, 3.8], [-6, 4.2, 2.2]), look: [-6, 3.1, -3], fov: 52 };
      actors = (
        <>
          {g > 0.1 && <pointLight position={[-6, 4.5, -1]} intensity={25 * g} distance={6} color="#fde68a" />}
          {[-8, -4].map((x) => (
            <mesh key={x} position={[x, 2.8, -3]}>
              <boxGeometry args={[1.6, 0.1, 1.1]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          ))}
        </>
      );
      break;
    }
    case 23: {
      world = "cafe";
      const P: V3 = [0, 0, 4];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.3, h[2] + 7.5], [0.2, h[1] + 0.3, h[2] + 6]), look: [0, h[1] + 0.1, h[2]], fov: 56 };
      actors = <Kai pos={P} t={t} mood={p > 0.5 ? "shock" : "scared"} talk />;
      break;
    }
    case 24: {
      world = "cafe";
      cam = { pos: mix3(p, [0.3, 5.4, 13], [0.2, 5.3, 11.5]), look: [0, 4, 3], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.5, 0, 4]} rotY={0.5} mood="smug" armsForward={0.7} />
          <Kai pos={[1.5, 0, 4]} rotY={-0.5} t={t} mood="scared" armsForward={0.6} />
        </>
      );
      break;
    }
    case 25: {
      world = "cafe";
      const P: V3 = [1.2, 0, 4];
      const h = headOf(P);
      const sk = Math.sin(t * 30) * 0.15;
      cam = { pos: mix3(p, [-0.6, h[1] + 0.2, h[2] + 8], [-0.4, h[1] + 0.1, h[2] + 6.5]), look: [-0.4, h[1] - 0.2, h[2]], fov: 56 };
      actors = (
        <>
          <Kai pos={P} rotY={-0.3} t={t} mood="scared" red={p * 0.7} />
          <Character look={ME} t={t} pos={[-2.4, 0, 4]} rotY={0.6} mood="smug" armsUp={0.7} />
          <Shaker pos={[0.6, h[1] + 0.8 + sk, h[2] + 1.1]} rot={[0, 0, Math.PI - 0.4]} scale={0.8} />
          <PepperDust t={t} from={[0.6, h[1] + 0.2, h[2] + 1.1]} />
        </>
      );
      break;
    }
    case 26: {
      world = "cafe";
      const b = ev(21);
      cam = { pos: mix3(p, [0.3, 5.6, 13], [0.2, 5.4, 11]), look: [0, 4.4, 3], fov: 58 };
      sh = shake(t, b, 0.35, 0.6);
      actors = (
        <>
          <Character look={ME} t={t} pos={t > b + 0.05 ? HIDDEN : [-1.6, 0, 4]} rotY={0.4} mood="scared" armsForward={0.7} />
          <Kai pos={[1.6, 0, 4]} rotY={-0.4} t={t} visible={t < b + 0.05} mood={t > b - 0.3 ? "shout" : "scared"} red={lin(t, s, s + 0.8)} purple={lin(t, s + 0.9, b - 0.4)} sneeze={lin(t, b - 0.25, b + 0.05)} />
          <Poof o={[0, 0, 4]} t={t} at={b} size={1.7} />
        </>
      );
      break;
    }
    case 27: {
      world = "cafe";
      cam = { pos: mix3(p, [0.3, 5.2, 12], [0.2, 5.0, 10]), look: [0, 3.8, 3], fov: 58 };
      actors = (
        <>
          <Shaker pos={[0.5, 0.3, 4.5]} rot={[0, t * 2, Math.PI / 2]} />
          {Array.from({ length: 6 }).map((_, i) => (
            <mesh key={i} position={[Math.cos(i) * 1.6, 2 + rnd(i) * 3 + (t - s) * 0.6, 4 + Math.sin(i) * 0.6]} scale={Math.max(0.05, 0.9 - (t - s) * 0.3)}>
              <sphereGeometry args={[0.9, 12, 8]} />
              <meshStandardMaterial color="#f1f5f9" transparent opacity={Math.max(0, 0.7 - (t - s) * 0.45)} depthWrite={false} />
            </mesh>
          ))}
        </>
      );
      break;
    }
    case 28: {
      world = "gate";
      const b = ev(23);
      cam = { pos: mix3(p, [0.4, 6.0, 18], [0.3, 5.8, 16]), look: [0, 4.6, 4], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={t < b ? HIDDEN : [-1.8, 0, 6.5]} rotY={0.2} mood="laugh" jump={t > b + 0.7} armsUp={lin(t, b + 0.4, b + 0.7)} />
          <Kai pos={[1.8, 0, 6.5]} rotY={-0.2} t={t} visible={t > b} mood="laugh" jump={t > b + 0.7} armsUp={lin(t, b + 0.4, b + 0.7)} />
          <Poof o={[0, 0, 6.5]} t={t} at={b - 0.1} size={1.6} />
        </>
      );
      break;
    }
    case 29: {
      world = "gate";
      cam = { pos: mix3(p, [0.4, 6.8, 20], [0.3, 6.5, 18]), look: [0, 4.8, 4], fov: 60 };
      actors = (
        <>
          <Kai pos={[0, 0, 6]} t={t} mood="laugh" armsUp={1} jump />
          {[[-4.5, 4.5], [4.5, 4.5], [-2.4, 2.5], [2.4, 2.5]].map(([x, z], i) => (
            <Character key={i} look={KIDS[i]} t={t} phase={i} pos={[x, 0, z]} rotY={-x * 0.06} mood={i % 2 ? "laugh" : "happy"} armsUp={0.6 + 0.4 * Math.abs(Math.sin(t * 5 + i))} />
          ))}
        </>
      );
      break;
    }
    case 30: {
      world = "gate";
      const P: V3 = [0, 0, 6];
      const h = headOf(P);
      const fall = lin(t, s, ev(24));
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] + 7], [0.2, h[1] + 0.2, h[2] + 4.8]), look: [0, h[1] + 0.2, h[2]], fov: 54 };
      actors = (
        <>
          <Kai pos={P} t={t} mood={t > ev(24) ? "shock" : "happy"} gaze={0} />
          <group position={[0.3 * (1 - fall) + Math.sin(t * 3) * 0.2 * (1 - fall), h[1] + 2.4 - fall * 2.6, h[2] + 0.85]} rotation={[0, 0, t]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
                <boxGeometry args={[0.5, 0.06, 0.03]} />
                <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
              </mesh>
            ))}
          </group>
        </>
      );
      break;
    }
    case 31: {
      world = "gate";
      const b = ev(25);
      cam = { pos: mix3(p, [0.4, 5.8, 15], [0.3, 5.6, 14]), look: [0, 4.6, 5], fov: 58 };
      sh = shake(t, b, 0.2, 0.4);
      actors = (
        <>
          <Character look={ME} t={t} pos={t < b ? [-1.8, 0, 6] : HIDDEN} rotY={0.3} mood="shock" flail={0.7} />
          <Kai pos={[1.8, 0, 6]} rotY={-0.3} t={t} visible={t < b} mood="shout" sneeze={lin(t, b - 0.25, b)} />
          <Poof o={[0, 0, 6]} t={t} at={b - 0.05} size={1.5} />
        </>
      );
      break;
    }
    case 32: {
      world = "beach";
      const b = ev(26);
      cam = { pos: mix3(p, [0.4, 5.6, 16], [0.3, 5.5, 14.5]), look: [0, 4.4, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={t > b ? [-2, 0, 5] : HIDDEN} rotY={0.3} mood={p > 0.5 ? "shock" : "neutral"} startle={lin(t, b, b + 0.4)} gaze={1} />
          <Kai pos={[2, 0, 5]} rotY={-0.3} t={t} visible={t > b} mood="laugh" armsUp={lin(t, b + 0.3, b + 0.6) * 0.8} />
          <Poof o={[0, 0, 5]} t={t} at={b - 0.05} size={1.5} />
        </>
      );
      break;
    }
    case 33: {
      world = "beach";
      cam = { pos: mix3(p, [0.4, 5.0, 14], [0.3, 4.9, 12.5]), look: [0, 3.6, 4], fov: 58 };
      actors = (
        <>
          <Kai pos={[1.8, -0.9, 4]} rotY={-0.3} t={t} sit mood="laugh" />
          <Character look={ME} t={t} pos={[-2.2, 0, 4.5]} rotY={0.35} mood="angry" gaze={1} />
        </>
      );
      break;
    }
    default: {
      world = "beach";
      const P: V3 = [1.6, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, 5.6, 14], [0.3, 5.5, 12.5]), look: [0, 4.4, 4], fov: 58 };
      actors = (
        <>
          <Kai pos={P} rotY={-0.3} t={t} mood="shock" red={p * 0.8} sneeze={lin(t, e - 0.3, e)} />
          <Character look={ME} t={t} pos={[-2.2, 0, 5]} rotY={0.35} mood="scared" flail={0.6} />
          <Feather pos={[1.1, h[1] - 0.2, h[2] + 1.0]} t={t} />
        </>
      );
    }
  }

  const sky = world === "beach" ? TROPIC : world === "gate" ? WINTER : world === "town" || world === "school" ? SKY : ROOM;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  const indoor = world !== "town" && world !== "school" && world !== "gate" && world !== "beach";
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      <HQLights warm={indoor} dim={world === "gate"} />
      {world === "town" && <TownHQ t={t} />}
      {world === "kitchen" && <Kitchen />}
      {world === "class" && <Classroom />}
      {world === "office" && <Office />}
      {world === "gym" && <Gym />}
      {world === "cafe" && (
        <>
          <Cafeteria />
          {k !== 26 && k !== 27 && <Shaker pos={[-6, 2.75, -2.6]} scale={1.2} />}
        </>
      )}
      {world === "library" && <Library />}
      {world === "school" && <School t={t} />}
      {world === "gate" && (
        <>
          <School t={t} gate />
          <Snow t={t} c={[0, 6]} />
        </>
      )}
      {world === "beach" && <Beach t={t} />}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze12 = t > ev(9) && t < end(12) + 0.1;
  const danger = t > at(13) && t < end(13) ? 0.06 + Math.max(0, Math.sin(t * 10)) * 0.12 : 0;
  const speed = interpolate(t, [at(20) - 0.1, at(20) + 0.1, end(20) - 0.2, end(20)], [0, 0.7, 0.7, 0], clamp);
  const outro = interpolate(t, [end(34) + 0.05, end(34) + 0.35], [0, 1], clamp);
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
      <ColorFlash t={t} at={ev(0)} color="#ffffff" peak={0.55} />
      <ColorFlash t={t} at={ev(8)} color="#ffffff" peak={0.7} dur={0.3} />
      <ColorFlash t={t} at={ev(10)} color="#ef4444" peak={0.4} dur={0.35} />
      <ColorFlash t={t} at={ev(19)} color="#fde68a" peak={0.5} dur={0.35} />
      <ColorFlash t={t} at={ev(21)} color="#ffffff" peak={0.85} dur={0.45} />
      <ImpactText t={t} at={ev(0)} text="ACHOO!" color="#a5f3fc" />
      <ImpactText t={t} at={ev(3)} text="NOBODY." color="#fde047" />
      <ImpactText t={t} at={ev(8)} text="ACHOO!!" color="#a5f3fc" />
      <FreezeLabel t={t} from={ev(9)} to={end(12) + 0.1} text="Kai, 1 second later:" />
      <ImpactText t={t} at={ev(10)} text="LOCKDOWN" color="#ef4444" />
      <ImpactText t={t} at={ev(12)} text="NOPE" color="#fca5a5" />
      <ImpactText t={t} at={ev(14)} text="BRUH" color="#fde047" />
      <ImpactText t={t} at={ev(19)} text="PEPPER!" color="#fde68a" />
      <ImpactText t={t} at={ev(21)} text="ACHOOO!!!" color="#a5f3fc" dur={1.3} />
      <ImpactText t={t} at={ev(23)} text="FREE!" color="#86efac" />
      <ImpactText t={t} at={ev(26)} text="ALOHA?!" color="#f9a8d4" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Where to next? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
