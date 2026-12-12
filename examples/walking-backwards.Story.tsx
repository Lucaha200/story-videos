import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Car, Character, Look, Mood, Room } from "./lib/three-parts";
import { DuskLights, HQLights, HouseHQ, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "walking-backwards" – in this town, walking backwards is illegal. Benny can only moonwalk; the mayor's dance battle. ~97 s, comedy. */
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
/** position of someone walking BACKWARDS: starts at p0 facing rotY, moves opposite to the facing direction */
const back = (p0: V3, rotY: number, d: number): V3 => [p0[0] - Math.sin(rotY) * d, p0[1], p0[2] - Math.cos(rotY) * d];
const fwd = (p0: V3, rotY: number, d: number): V3 => [p0[0] + Math.sin(rotY) * d, p0[1], p0[2] + Math.cos(rotY) * d];

const ME: Look = { skin: "#e0ac69", shirt: "#0ea5e9", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1f2937", "#4b5563"], hair: "#3b2a1a", hairStyle: "messy", seed: 141, face: "chill", acc: ["backpack"], accColor: "#f97316" };
const BENNY: Look = { skin: "#e0ac69", shirt: "#facc15", shirtStyle: "star", accent: "#ef4444", jeans: ["#1c2f55", "#4d6fa8"], hair: "#3b2a1a", hairStyle: "short", seed: 142, face: "cute", acc: ["cap"], accColor: "#ef4444" };
const PLUNK: Look = { skin: "#f1c27d", shirt: "#1e3a8a", shirtStyle: "plain", accent: "#facc15", jeans: ["#111827", "#1f2937"], hair: "#7c2d12", hairStyle: "short", seed: 143, face: "dot", acc: ["cap", "glasses"], accColor: "#1e3a8a", shoe: "#111" };
const MAYOR: Look = { skin: "#8d5524", shirt: "#7c3aed", shirtStyle: "plaid", accent: "#fde047", jeans: ["#2b2b30", "#55555c"], hair: "#e5e7eb", hairStyle: "short", seed: 144, face: "smirk", shoe: "#111" };
const GRANDPA: Look = { skin: "#f1c27d", shirt: "#a16207", shirtStyle: "plaid", accent: "#fef3c7", jeans: ["#57534e", "#78716c"], hair: "#d4d4d8", hairStyle: "bald", seed: 145, face: "classic", acc: ["glasses"] };
const MOM: Look = { skin: "#e0ac69", shirt: "#ec4899", shirtStyle: "plain", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#3b2a1a", hairStyle: "long", seed: 146, face: "freckles" };
const KIDS: Look[] = [
  { skin: "#c68642", shirt: "#22c55e", shirtStyle: "stripe", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#111", hairStyle: "long", seed: 151, face: "cute" },
  { skin: "#f1c27d", shirt: "#ef4444", shirtStyle: "hoodie", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#e0a040", hairStyle: "messy", seed: 152, face: "smirk", acc: ["headphones"], accColor: "#111" },
  { skin: "#5a3825", shirt: "#f97316", shirtStyle: "plain", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "short", seed: 153, face: "freckles" },
  { skin: "#e0ac69", shirt: "#a855f7", shirtStyle: "star", accent: "#fde047", jeans: ["#3a3a40", "#6a6a72"], hair: "#7c2d12", hairStyle: "long", seed: 154, face: "dot" },
  { skin: "#f1c27d", shirt: "#14b8a6", shirtStyle: "plaid", accent: "#134e4a", jeans: ["#22314f", "#58709c"], hair: "#d97706", hairStyle: "messy", seed: 155, face: "classic", acc: ["cap"], accColor: "#14b8a6" },
  { skin: "#8d5524", shirt: "#f43f5e", shirtStyle: "stripe", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#111", hairStyle: "short", seed: 156, face: "chill" },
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
const Sign: React.FC<{ text: string; pos: V3; h?: number; bg?: string; fg?: string; rotY?: number; rotZ?: number; scale?: number }> = ({ text, pos, h = 0.9, bg = "#ffffff", fg = "#111111", rotY = 0, rotZ = 0, scale = 1 }) => {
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
    <mesh position={pos} rotation={[0, rotY, rotZ]} renderOrder={5} scale={scale}>
      <planeGeometry args={[(h * W) / 200, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
};

/* ---------- set pieces ---------- */
/** a parking ticket: yellow slip with TICKET */
const Ticket: React.FC<{ pos: V3; scale?: number; rot?: V3 }> = ({ pos, scale = 1, rot = [0, 0, 0] }) => {
  const tex = useMemo(
    () =>
      textTex("ticket", 256, 360, (g) => {
        g.fillStyle = "#fef08a";
        g.fillRect(0, 0, 256, 360);
        g.fillStyle = "#b91c1c";
        g.fillRect(0, 0, 256, 90);
        g.fillStyle = "#fff";
        g.font = "900 54px 'DM Sans', sans-serif";
        g.textAlign = "center";
        g.fillText("TICKET", 128, 66);
        g.fillStyle = "#44403c";
        for (let i = 0; i < 6; i++) g.fillRect(30, 130 + i * 34, 196 - (i % 3) * 40, 10);
      }),
    [],
  );
  if (scale <= 0.01) return null;
  return (
    <mesh position={pos} rotation={rot} scale={scale} renderOrder={4}>
      <planeGeometry args={[0.9, 1.26]} />
      <meshBasicMaterial map={tex} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
};

/** police whistle in front of the mouth (attach to a head position) */
const Whistle: React.FC<{ head: V3; blow?: number }> = ({ head, blow = 0 }) => (
  <group position={[head[0] + 0.15, head[1] - 0.25, head[2] + 0.72]} scale={1 + blow * 0.15}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.13, 0.13, 0.45, 12]} />
      <meshStandardMaterial color="#d1d5db" metalness={0.8} roughness={0.2} />
    </mesh>
    {blow > 0.05 &&
      [0, 1, 2].map((i) => (
        <mesh key={i} position={[0.35 + i * 0.25, 0.1 + i * 0.12, 0.2]} rotation={[0, 0, 0.5]} scale={blow}>
          <torusGeometry args={[0.12 + i * 0.07, 0.025, 6, 16, Math.PI * 0.7]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      ))}
  </group>
);

const Camera: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh>
      <boxGeometry args={[0.8, 0.55, 0.4]} />
      <meshStandardMaterial color="#1f2937" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.18, 0.2, 0.3, 14]} />
      <meshStandardMaterial color="#111" metalness={0.5} />
    </mesh>
  </group>
);

const TopHat: React.FC<{ head: V3; tilt?: number }> = ({ head, tilt = 0 }) => (
  <group position={[head[0], head[1] + 0.85, head[2]]} rotation={[0, 0, tilt]}>
    <mesh castShadow>
      <cylinderGeometry args={[0.52, 0.52, 1.0, 24]} />
      <meshStandardMaterial color="#111" roughness={0.4} />
    </mesh>
    <mesh position={[0, -0.32, 0]}>
      <cylinderGeometry args={[0.54, 0.54, 0.2, 24]} />
      <meshStandardMaterial color="#7c3aed" />
    </mesh>
    <mesh position={[0, -0.5, 0]}>
      <cylinderGeometry args={[0.95, 0.95, 0.07, 28]} />
      <meshStandardMaterial color="#111" roughness={0.4} />
    </mesh>
  </group>
);

/** mayor: Character + top hat + gold sash */
const Mayor: React.FC<{ pos: V3; rotY?: number; t: number; mood?: Mood; talk?: boolean; walk?: boolean; armsUp?: number; wave?: number; flail?: number; startle?: number; pitch?: number; gaze?: number; hat?: boolean; sit?: boolean }> = ({ pos, rotY = 0, t, hat = true, pitch, ...rest }) => {
  const hy = rest.sit ? -0.95 : 0;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Character look={MAYOR} t={t} pos={[0, 0, 0]} pitch={pitch} {...rest} />
      {!pitch && (
        <group position={[0, hy, 0]}>
          {hat && <TopHat head={[0, 4.62, 0]} />}
          <mesh position={[0, 3.0, 0.56]} rotation={[0, 0, 0.75]}>
            <boxGeometry args={[0.35, 2.9, 0.04]} />
            <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** Officer Plunk with a badge and an optional whistle */
const Plunk: React.FC<{ pos: V3; rotY?: number; t: number; mood?: Mood; talk?: boolean; walk?: boolean; armsUp?: number; armsForward?: number; startle?: number; whistle?: number; gaze?: number; pitch?: number; headTilt?: number }> = ({ pos, rotY = 0, t, whistle, ...rest }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <Character look={PLUNK} t={t} pos={[0, 0, 0]} {...rest} />
    <mesh position={[-0.45, 3.45, 0.55]}>
      <cylinderGeometry args={[0.18, 0.18, 0.05, 6]} />
      <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.2} />
    </mesh>
    {whistle !== undefined && <Whistle head={[0, 4.62, 0]} blow={whistle} />}
  </group>
);

const Fountain: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos}>
    <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[4.2, 4.4, 1.2, 40, 1, true]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.7} side={THREE.DoubleSide} />
    </mesh>
    <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[4.2, 0.25, 10, 48]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
    </mesh>
    <mesh position={[0, 0.95, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[4.1, 40]} />
      <meshStandardMaterial color="#38bdf8" roughness={0.1} metalness={0.2} />
    </mesh>
    <mesh position={[0, 2.2, 0]} castShadow>
      <cylinderGeometry args={[0.4, 0.6, 2.6, 16]} />
      <meshStandardMaterial color="#e2e8f0" />
    </mesh>
    <mesh position={[0, 3.6, 0]} castShadow>
      <cylinderGeometry args={[1.5, 1.0, 0.4, 24]} />
      <meshStandardMaterial color="#e2e8f0" />
    </mesh>
    {Array.from({ length: 12 }).map((_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const q = (t * 1.2 + i * 0.37) % 1;
      const r = 0.3 + q * 2.4;
      return (
        <mesh key={i} position={[Math.cos(a) * r, 4.2 + Math.sin(q * Math.PI) * 1.2 - q * 2.6, Math.sin(a) * r]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshStandardMaterial color="#7dd3fc" transparent opacity={0.85} />
        </mesh>
      );
    })}
  </group>
);

const SplashDrops: React.FC<{ o: V3; t: number; at: number; size?: number }> = ({ o, t, at: t0, size = 1 }) => {
  const k = (t - t0) / 1.0;
  if (k < 0 || k > 1) return null;
  return (
    <group position={o} scale={size}>
      {Array.from({ length: 22 }).map((_, i) => {
        const a = (i / 22) * Math.PI * 2;
        const v = 2 + rnd(i) * 2.5;
        const r = k * v;
        const y = k * (5 + rnd(i + 3) * 3) - k * k * 8;
        return (
          <mesh key={i} position={[Math.cos(a) * r, Math.max(0, y) + 1, Math.sin(a) * r * 0.6 + 0.5]} scale={1 - k * 0.6}>
            <sphereGeometry args={[0.2, 8, 6]} />
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.9} />
          </mesh>
        );
      })}
    </group>
  );
};

const Mirror: React.FC<{ pos: V3; crack?: number }> = ({ pos, crack = 0 }) => {
  const tex = useMemo(
    () =>
      textTex("mirror", 256, 512, (g) => {
        const gr = g.createLinearGradient(0, 0, 256, 512);
        gr.addColorStop(0, "#e0f2fe");
        gr.addColorStop(0.5, "#bae6fd");
        gr.addColorStop(1, "#93c5fd");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 512);
        g.strokeStyle = "rgba(255,255,255,0.85)";
        g.lineWidth = 22;
        g.beginPath();
        g.moveTo(40, 200);
        g.lineTo(200, 40);
        g.stroke();
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(60, 280);
        g.lineTo(230, 110);
        g.stroke();
      }),
    [],
  );
  return (
    <group position={pos}>
      <mesh position={[0, 4, 0]} castShadow>
        <boxGeometry args={[4.6, 8, 0.3]} />
        <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 4, 0.17]}>
        <planeGeometry args={[4, 7.4]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {crack > 0.01 &&
        Array.from({ length: 7 }).map((_, i) => {
          const a = (i / 7) * Math.PI * 2 + 0.3;
          const l = (1.2 + rnd(i) * 1.6) * crack;
          return (
            <mesh key={i} position={[Math.cos(a) * l * 0.5, 4.6 + Math.sin(a) * l * 0.5, 0.19]} rotation={[0, 0, a]}>
              <planeGeometry args={[l, 0.07]} />
              <meshBasicMaterial color="#1e293b" />
            </mesh>
          );
        })}
    </group>
  );
};

const IceCreamTruck: React.FC<{ pos: V3; rotY?: number }> = ({ pos, rotY = 0 }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
      <boxGeometry args={[10, 5.2, 4.6]} />
      <meshStandardMaterial color="#fdf2f8" roughness={0.5} />
    </mesh>
    <mesh position={[0, 1.2, 0]}>
      <boxGeometry args={[10.1, 0.6, 4.7]} />
      <meshStandardMaterial color="#f472b6" />
    </mesh>
    <mesh position={[-0.6, 3.8, 2.32]}>
      <boxGeometry args={[4.4, 2.0, 0.05]} />
      <meshStandardMaterial color="#1e293b" />
    </mesh>
    <mesh position={[-0.6, 2.7, 2.6]}>
      <boxGeometry args={[4.6, 0.15, 0.6]} />
      <meshStandardMaterial color="#f9a8d4" />
    </mesh>
    {/* giant cone on the roof */}
    <mesh position={[2.8, 6.9, 0]} rotation={[Math.PI, 0, 0]} castShadow>
      <coneGeometry args={[0.8, 2.2, 16]} />
      <meshStandardMaterial color="#d97706" roughness={0.8} />
    </mesh>
    <mesh position={[2.8, 8.2, 0]} castShadow>
      <sphereGeometry args={[0.95, 18, 14]} />
      <meshStandardMaterial color="#f9a8d4" roughness={0.6} />
    </mesh>
    {[[-3.2, 2.35], [3.2, 2.35], [-3.2, -2.35], [3.2, -2.35]].map(([x, z], i) => (
      <mesh key={i} position={[x, 0.85, z]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 0.5, 18]} />
        <meshStandardMaterial color="#111" />
      </mesh>
    ))}
    <Sign text="ICE CREAM" pos={[-0.6, 5.5, 2.35]} h={0.8} bg="#f472b6" fg="#ffffff" />
  </group>
);

const Trophy: React.FC<{ pos: V3; scale?: number }> = ({ pos, scale = 1 }) =>
  scale <= 0.01 ? null : (
    <group position={pos} scale={scale}>
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[0.7, 0.4, 0.7]} />
        <meshStandardMaterial color="#44403c" />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.6, 8]} />
        <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.45, 0.2, 0.7, 16]} />
        <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  );

const Confetti: React.FC<{ t: number; from: number; c?: V3 }> = ({ t, from, c = [0, 0, 4] }) => {
  if (t < from) return null;
  const k = t - from;
  const cols = ["#f43f5e", "#facc15", "#22c55e", "#38bdf8", "#a855f7", "#ffffff"];
  return (
    <group>
      {Array.from({ length: 90 }).map((_, i) => {
        const x = c[0] + (rnd(i + 1) - 0.5) * 22;
        const y = 14 - ((rnd(i + 5) * 6 + k * (2 + rnd(i) * 1.5)) % 14);
        const z = c[2] + (rnd(i + 9) - 0.5) * 10;
        return (
          <mesh key={i} position={[x, y, z]} rotation={[k * 4 + i, k * 3 + i * 2, 0]}>
            <planeGeometry args={[0.32, 0.18]} />
            <meshBasicMaterial color={cols[i % cols.length]} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

const Sparkles: React.FC<{ t: number; c: V3; n?: number }> = ({ t, c, n = 14 }) => (
  <group>
    {Array.from({ length: n }).map((_, i) => {
      const q = (t * 0.8 + rnd(i)) % 1;
      return (
        <mesh key={i} position={[c[0] + (rnd(i + 2) - 0.5) * 4, c[1] + q * 4, c[2] + (rnd(i + 4) - 0.5) * 2]} rotation={[0, 0, t * 4 + i]} scale={Math.sin(q * Math.PI) * 0.25}>
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color={i % 2 ? "#fde047" : "#f0abfc"} toneMapped={false} />
        </mesh>
      );
    })}
  </group>
);

/* ---------- worlds ---------- */
const Home: React.FC = () => (
  <group>
    <Room w={26} d={20} h={10} wall="#fde68a" floor="#a7835c" />
    <mesh position={[-7, 1.6, -7]} castShadow>
      <boxGeometry args={[7, 3.2, 3]} />
      <meshStandardMaterial color="#2563eb" roughness={0.9} />
    </mesh>
    <mesh position={[-7, 3.6, -8.4]} castShadow>
      <boxGeometry args={[7, 2.4, 0.8]} />
      <meshStandardMaterial color="#1d4ed8" roughness={0.9} />
    </mesh>
    <Sign text="HOME SWEET HOME" pos={[5.5, 7.6, -9.6]} h={0.6} bg="#fff7ed" />
  </group>
);

const Hospital: React.FC = () => (
  <group>
    <mesh position={[0, 6, -10]} castShadow receiveShadow>
      <boxGeometry args={[24, 12, 8]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.8} />
    </mesh>
    <mesh position={[0, 2.4, -5.95]}>
      <boxGeometry args={[4.6, 4.8, 0.1]} />
      <meshStandardMaterial color="#7dd3fc" emissive="#7dd3fc" emissiveIntensity={0.2} />
    </mesh>
    {[-8, 8].map((x) =>
      [3.5, 8].map((y) => (
        <mesh key={`${x}${y}`} position={[x, y, -5.95]}>
          <boxGeometry args={[3, 2.2, 0.1]} />
          <meshStandardMaterial color="#bae6fd" />
        </mesh>
      )),
    )}
    <Sign text="HOSPITAL" pos={[0, 9.4, -5.85]} h={1.2} bg="#ef4444" fg="#ffffff" />
  </group>
);

/** stage in the town square at dusk; stage top at y=1.4, front edge z=2 */
const Stage: React.FC<{ t: number; lights?: number; sign?: boolean }> = ({ t, lights = 1, sign = true }) => (
  <group>
    <mesh position={[0, 0.7, -3]} castShadow receiveShadow>
      <boxGeometry args={[20, 1.4, 10]} />
      <meshStandardMaterial color="#44403c" roughness={0.7} />
    </mesh>
    <mesh position={[0, 1.41, -3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[19.6, 9.6]} />
      <meshStandardMaterial color="#78350f" roughness={0.5} />
    </mesh>
    <mesh position={[0, 7, -8]} receiveShadow>
      <boxGeometry args={[22, 12, 0.4]} />
      <meshStandardMaterial color="#9f1239" roughness={0.9} />
    </mesh>
    {Array.from({ length: 12 }).map((_, i) => (
      <mesh key={i} position={[-10 + i * 1.82, 7, -7.7]}>
        <boxGeometry args={[0.15, 12, 0.2]} />
        <meshStandardMaterial color="#881337" />
      </mesh>
    ))}
    {sign && <Sign text="DANCE BATTLE" pos={[0, 8.8, -7.6]} h={1.4} bg="#fde047" />}
    {Array.from({ length: 10 }).map((_, i) => (
      <mesh key={`b${i}`} position={[-9 + i * 2, 10.4, -7.5]}>
        <sphereGeometry args={[0.28, 10, 8]} />
        <meshBasicMaterial color={(i + Math.floor(t * 4)) % 2 ? "#fde047" : "#f472b6"} toneMapped={false} />
      </mesh>
    ))}
    <pointLight position={[0, 8, 2]} intensity={70 * lights} distance={26} color="#ffe6b0" />
    <pointLight position={[-6, 6, -1]} intensity={25 * lights} distance={14} color="#f0abfc" />
    <pointLight position={[6, 6, -1]} intensity={25 * lights} distance={14} color="#7dd3fc" />
  </group>
);

const Poster: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh position={[0, 0, -0.1]}>
      <boxGeometry args={[6.4, 7.4, 0.15]} />
      <meshStandardMaterial color="#1e1b4b" />
    </mesh>
    <Sign text="MAYOR'S" pos={[0, 2.5, 0.01]} h={0.9} bg="#1e1b4b" fg="#fde047" />
    <Sign text="DANCE" pos={[0, 1.2, 0.01]} h={1.3} bg="#f472b6" fg="#ffffff" />
    <Sign text="BATTLE" pos={[0, -0.2, 0.01]} h={1.3} bg="#f472b6" fg="#ffffff" />
    <Sign text="TONIGHT!" pos={[0, -1.7, 0.01]} h={0.9} bg="#fde047" />
    <Sign text="WIN: 1 WISH" pos={[0, -2.9, 0.01]} h={0.7} bg="#ffffff" />
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const DUSK = { top: "#3b2a6b", bottom: "#ff9a5a", fog: "#7a4a7a" };
const ROOM = { top: "#fde7c8", bottom: "#fde7c8", fog: "#fde7c8" };

/** crowd seen from behind (facing the stage at -z) */
const CrowdBack: React.FC<{ t: number; mood: Mood; hype?: number; z0?: number }> = ({ t, mood, hype = 0, z0 = 6 }) => (
  <>
    {[[-6.5, 0], [-2.2, 0.4], [2.2, 0], [6.5, 0.4], [-4.4, 3], [0, 3.2], [4.4, 3]].map(([x, dz], i) => (
      <Character key={i} look={KIDS[i % KIDS.length]} t={t} phase={i * 0.7} pos={[x, 0, z0 + dz]} rotY={Math.PI + x * 0.03} mood={mood} jump={hype > 0.5 && i % 2 === 0} armsUp={hype * (0.6 + 0.4 * Math.abs(Math.sin(t * 5 + i)))} />
    ))}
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
  let world: "town" | "home" | "hospital" | "square" | "stage" = "town";
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0: {
      // hook: Benny moonwalks right into the frame, whistle + big red sign
      const b = ev(0);
      const P = back([-2.6, 0, 5], -Math.PI / 2, Math.min(t, b) * 1.4);
      cam = { pos: mix3(p, [0.6, 5.8, 20], [0.4, 5.6, 17.5]), look: [0.6, 4.6, 4], fov: 58 };
      sh = shake(t, b, 0.18, 0.35);
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={-Math.PI / 2 + lin(t, b, b + 0.3) * Math.PI / 2} walk={t < b} mood={t > b ? "shock" : "happy"} startle={lin(t, b, b + 0.4)} />
          <Sign text="ILLEGAL" pos={[0, 8.6, 4]} h={1.3} bg="#ef4444" fg="#ffffff" scale={pop(t, b)} rotZ={-0.08} />
          <Plunk pos={[3.4, 0, 3]} rotY={-0.5} t={t} mood={t > b ? "angry" : "neutral"} whistle={t > b - 0.2 ? Math.abs(Math.sin(t * 20)) : 0} />
        </>
      );
      break;
    }
    case 1: {
      const b = ev(1);
      const carZ = -4 + lin(t, s, b - 0.2) * 5;
      cam = { pos: mix3(p, [6, 6.5, 17], [5, 6.2, 15]), look: [0, 2.6, 1], fov: 58 };
      actors = (
        <>
          <Car x={0} z={carZ} rotY={0} color="#22c55e" />
          <Ticket pos={[0, 3.9, carZ + 1.6]} rot={[-0.9, 0, 0.2]} scale={pop(t, b) * 1.4} />
          <Plunk pos={[4.4, 0, 3.5]} rotY={-0.9} t={t} mood={t > b ? "smug" : "angry"} armsForward={lin(t, b - 0.3, b)} />
        </>
      );
      break;
    }
    case 2: {
      const b = ev(2);
      const step = lin(t, s + 0.3, s + 1.3);
      const G = back([1.2, 0, 6], 0.3, step * 1.4);
      cam = { pos: mix3(p, [0.3, 5.6, 17], [0.2, 5.4, 15]), look: [0, 4.4, 4.5], fov: 58 };
      sh = shake(t, b, 0.2, 0.4);
      actors = (
        <>
          <Character look={GRANDPA} t={t} pos={G} rotY={0.3} walk={step > 0 && step < 1} mood={t > b ? "shock" : "happy"} armsForward={t < b ? 0.8 : 0} armsUp={lin(t, b, b + 0.3)} startle={lin(t, b, b + 0.4)} />
          {t < b && <Camera pos={[G[0] + 0.5, 4.2, G[2] + 1.6]} />}
          <Plunk pos={[-3.2, 0, 3]} rotY={0.6} t={t} mood={t > b ? "smug" : "angry"} whistle={t > b - 0.1 && t < b + 0.8 ? 1 : 0} />
          <Sign text="ARRESTED" pos={[0, 8.6, 3]} h={1.0} bg="#ef4444" fg="#ffffff" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 3: {
      const b = ev(3);
      const wig = Math.sin(t * 3) * 0.3;
      cam = { pos: mix3(p, [0, 15, 24], [0, 14, 21]), look: [0, 2.2, 2], fov: 58 };
      actors = (
        <>
          <Car x={-7.5} z={4} rotY={Math.PI / 2} color="#3b82f6" />
          <Car x={7.5} z={4} rotY={Math.PI / 2} color="#f59e0b" />
          <Car x={0.3 + wig} z={2.6 + Math.abs(wig) * 0.4} rotY={Math.PI / 2 + 0.25 + wig * 0.4} color="#ef4444" />
          <Sign text="DAY 3" pos={[0, 7.4, 3]} h={1.1} bg="#fde047" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 4: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      const b = ev(4);
      cam = { pos: mix3(p, [0.4, h[1] + 0.1, h[2] + 8.5], [0.3, h[1], h[2] + 6]), look: [0, h[1] - 0.2, h[2]], fov: 56 };
      actors = <Plunk pos={P} t={t} mood={t > b ? "angry" : "smug"} whistle={t > b - 0.1 ? Math.abs(Math.sin(t * 18)) : 0} gaze={0} />;
      break;
    }
    case 5: {
      cam = { pos: mix3(p, [0.4, 5.4, 15.5], [0.3, 5.2, 13.5]), look: [0, 4.2, 5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 5.5]} rotY={0.3} mood="neutral" gaze={1} />
          <Character look={BENNY} t={t} pos={[2.0, 0, 5.5]} rotY={-0.3} mood="happy" wave={lin(t, s + 0.3, s + 0.6)} />
        </>
      );
      break;
    }
    case 6: {
      const b = ev(5);
      const P = back([-3, 0, 5.5], -Math.PI / 2 + 0.25, (t - s) * 2.4);
      cam = { pos: mix3(p, [0.3, 5.6, 19], [0.8, 5.5, 17]), look: [0.5, 4.2, 5], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={-Math.PI / 2 + 0.25} walk mood="smug" />
          {t > b && <Sparkles t={t} c={[P[0], 0.2, P[2]]} />}
        </>
      );
      break;
    }
    case 7: {
      world = "hospital";
      // baby Benny leaves the hospital BACKWARDS: faces the door, moves towards the camera
      const P: V3 = [0.3, 0, -5.4];
      cam = { pos: mix3(p, [0.4, 6, 19], [0.3, 5.8, 17]), look: [0, 4.4, 0], fov: 58 };
      actors = (
        <>
          <group position={[P[0], 0, P[2] + (t - s) * 3.6]} scale={0.6}>
            <Character look={BENNY} t={t} pos={[0, 0, 0]} rotY={Math.PI} walk mood="happy" />
          </group>
          <Character look={MOM} t={t} pos={[-4.5, 0, 1]} rotY={0.4} mood="shock" gaze={1} armsUp={lin(t, s + 0.8, s + 1.1) * 0.6} />
        </>
      );
      break;
    }
    case 8: {
      const b = ev(6);
      const P: V3 = [0, 0, 5];
      const n = Math.min(43, Math.floor((t - s) * 30));
      cam = { pos: mix3(p, [0.3, 5.4, 14], [0.2, 5.3, 12.5]), look: [0, 4.4, 5], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} mood={t > b ? "smug" : "happy"} armsForward={0.9} />
          {Array.from({ length: Math.min(n, 16) }).map((_, i) => (
            <Ticket key={i} pos={[0, 2.6 + i * 0.06, 6.7 + i * 0.01]} rot={[-1.4, 0, rnd(i) - 0.5]} scale={1.1} />
          ))}
          <Sign text={`${n} TICKETS`} pos={[0, 8.2, 4.5]} h={0.9} bg="#fef08a" />
          <Sign text="AGE: 7" pos={[0, 7.0, 4.5]} h={0.8} bg="#ffffff" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 9: {
      const b = ev(7);
      const P = back([-2.2, 0, 6.4], -Math.PI / 2, Math.min(t - s, b - s) * 1.5);
      cam = { pos: mix3(p, [1, 6.4, 23], [0.8, 6.2, 21]), look: [1, 4.4, 3], fov: 60 };
      actors = (
        <>
          <IceCreamTruck pos={[1, 0, -1]} />
          <Character look={BENNY} t={t} pos={P} rotY={-Math.PI / 2 + lin(t, b, b + 0.3) * 1.2} walk={t < b} mood={t > b ? "scared" : "happy"} startle={lin(t, b, b + 0.4)} />
          <Plunk pos={[5.4, 0, 5.4]} rotY={-0.8} t={t} mood="angry" whistle={t > b - 0.1 ? Math.abs(Math.sin(t * 20)) : 0} />
        </>
      );
      break;
    }
    case 10: {
      const P: V3 = [0, 0, 4];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] + 7.5], [0.2, h[1] + 0.3, h[2] + 5.6]), look: [0, h[1] + 0.1, h[2]], fov: 56 };
      sh = shake(t, ev(8), 0.25, 0.5);
      actors = <Plunk pos={P} t={t} mood={p > 0.4 ? "shout" : "angry"} talk armsForward={lin(t, s + 0.8, s + 1.1) * 0.8} />;
      break;
    }
    case 11: {
      const ang = (t - s) * 2.6;
      const R = 2.2;
      const P: V3 = [Math.cos(ang) * R, 0, 4.5 + Math.sin(ang) * R];
      // moving counter-clockwise, facing the other way (backwards)
      const rot = Math.atan2(Math.sin(ang), -Math.cos(ang)) - Math.PI / 2;
      cam = { pos: mix3(p, [0.3, 6.4, 16], [0.2, 6.2, 14.5]), look: [0, 4.2, 4.5], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={rot} walk mood="cry" />
          {Array.from({ length: 8 }).map((_, i) => {
            const q = (t * 2 + i / 8) % 1;
            return (
              <mesh key={i} position={[P[0] + (i % 2 ? 0.7 : -0.7) * (1 + q), 4.6 + q * 0.8 - q * q * 3, P[2] + 0.6]}>
                <sphereGeometry args={[0.12, 8, 6]} />
                <meshStandardMaterial color="#38bdf8" />
              </mesh>
            );
          })}
        </>
      );
      break;
    }
    case 12: {
      world = "home";
      const P: V3 = [0, 0, 3];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.2, h[2] + 8], [0.2, h[1] + 0.1, h[2] + 5.6]), look: [0, h[1], h[2]], fov: 56 };
      actors = <Character look={ME} t={t} pos={P} mood={t > ev(10) ? "angry" : "sad"} talk headTilt={-0.05} />;
      break;
    }
    case 13: {
      world = "home";
      const b = ev(11);
      cam = { pos: mix3(p, [0.4, 5.0, 14], [0.3, 4.8, 12.5]), look: [0, 3.6, 3], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={[1.8, 0, 3.5]} rotY={-0.4} mood={t > b ? "shock" : "neutral"} />
          <Character look={ME} t={t} pos={[-1.8, 0, 3.5]} rotY={0.6} mood="smug" armsForward={0.8} pitch={0.35} />
          <Sign text="PLAN A" pos={[0, 8.2, 3]} h={1.0} bg="#fde047" scale={pop(t, s + 0.15)} />
          {[1.3, 2.3].map((x) => (
            <Sign key={x} text="<<" pos={[x, 0.6, 4.8]} h={0.5} bg="#ffffff" scale={pop(t, b)} />
          ))}
        </>
      );
      break;
    }
    case 14: {
      world = "square";
      // he faces away and moves towards the camera: looks like walking forward
      const P = back([0.6, 0, 1], Math.PI, (t - s) * 1.6);
      cam = { pos: mix3(p, [0.3, 5.6, 16], [0.2, 5.4, 14]), look: [0, 4.2, 3], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={Math.PI} walk mood="happy" />
          <Character look={ME} t={t} pos={[-4.4, 0, 4]} rotY={0.5} mood="laugh" armsUp={lin(t, s + 0.4, s + 0.7)} jump={p > 0.5} />
        </>
      );
      break;
    }
    case 15: {
      world = "square";
      const b = ev(12);
      const go = lin(t, s, b - 0.15);
      const fall = lin(t, b - 0.15, b + 0.15);
      const P: V3 = [0, 1.6 * Math.sin(fall * Math.PI) - fall * 0.9, -6 + 6 * (1 - go)];
      cam = { pos: mix3(p, [0.3, 6.6, 12], [0.2, 6.4, 10.5]), look: [0, 3.2, -6], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={Math.PI} walk={t < b - 0.15} mood={t > b - 0.15 ? "shock" : "happy"} pitch={-fall * 0.9} flail={fall} />
          <SplashDrops o={[0, 0.5, -6.5]} t={t} at={b} />
        </>
      );
      break;
    }
    case 16: {
      world = "square";
      cam = { pos: mix3(p, [0.4, 5.6, 17], [0.3, 5.4, 15]), look: [0, 4.4, 3], fov: 58 };
      actors = (
        <>
          <Mirror pos={[1.8, 0, 0]} />
          <Character look={BENNY} t={t} pos={[1.8, 0, 2.5]} rotY={0} mood="shock" headTilt={0.1} gaze={0} />
          <Character look={ME} t={t} pos={[-3, 0, 4]} rotY={0.5} mood="smug" talk armsForward={lin(t, s + 0.3, s + 0.6) * 0.7} />
          <Sign text="PLAN B" pos={[-3, 7.8, 3.5]} h={0.9} bg="#fde047" scale={pop(t, s + 0.15)} />
        </>
      );
      break;
    }
    case 17: {
      world = "square";
      const b = ev(13);
      const P = fwd([-0.2, 0, 7], Math.PI, Math.min(t - s, b - s) * 3.2);
      cam = { pos: mix3(p, [6.5, 5.6, 11], [6, 5.4, 9.5]), look: [0, 4.2, 1.5], fov: 58 };
      sh = shake(t, b, 0.2, 0.4);
      const nT = Math.max(0, Math.min(10, Math.floor((t - ev(14) + 0.6) * 16)));
      actors = (
        <>
          <Mirror pos={[0, 0, 0]} crack={lin(t, b, b + 0.2)} />
          <Plunk pos={[P[0], 0, Math.max(0.9, P[2])]} rotY={Math.PI} t={t} walk={t < b} mood={t > b ? "shock" : "angry"} pitch={t > b ? -0.15 * Math.sin(lin(t, b, b + 0.4) * Math.PI) : 0} />
          <Character look={ME} t={t} pos={[-4.2, 0, 3.5]} rotY={0.6} mood={t > ev(14) - 0.3 ? "cry" : "shock"} armsForward={nT > 0 ? 0.9 : 0} />
          {Array.from({ length: nT }).map((_, i) => (
            <Ticket key={i} pos={[-3.6 + (rnd(i) - 0.5) * 0.4, 3.4 + i * 0.14, 5.2]} rot={[-1.3, 0.6, rnd(i + 2) - 0.5]} />
          ))}
        </>
      );
      break;
    }
    case 18: {
      world = "square";
      const P: V3 = [-4 + (t - s) * 2.4, 0, 4];
      cam = { pos: mix3(p, [0.3, 7.6, 22], [0.8, 7.4, 20]), look: [0, 6.6, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={Math.PI / 2 - 0.3} walk mood="happy" armsUp={1} />
          <Character look={BENNY} t={t} pos={[P[0], 5.4, P[2]]} rotY={Math.PI / 2 - 0.3} sit mood="laugh" wave={0.8} />
          <Sign text="PLAN C" pos={[0, 11.4, 3]} h={0.9} bg="#fde047" scale={pop(t, s + 0.15)} />
        </>
      );
      break;
    }
    case 19: {
      world = "square";
      const b = ev(15);
      const fall = lin(t, s + 0.4, b);
      cam = { pos: mix3(p, [11, 5.0, 10], [10, 4.6, 9]), look: [0, 2.6, 5], fov: 58 };
      sh = shake(t, b, 0.15, 0.3);
      actors = (
        <>
          <group position={[0, 0.8 * fall, 4]} rotation={[-fall * 1.45, 0, 0]}>
            <Character look={ME} t={t} pos={[0, 0, 0]} mood={t > b ? "cry" : "scared"} armsUp={1 - fall * 0.6} />
          </group>
          <Character look={BENNY} t={t} pos={[0, 2.2 + 3.2 * (1 - fall), 4 - fall * 1.6]} sit mood={t > b ? "smug" : "shock"} />
          <Sign text="4:00" pos={[3.6, 7.0, 3]} h={0.9} bg="#ffffff" scale={pop(t, s + 0.2)} />
        </>
      );
      break;
    }
    case 20: {
      world = "town";
      const b = ev(16);
      cam = { pos: mix3(p, [0.3, 6, 13], [0.2, 6.0, 8]), look: [0, 5.8, -2], fov: 58 };
      actors = (
        <>
          <mesh position={[0, 3, -3.2]} castShadow>
            <boxGeometry args={[8, 9, 0.6]} />
            <meshStandardMaterial color="#b45309" roughness={0.85} />
          </mesh>
          <Poster pos={[0, 6, -2.8]} />
          <Character look={ME} t={t} pos={[-2.4, 0, 2.5]} rotY={Math.PI - 0.2} mood={t > b ? "shock" : "sad"} startle={lin(t, b, b + 0.4)} />
          <Character look={BENNY} t={t} pos={[2.4, 0, 2.5]} rotY={Math.PI + 0.2} mood="happy" />
        </>
      );
      break;
    }
    case 21: {
      world = "home";
      const P: V3 = [0, 0, 3];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.6, h[2] + 9], [0.2, h[1] + 0.5, h[2] + 7]), look: [0, h[1] + 0.6, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} mood="happy" gaze={0} armsUp={lin(t, s + 0.6, s + 0.9) * 0.7} />
          <Sign text="1 WISH" pos={[0, h[1] + 2.0, h[2]]} h={0.8} bg="#fde047" scale={pop(t, s + 0.3)} />
          <Sparkles t={t} c={[0, h[1] + 0.8, h[2]]} n={10} />
        </>
      );
      break;
    }
    case 22: {
      world = "stage";
      cam = { pos: mix3(p, [0.4, 6.2, 11], [0.3, 6.0, 9]), look: [0, 5.2, -1.5], fov: 58 };
      actors = (
        <>
          <Mayor pos={[0, 1.4, -2]} t={t} mood="smug" wave={0.7} />
          {Array.from({ length: 11 }).map((_, i) => (
            <Trophy key={i} pos={[-6.5 + (i % 6) * 2.6 - (i >= 6 ? -1.3 : 0), 1.4, i >= 6 ? 0.6 : -4.5]} scale={pop(t, s + 0.15 + i * 0.12)} />
          ))}
          <Sign text="11x CHAMP" pos={[0, 8.4, -1.5]} h={0.9} bg="#fde047" scale={pop(t, s + 0.3)} />
        </>
      );
      break;
    }
    case 23: {
      world = "stage";
      const sw = Math.sin((t - s) * 7);
      cam = { pos: mix3(p, [0.4, 5.6, 12], [0.3, 5.4, 10.5]), look: [0, 4.8, -1], fov: 58 };
      actors = <Mayor pos={[sw * 0.6, 1.4, -1.5 + Math.abs(sw) * 0.5]} rotY={sw * 0.3} t={t} walk mood={t > ev(17) ? "laugh" : "smug"} armsUp={0.5 + 0.5 * Math.abs(sw)} />;
      break;
    }
    case 24: {
      world = "stage";
      cam = { pos: mix3(p, [0.3, 7.2, 19], [0.2, 7.0, 17]), look: [0, 4.4, -2], fov: 60 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={[0, 1.4, -2]} mood="neutral" walk={t < s + 0.8} />
          <CrowdBack t={t} mood="shock" z0={6.5} />
        </>
      );
      break;
    }
    case 25: {
      world = "stage";
      const P: V3 = [0, 0, 6];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, h[1] + 0.4, h[2] + 7.5], [0.3, h[1] + 0.3, h[2] + 5.8]), look: [0.2, h[1] + 0.4, h[2]], fov: 56 };
      actors = <Plunk pos={P} rotY={-0.3} t={t} mood={p > 0.5 ? "angry" : "smug"} whistle={0} armsForward={lin(t, s + 0.4, s + 0.8) * 0.5} />;
      break;
    }
    case 26: {
      world = "stage";
      const P = back([-5, 1.4, -1.5], -Math.PI / 2, (t - s) * 3.6);
      cam = { pos: mix3(p, [-2, 5.6, 12], [2, 5.4, 11]), look: [P[0] * 0.6, 4.4, -1.5], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={-Math.PI / 2 + 0.2} walk mood="smug" />
          <Sparkles t={t} c={[P[0], 1.4, P[2]]} n={18} />
        </>
      );
      break;
    }
    case 27: {
      world = "stage";
      cam = { pos: mix3(p, [0.3, 7.5, 21], [0.2, 7.3, 20]), look: [0, 4.4, -1], fov: 60 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={[4.5, 1.4, -1.5]} rotY={-0.2} mood="neutral" />
          <CrowdBack t={0} mood="shock" z0={6.5} />
        </>
      );
      break;
    }
    case 28: {
      world = "stage";
      const b = ev(20);
      cam = { pos: mix3(p, [0.3, 7.4, 20], [0.2, 7.2, 17]), look: [0, 4.6, -1], fov: 60 };
      sh = shake(t, b, 0.25, 0.5);
      actors = (
        <>
          <Character look={BENNY} t={t} pos={[0, 1.4, -1.5]} mood="laugh" armsUp={lin(t, b, b + 0.3)} jump={t > b + 0.3} />
          <CrowdBack t={t} mood="laugh" hype={lin(t, b - 0.1, b + 0.2)} z0={6.5} />
          <Confetti t={t} from={b} c={[0, 0, 2]} />
        </>
      );
      break;
    }
    case 29: {
      world = "stage";
      const b = ev(21);
      const go = lin(t, s, b - 0.35);
      const fall = lin(t, b - 0.35, b);
      const P = back([3, 1.4, -0.2], 0, go * 2.6);
      const pos: V3 = [P[0], 1.4 + Math.sin(fall * Math.PI) * 1.2 - fall * 1.8, P[2] + fall * 4.2];
      cam = { pos: mix3(p, [-8, 6.4, 16], [-7, 6.2, 15]), look: [2, 3.2, 3], fov: 58 };
      actors = (
        <>
          {t < b + 0.1 && <Mayor pos={pos} rotY={Math.PI} t={t} walk={t < b - 0.35} mood={fall > 0 ? "shock" : "smug"} flail={fall} />}
          {t > b && <Mayor pos={[3, -1.0, 5.2]} rotY={-0.5} t={t} mood="cry" hat={false} />}
          <Fountain pos={[3, 0, 5.2]} t={t} />
          <SplashDrops o={[3, 0.2, 5.2]} t={t} at={b} />
          <TopHat head={[3 + lin(t, b, b + 1) * 2, 2 + Math.sin(lin(t, b, b + 1) * Math.PI) * 4, 5.2]} tilt={t * 4} />
        </>
      );
      break;
    }
    case 30: {
      world = "stage";
      const b = ev(22);
      cam = { pos: mix3(p, [0.3, 6.0, 12], [0.2, 5.8, 10]), look: [0, 5.2, -1], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={[0, 1.4, -1]} mood="laugh" armsForward={0.75} />
          <Trophy pos={[0, 3.3, 1.0]} scale={1.3} />
          <Sign text="BACKWARDS = LEGAL" pos={[0, 7.9, -1]} h={0.8} bg="#86efac" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 31: {
      world = "stage";
      const P: V3 = [0, 0, 4];
      const h = headOf(P);
      const nod = Math.sin((t - s) * 14) * 0.18;
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] + 7.5], [0.2, h[1] + 0.3, h[2] + 5.8]), look: [0, h[1] + 0.1, h[2]], fov: 56 };
      actors = (
        <>
          <Mayor pos={P} t={t} mood="happy" hat={false} pitch={nod} />
          {Array.from({ length: 8 }).map((_, i) => (
            <mesh key={i} position={[(rnd(i) - 0.5) * 2, h[1] + 1 - ((t * 2 + rnd(i + 3)) % 1) * 4, h[2] + 0.4]}>
              <sphereGeometry args={[0.1, 8, 6]} />
              <meshStandardMaterial color="#7dd3fc" />
            </mesh>
          ))}
          <Sign text="YES" pos={[1.3, h[1] + 0.9, h[2] + 0.6]} h={0.9} bg="#86efac" scale={pop(t, s + 0.4)} />
        </>
      );
      break;
    }
    case 32: {
      world = "town";
      cam = { pos: mix3(p, [0.4, 8.0, 28], [0.3, 7.6, 25]), look: [0, 4.2, 3], fov: 60 };
      const walkers: [number, number, number][] = [[-6, 7, -Math.PI / 2], [6, 5, Math.PI / 2], [-2, 3.5, Math.PI / 2], [3, 8, -Math.PI / 2]];
      actors = (
        <>
          {walkers.map(([x, z, r], i) => (
            <Character key={i} look={i === 0 ? GRANDPA : KIDS[i]} t={t} phase={i} pos={back([x, 0, z], r, (t - s) * 1.6)} rotY={r} walk mood={i % 2 ? "happy" : "laugh"} />
          ))}
          <Car x={4 - (t - s) * 2} z={-1} rotY={-Math.PI / 2} color="#22c55e" />
        </>
      );
      break;
    }
    case 33: {
      world = "town";
      const b = ev(23);
      cam = { pos: mix3(p, [0.4, 6.0, 19.5], [0.3, 5.8, 17.5]), look: [0, 4.4, 4.5], fov: 58 };
      const F = fwd([-4.5, 0, 5], Math.PI / 2, Math.min(t - s, b - s) * 1.6);
      actors = (
        <>
          <Character look={KIDS[2]} t={t} pos={F} rotY={Math.PI / 2 + (t > b ? 0.9 : 0)} walk={t < b} mood={t > b ? "shock" : "happy"} startle={lin(t, b, b + 0.4)} />
          <Plunk pos={[2.6, 0, 5]} rotY={-0.9} t={t} mood="smug" whistle={t > b - 0.1 && t < b + 0.9 ? 1 : 0} armsForward={lin(t, b, b + 0.3) * 0.8} />
          <Ticket pos={[1.0, 3.4, 6]} rot={[0, -0.5, 0.1]} scale={pop(t, b + 0.2) * 1.3} />
        </>
      );
      break;
    }
    case 34: {
      world = "town";
      const P = fwd([0, 0, 2], 0, (t - s) * 1.4);
      cam = { pos: mix3(p, [0.3, 5.4, 15], [0.3, 5.3, 14]), look: [0, 4.4, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} walk={p < 0.7} mood={p > 0.6 ? "shock" : "happy"} startle={lin(p, 0.6, 0.8)} />
          <Plunk pos={[3.6, 0, P[2] - 2]} rotY={-0.5} t={t} mood="smug" whistle={p > 0.6 ? Math.abs(Math.sin(t * 20)) : 0} />
        </>
      );
      break;
    }
    case 35: {
      world = "town";
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] - 0.3, h[2] + 8.5], [0.2, h[1] - 0.3, h[2] + 6.5]), look: [0, h[1] - 0.7, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} mood={p < 0.3 ? "cry" : "angry"} talk armsForward={0.8} />
          <Ticket pos={[0, h[1] - 1.6, h[2] + 1.5]} rot={[-0.2, 0, 0.1]} scale={1.3} />
        </>
      );
      break;
    }
    default: {
      world = "town";
      const P = back([-3, 0, 5], -Math.PI / 2, (t - s) * 1.4);
      cam = { pos: mix3(p, [0.4, 5.8, 19], [0.3, 5.6, 17]), look: [0, 4.4, 5], fov: 58 };
      actors = (
        <>
          <Character look={BENNY} t={t} pos={P} rotY={-Math.PI / 2 + 0.3} walk mood="smug" />
          <Character look={ME} t={t} pos={[3.2, 0, 4.5]} rotY={-0.5} mood="angry" gaze={-1} />
        </>
      );
    }
  }

  const dusk = world === "stage";
  const sky = dusk ? DUSK : world === "home" ? ROOM : SKY;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      {dusk ? <DuskLights k={0.8} /> : <HQLights warm={world === "home"} />}
      {(world === "town" || world === "hospital") && <TownHQ t={t} />}
      {world === "hospital" && <Hospital />}
      {world === "home" && <Home />}
      {world === "square" && (
        <>
          <TownHQ t={t} />
          {k !== 17 && <Fountain pos={[0, 0, -7]} t={t} />}
          <HouseHQ x={14} z={-3} wall="#c4b5fd" roof="#4f9d48" seed={11} rotY={-Math.PI / 2} />
        </>
      )}
      {dusk && (
        <>
          <TownHQ t={t} sky={false} />
          <Stage t={t} sign={![22, 23, 25, 30, 31].includes(k)} />
        </>
      )}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze11 = t > ev(9) && t < end(11) + 0.1;
  const danger = t > at(10) && t < end(10) ? 0.06 + Math.max(0, Math.sin(t * 10)) * 0.12 : 0;
  const speed = interpolate(t, [at(26) - 0.1, at(26) + 0.15, end(26) - 0.2, end(26)], [0, 0.6, 0.6, 0], clamp);
  const outro = interpolate(t, [end(36) + 0.05, end(36) + 0.35], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze11) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={Math.min(1, speed)} />
      <ColorFlash t={t} at={ev(0)} color="#ef4444" peak={0.35} />
      <ColorFlash t={t} at={ev(8)} color="#ef4444" peak={0.4} dur={0.35} />
      <ColorFlash t={t} at={ev(16)} color="#fde68a" peak={0.5} dur={0.35} />
      <ColorFlash t={t} at={ev(20)} color="#ffffff" peak={0.75} dur={0.4} />
      <ImpactText t={t} at={ev(0)} text="ILLEGAL!" color="#fca5a5" />
      <ImpactText t={t} at={ev(2)} text="BUSTED" color="#fde047" />
      <ImpactText t={t} at={ev(8)} text="3RD STRIKE" color="#ef4444" />
      <FreezeLabel t={t} from={ev(9)} to={end(11) + 0.1} text="Benny, emotionally:" />
      <ImpactText t={t} at={ev(12)} text="SPLASH" color="#7dd3fc" />
      <ImpactText t={t} at={ev(14)} text="BRUH" color="#fde047" />
      <ImpactText t={t} at={ev(20)} text="LEGEND!" color="#86efac" dur={1.3} />
      <ImpactText t={t} at={ev(24)} text="FORWARDS?!" color="#fca5a5" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Which rule next? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
