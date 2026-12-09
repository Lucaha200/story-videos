import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Car, Character, Desk, Look, Mood, Room } from "./lib/three-parts";
import { HQLights, TownHQ, TreeHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";
import { grass, rep } from "./lib/textures";

/* Story: "wrist-death" – you're born with your soulmate's name on your wrist. Mine says DEATH. ~99 s, comedy. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];
const lin = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], clamp);
/** head centre of a full-size Character standing at p */
const headOf = (p: V3): V3 => [p[0], p[1] + 4.62, p[2]];

const ME: Look = { skin: "#e0ac69", shirt: "#10b981", shirtStyle: "star", accent: "#fef08a", jeans: ["#1f2937", "#4b5563"], hair: "#8a3b12", hairStyle: "messy", seed: 63, face: "freckles" };
const KOFI: Look = { skin: "#5a3825", shirt: "#f59e0b", shirtStyle: "plaid", accent: "#7c2d12", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111111", hairStyle: "short", seed: 72, face: "dot", acc: ["glasses", "backpack"], accColor: "#1d4ed8" };
const MOM: Look = { skin: "#e0ac69", shirt: "#e11d48", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#8a3b12", hairStyle: "long", seed: 31, face: "cute" };
const STEVE: Look = { skin: "#f1c27d", shirt: "#475569", shirtStyle: "plaid", accent: "#cbd5e1", jeans: ["#22314f", "#58709c"], hair: "#3b2a1a", hairStyle: "short", seed: 32, face: "classic", acc: ["glasses"] };
const NEIGH: Look = { skin: "#c68642", shirt: "#fde047", shirtStyle: "stripe", accent: "#1e3a8a", jeans: ["#3a3a40", "#6a6a72"], hair: "#111111", hairStyle: "bald", seed: 33, face: "chill" };
const PIZZA: Look = { skin: "#f1c27d", shirt: "#dc2626", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#3b2a1a", hairStyle: "short", seed: 34, face: "smirk", acc: ["cap"], accColor: "#ffffff" };
const GRANDPA: Look = { skin: "#f1c27d", shirt: "#78716c", shirtStyle: "plaid", accent: "#d6d3d1", jeans: ["#3d3a2a", "#5d5a40"], hair: "#e5e7eb", hairStyle: "short", seed: 35, face: "classic", acc: ["glasses"] };
const GRANDMA: Look = { skin: "#f1c27d", shirt: "#f9a8d4", shirtStyle: "plain", accent: "#ffffff", jeans: ["#4c1d95", "#6d28d9"], hair: "#e5e7eb", hairStyle: "long", seed: 36, face: "cute", acc: ["glasses"] };
const TEACH: Look = { skin: "#8d5524", shirt: "#0f766e", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#111111", hairStyle: "long", seed: 38, face: "smirk", acc: ["glasses"] };
const KIDS: Look[] = [
  { skin: "#f1c27d", shirt: "#6366f1", shirtStyle: "hoodie", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#e0a040", hairStyle: "messy", seed: 41, face: "cute" },
  { skin: "#8d5524", shirt: "#ec4899", shirtStyle: "plain", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#111", hairStyle: "long", seed: 42, face: "classic" },
  { skin: "#c68642", shirt: "#84cc16", shirtStyle: "stripe", accent: "#14532d", jeans: ["#1c2f55", "#4d6fa8"], hair: "#3b2a1a", hairStyle: "short", seed: 43, face: "chill", acc: ["cap"], accColor: "#f97316" },
  { skin: "#f1c27d", shirt: "#0ea5e9", shirtStyle: "plaid", accent: "#e0f2fe", jeans: ["#3a3a40", "#6a6a72"], hair: "#b45309", hairStyle: "short", seed: 44, face: "smirk", acc: ["headphones"], accColor: "#ef4444" },
];
const BCOL = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];

/* ---------- canvas text textures ---------- */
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

/** a flat sign / speech plate with text, always facing +z (rotate the group to aim it) */
const Sign: React.FC<{ text: string; pos: V3; h?: number; bg?: string; fg?: string; rotY?: number; tail?: boolean }> = ({ text, pos, h = 0.9, bg = "#ffffff", fg = "#111111", rotY = 0, tail }) => {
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
  return (
    <mesh position={pos} rotation={[0, rotY, 0]} renderOrder={5}>
      <planeGeometry args={[(h * W) / 200, h]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
};

/* ---------- set pieces ---------- */
/** close-up of a forearm with the name written on it; glow 0..1 makes the name shine gold */
const Wrist: React.FC<{ pos: V3; text: string; glow?: number; skin?: string; sleeve?: string; t: number }> = ({ pos, text, glow = 0, skin = ME.skin, sleeve = ME.shirt, t }) => {
  const ink = useMemo(
    () =>
      textTex(`ink|${text}`, 1024, 300, (g) => {
        g.clearRect(0, 0, 1024, 300);
        g.save();
        g.translate(512, 160);
        g.rotate(-0.04);
        g.font = "italic 900 210px 'DM Sans', serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#1a1030";
        g.fillText(text, 0, 0);
        g.restore();
      }),
    [text],
  );
  const shine = useMemo(
    () =>
      textTex(`shine|${text}`, 1024, 300, (g) => {
        g.clearRect(0, 0, 1024, 300);
        g.save();
        g.translate(512, 160);
        g.rotate(-0.04);
        g.font = "italic 900 210px 'DM Sans', serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.shadowColor = "#ffd54a";
        g.shadowBlur = 50;
        g.fillStyle = "#fff6c2";
        g.fillText(text, 0, 0);
        g.fillText(text, 0, 0);
        g.restore();
      }),
    [text],
  );
  const pulse = glow * (0.85 + Math.sin(t * 9) * 0.15);
  return (
    <group position={pos} rotation={[0.85, 0, 0.28]} scale={0.5}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[5.6, 1.25, 1.3]} />
        <meshStandardMaterial color={skin} roughness={0.6} />
      </mesh>
      <mesh position={[3.1, 0.05, 0]} castShadow>
        <boxGeometry args={[1.2, 1.45, 1.55]} />
        <meshStandardMaterial color={skin} roughness={0.6} />
      </mesh>
      <mesh position={[-3.6, 0, 0]} castShadow>
        <boxGeometry args={[2.2, 1.7, 1.75]} />
        <meshStandardMaterial color={sleeve} roughness={0.85} />
      </mesh>
      <mesh position={[0.2, 0.632, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 1.29]} />
        <meshBasicMaterial map={ink} transparent opacity={1 - glow * 0.7} />
      </mesh>
      {glow > 0 && (
        <>
          <mesh position={[0.2, 0.64, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.4, 1.29]} />
            <meshBasicMaterial map={shine} transparent opacity={pulse} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight position={[0.2, 1.6, 0]} color="#ffd54a" intensity={30 * glow} distance={8} />
        </>
      )}
    </group>
  );
};

/** tiny blocky chihuahua (or cat). wag 0..1, paw lifts the front right leg, hop bounces */
const Pet: React.FC<{ pos: V3; rotY?: number; t: number; wag?: number; paw?: number; hop?: boolean; kind?: "dog" | "cat"; scale?: number; tag?: boolean; walk?: boolean }> = ({
  pos, rotY = 0, t, wag = 0, paw = 0, hop, kind = "dog", scale = 1, tag, walk,
}) => {
  const fur = kind === "dog" ? "#d9a066" : "#f08c2e";
  const tagTex = useMemo(
    () =>
      textTex("tag", 256, 256, (g) => {
        g.fillStyle = "#f5c542";
        g.beginPath();
        g.arc(128, 128, 124, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#a16207";
        g.lineWidth = 10;
        g.stroke();
        g.fillStyle = "#3b1d0a";
        g.font = "900 72px 'DM Sans', sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("DEATH", 128, 136);
      }),
    [],
  );
  const by = hop ? Math.abs(Math.sin(t * 7)) * 0.35 : 0;
  const step = walk ? Math.sin(t * 16) * 0.5 : 0;
  const tailA = Math.sin(t * 26) * 0.7 * wag;
  const legs: [number, number, number][] = [[-0.18, 0.3, walk ? step : 0], [0.18, 0.3, walk ? -step : -paw * 1.4], [-0.18, -0.3, walk ? -step : 0], [0.18, -0.3, walk ? step : 0]];
  return (
    <group position={[pos[0], pos[1] + by, pos[2]]} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[0.55, 0.45, 0.95]} />
        <meshStandardMaterial color={fur} roughness={0.8} />
      </mesh>
      {legs.map(([x, z, r], i) => (
        <group key={i} position={[x, 0.55, z]} rotation={[r, 0, 0]}>
          <mesh position={[0, -0.25, 0]} castShadow>
            <boxGeometry args={[0.14, 0.55, 0.14]} />
            <meshStandardMaterial color={fur} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <group position={[0, 1.15, 0.5]}>
        <mesh castShadow>
          <sphereGeometry args={[0.38, 20, 16]} />
          <meshStandardMaterial color={fur} roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.08, 0.32]}>
          <boxGeometry args={[0.24, 0.18, 0.24]} />
          <meshStandardMaterial color={kind === "dog" ? "#c48a50" : "#f6c08a"} roughness={0.7} />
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
            <mesh position={[s * 0.15 + 0.03, 0.12, 0.38]}>
              <sphereGeometry args={[0.028, 8, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[s * (kind === "dog" ? 0.26 : 0.2), kind === "dog" ? 0.4 : 0.34, -0.02]} rotation={[0, 0, -s * (kind === "dog" ? 0.55 : 0.25)]} castShadow>
              <coneGeometry args={[kind === "dog" ? 0.17 : 0.12, kind === "dog" ? 0.46 : 0.3, 4]} />
              <meshStandardMaterial color={fur} roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 0.96, 0.4]} rotation={[Math.PI / 2 + 0.25, 0, 0]}>
        <torusGeometry args={[0.24, 0.05, 8, 20]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
      {tag && (
        <mesh position={[0, 0.7, 0.68]} rotation={[0.1, 0, 0]}>
          <circleGeometry args={[0.13, 24]} />
          <meshStandardMaterial map={tagTex} metalness={0.4} roughness={0.35} />
        </mesh>
      )}
      <group position={[0, 0.88, -0.46]} rotation={[kind === "cat" ? -0.3 : -0.9, 0, tailA]}>
        <mesh position={[0, kind === "cat" ? 0.4 : 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.06, kind === "cat" ? 0.8 : 0.45, 6]} />
          <meshStandardMaterial color={fur} roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
};

/** bubble-wrap dots */
const bubbleTex = () =>
  textTex("bubbles", 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const cx = x * 32 + 16 + (y % 2) * 16;
        const cy = y * 32 + 16;
        g.fillStyle = "rgba(255,255,255,0.75)";
        g.beginPath();
        g.arc(cx, cy, 12, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,1)";
        g.beginPath();
        g.arc(cx - 4, cy - 4, 3.5, 0, Math.PI * 2);
        g.fill();
      }
  });

/** me inside a giant bubble-wrap ball. roll = rotation of the ball, tumble rotates me with it */
const BubbleBall: React.FC<{ center: V3; r?: number; roll?: [number, number]; tumble?: boolean; t: number; mood?: Mood; talk?: boolean; armsUp?: number; flail?: number; rotY?: number; headTilt?: number }> = ({
  center, r = 3.2, roll = [0, 0], tumble, t, mood = "neutral", talk, armsUp = 0, flail = 0, rotY = 0, headTilt = 0,
}) => {
  const tex = useMemo(() => {
    const b = bubbleTex().clone();
    b.wrapS = b.wrapT = THREE.RepeatWrapping;
    b.repeat.set(6, 3);
    b.needsUpdate = true;
    return b;
  }, []);
  if (r <= 0.05) return null;
  const me = <Character look={ME} t={t} pos={[0, -2.7, 0]} rotY={rotY} mood={mood} talk={talk} armsUp={armsUp} flail={flail} headTilt={headTilt} />;
  return (
    <group position={center}>
      <group rotation={[roll[0], 0, roll[1]]}>
        {tumble && me}
        <mesh renderOrder={3}>
          <sphereGeometry args={[r, 40, 28]} />
          <meshStandardMaterial color="#eaf6ff" map={tex} transparent opacity={0.42} roughness={0.15} metalness={0.05} depthWrite={false} />
        </mesh>
      </group>
      {!tumble && me}
    </group>
  );
};

const PillowHelmet: React.FC<{ head: V3 }> = ({ head }) => (
  <group position={head}>
    {[[0, 0.75, 0, 1.1], [-0.75, 0.25, 0, 0.75], [0.75, 0.25, 0, 0.75], [0, 0.3, -0.75, 0.8]].map(([x, y, z, s], i) => (
      <mesh key={i} position={[x, y, z]} scale={[s, s * 0.55, s]} castShadow>
        <sphereGeometry args={[0.75, 20, 14]} />
        <meshStandardMaterial color={i % 2 ? "#f8fafc" : "#bfdbfe"} roughness={0.95} />
      </mesh>
    ))}
  </group>
);

const Plant: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh position={[0, 0.7, 0]} castShadow>
      <cylinderGeometry args={[0.8, 0.6, 1.4, 16]} />
      <meshStandardMaterial color="#c2410c" roughness={0.8} />
    </mesh>
    {[[0, 3.4, 0, 1.3], [-0.8, 2.6, 0.2, 1], [0.8, 2.7, 0.1, 1], [0, 4.5, 0.1, 0.9], [-0.5, 3.8, 0.5, 0.8], [0.6, 3.9, 0.5, 0.85]].map(([x, y, z, s], i) => (
      <mesh key={i} position={[x, y, z]} castShadow>
        <sphereGeometry args={[s, 16, 12]} />
        <meshStandardMaterial color={i % 2 ? "#15803d" : "#22a34a"} roughness={0.85} />
      </mesh>
    ))}
  </group>
);

const Pencil: React.FC<{ pos: V3; rot?: number }> = ({ pos, rot = 0 }) => (
  <group position={pos} rotation={[0, 0, rot]}>
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.08, 0.08, 1.1, 6]} />
      <meshStandardMaterial color="#facc15" />
    </mesh>
    <mesh position={[0.65, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
      <coneGeometry args={[0.08, 0.22, 6]} />
      <meshStandardMaterial color="#f5d0a9" />
    </mesh>
  </group>
);

const PizzaBox: React.FC<{ pos: V3 }> = ({ pos }) => (
  <mesh position={pos} castShadow>
    <boxGeometry args={[1.6, 0.25, 1.6]} />
    <meshStandardMaterial color="#e7c9a0" roughness={0.9} />
  </mesh>
);

const FishBowl: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos}>
    <mesh renderOrder={4}>
      <sphereGeometry args={[0.85, 28, 20]} />
      <meshStandardMaterial color="#bae6fd" transparent opacity={0.4} roughness={0.05} depthWrite={false} />
    </mesh>
    <group position={[Math.sin(t * 1.5) * 0.3, -0.05, 0.1]} rotation={[0, Math.cos(t * 1.5) > 0 ? 0 : Math.PI, 0]}>
      <mesh scale={[1, 0.7, 0.5]}>
        <sphereGeometry args={[0.24, 14, 10]} />
        <meshStandardMaterial color="#fb923c" roughness={0.4} />
      </mesh>
      <mesh position={[-0.28, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.14, 0.2, 4]} />
        <meshStandardMaterial color="#f97316" />
      </mesh>
    </group>
  </group>
);

const Balloon: React.FC<{ pos: V3; color: string; s?: number }> = ({ pos, color, s = 1 }) => (
  <group position={pos} scale={s}>
    <mesh scale={[1, 1.18, 1]} castShadow>
      <sphereGeometry args={[0.6, 24, 16]} />
      <meshStandardMaterial color={color} roughness={0.25} />
    </mesh>
    <mesh position={[0, -1.6, 0]}>
      <cylinderGeometry args={[0.015, 0.015, 2, 4]} />
      <meshBasicMaterial color="#f5f5f5" />
    </mesh>
  </group>
);

const Cake: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos}>
    <mesh position={[0, 0.45, 0]} castShadow>
      <cylinderGeometry args={[1.4, 1.4, 0.9, 32]} />
      <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
    </mesh>
    <mesh position={[0, 1.15, 0]} castShadow>
      <cylinderGeometry args={[1.0, 1.0, 0.55, 32]} />
      <meshStandardMaterial color="#fff7ed" roughness={0.6} />
    </mesh>
    {Array.from({ length: 16 }).map((_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const x = Math.cos(a) * 0.78;
      const z = Math.sin(a) * 0.78;
      const fl = 1 + Math.sin(t * 20 + i) * 0.15;
      return (
        <group key={i} position={[x, 1.42, z]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.45, 6]} />
            <meshStandardMaterial color={BCOL[i % BCOL.length]} />
          </mesh>
          <mesh position={[0, 0.54, 0]} scale={[1, fl, 1]}>
            <coneGeometry args={[0.06, 0.18, 8]} />
            <meshBasicMaterial color="#ffcc33" toneMapped={false} />
          </mesh>
        </group>
      );
    })}
    <pointLight position={[0, 2.3, 0]} color="#ffb347" intensity={12} distance={7} />
  </group>
);

/* ---------- worlds ---------- */
const PartyRoom: React.FC<{ deco: boolean; t: number }> = ({ deco, t }) => (
  <group>
    <Room w={28} d={20} h={10} wall="#dbeafe" floor="#c89f74" />
    {deco && (
      <>
        <Sign text="HAPPY 16TH!" pos={[0, 7.6, -9.7]} h={1.5} bg="#fde047" />
        <mesh position={[0, 1.3, -4]} castShadow receiveShadow>
          <boxGeometry args={[7, 0.3, 3.4]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.8} />
        </mesh>
        {[[-3.2, -5.4], [3.2, -5.4], [-3.2, -2.6], [3.2, -2.6]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.6, z]}>
            <boxGeometry args={[0.2, 1.2, 0.2]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        ))}
        <Cake pos={[0, 1.45, -4]} t={t} />
        {[[-11, 5, -8], [-12, 4.2, -6.5], [-10, 4.4, -7], [11, 5, -8], [12, 4.3, -6.5], [10.2, 4.6, -7.2]].map(([x, y, z], i) => (
          <Balloon key={i} pos={[x, y + Math.sin(t * 1.4 + i) * 0.12, z]} color={BCOL[i]} s={1.1} />
        ))}
      </>
    )}
  </group>
);

const DockWorld: React.FC = () => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 71]} receiveShadow>
      <planeGeometry args={[300, 150]} />
      <meshStandardMaterial map={rep(grass(), 40, 20)} color="#44d860" roughness={0.95} />
    </mesh>
    <mesh position={[0, -0.25, -4]}>
      <boxGeometry args={[300, 0.5, 0.6]} />
      <meshStandardMaterial color="#8b6b43" roughness={0.9} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, -60]} receiveShadow>
      <planeGeometry args={[400, 120]} />
      <meshStandardMaterial color="#2f8fd8" roughness={0.12} metalness={0.15} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -130]}>
      <planeGeometry args={[400, 40]} />
      <meshStandardMaterial color="#3fb85a" roughness={0.95} />
    </mesh>
    {/* dock */}
    <mesh position={[0, 0.25, -11.5]} castShadow receiveShadow>
      <boxGeometry args={[4.6, 0.3, 21]} />
      <meshStandardMaterial color="#a0693c" roughness={0.8} />
    </mesh>
    {Array.from({ length: 21 }).map((_, i) => (
      <mesh key={i} position={[0, 0.41, -1.5 - i]}>
        <boxGeometry args={[4.62, 0.02, 0.06]} />
        <meshStandardMaterial color="#6b4226" />
      </mesh>
    ))}
    {[-2, -8, -14, -21.6].map((z) =>
      [-2.3, 2.3].map((x) => (
        <mesh key={`${x},${z}`} position={[x, 0, z]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 1.6, 10]} />
          <meshStandardMaterial color="#6b4226" roughness={0.9} />
        </mesh>
      )),
    )}
    {[[-9, 4, 1], [-16, 1, 1.1], [10, 3, 1], [17, 0, 1.2], [-24, 8, 1], [24, 7, 0.9]].map(([x, z, s], i) => (
      <TreeHQ key={i} x={x} z={z} s={s} seed={i + 2} />
    ))}
    {[[-30, -112], [-12, -108], [6, -114], [24, -110], [42, -112], [-44, -110]].map(([x, z], i) => (
      <TreeHQ key={`f${i}`} x={x} z={z} s={2} seed={i + 9} />
    ))}
  </group>
);

const Classroom: React.FC = () => (
  <group>
    <Room w={26} d={20} h={10} wall="#efe8d8" floor="#c8b89a" />
    {[-7, 0, 7].map((x) => [2, 7].map((z) => <Desk key={`${x},${z}`} x={x} z={z} />))}
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const ROOMSKY = { top: "#efe8d8", bottom: "#efe8d8", fog: "#efe8d8" };

/* ---------- scenes ---------- */
const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let world: "town" | "class" | "home" | "party" | "dock" = "town";
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  const BALL_Y = 0.4 + 3.2; // ball centre on the dock
  const stopAt = ev(17);

  switch (k) {
    case 0: {
      cam = { pos: mix3(p, [0.6, 7.4, 10.5], [0.3, 6.8, 8.6]), look: [0.2, 5, 4], fov: 54 };
      actors = <Wrist pos={[0, 5, 4]} text="DEATH" t={t} />;
      break;
    }
    case 1: {
      cam = { pos: mix3(p, [0, 5.4, 15], [0, 5.6, 13]), look: [0, 5.4, 5], fov: 58 };
      actors = (
        <>
          <Character look={MOM} t={t} pos={[-1.8, 0, 5]} rotY={0.35} mood={t > ev(0) ? "laugh" : "happy"} counter="STEVE" counterColor="#fda4af" gaze={1} />
          <Character look={STEVE} t={t} pos={[1.8, 0, 5]} rotY={-0.35} mood="happy" wave={lin(t, ev(0) - 0.2, ev(0) + 0.1)} counter="MOM" counterColor="#bae6fd" gaze={-1} />
        </>
      );
      break;
    }
    case 2: {
      const px = interpolate(t, [s, s + 1.4], [9, 2.6], clamp);
      cam = { pos: mix3(p, [-1.4, 5.4, 17.5], [-0.8, 5.6, 16]), look: [-0.4, 5.4, 5], fov: 58 };
      actors = (
        <>
          <Character look={NEIGH} t={t} pos={[-1.6, 0, 5]} rotY={0.4} mood={t > ev(1) ? "laugh" : "happy"} talk counter="PIZZA GUY" counterColor="#fdba74" armsUp={lin(t, ev(1) - 0.2, ev(1) + 0.1)} />
          <Character look={PIZZA} t={t} pos={[px, 0, 5]} rotY={-0.5} mood="smug" walk={t < s + 1.4} armsForward={1} />
          <PizzaBox pos={[px - 0.8, 3.95, 6.4]} />
        </>
      );
      break;
    }
    case 3: {
      cam = { pos: mix3(p, [0.6, 5.6, 17], [0.3, 5.8, 15.5]), look: [0, 5.6, 5], fov: 58 };
      actors = (
        <>
          <Character look={GRANDPA} t={t} pos={[-1.7, 0, 5]} rotY={0.3} mood="happy" talk counter="GRANDMA" counterColor="#e9d5ff" gaze={1} />
          <Character look={GRANDMA} t={t} pos={[1.7, 0, 5]} rotY={-0.3} mood={t > ev(2) - 0.4 ? "smug" : "neutral"} headTilt={t > ev(2) - 0.4 ? -0.15 : 0}
            armsForward={lin(t, ev(2) - 0.5, ev(2) - 0.2) * 0.6} />
        </>
      );
      break;
    }
    case 4: {
      const P: V3 = [0, 0, 5];
      cam = { pos: mix3(p, [1.6, 5.2, 11], [1.2, 5.4, 9.5]), look: [0, 4.8, 5], fov: 56 };
      actors = <Character look={ME} t={t} pos={P} mood="neutral" armsForward={lin(t, s + 0.1, s + 0.4) * 0.8} headTilt={0.35} gaze={0} />;
      break;
    }
    case 5: {
      cam = { pos: mix3(p, [0.2, 7.2, 9.4], [0.1, 6.4, 7.2]), look: [0.2, 5, 4], fov: 52 };
      sh = shake(t, ev(4), 0.18, 0.4);
      actors = <Wrist pos={[0, 5, 4]} text="DEATH" t={t} />;
      break;
    }
    case 6: {
      const back = lin(t, s + 0.4, s + 1.4);
      cam = { pos: mix3(p, [0, 7, 18], [0, 7.5, 20]), look: [0, 4.2, 4], fov: 62 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, 5]} mood="sad" gaze={0} />
          {[[-4, 3], [4, 3], [-6.5, 6.5], [6.5, 6.5]].map(([x, z], i) => (
            <Character key={i} look={KIDS[i]} t={t} phase={i} pos={[x + Math.sign(x) * back * 2.2, 0, z]} rotY={-Math.sign(x) * 0.5}
              mood={i % 2 ? "scared" : "shock"} startle={lin(t, s + 0.3 + i * 0.1, s + 0.7 + i * 0.1)} walk={back > 0 && back < 1} />
          ))}
        </>
      );
      break;
    }
    case 7: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, h[1] + 0.5, h[2] + 5.4], [0.2, h[1] + 0.4, h[2] + 4.2]), look: [0, h[1] + 0.9, h[2]], fov: 52 };
      sh = shake(t, ev(5), 0.15, 0.35);
      actors = <Character look={ME} t={t} pos={P} mood={t > ev(5) ? "cry" : "scared"} />;
      break;
    }
    case 8: {
      cam = { pos: mix3(p, [3, 5.6, 14], [2, 5.4, 12]), look: [0.4, 5, 5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.9, 0, 5]} rotY={0.3} mood="sad" />
          <Character look={KOFI} t={t} pos={[1.9, 0, 5.4]} rotY={-0.35} mood="angry" headTilt={0.1} gaze={-1} armsForward={0.3} />
        </>
      );
      break;
    }
    case 9: {
      const shakeNo = t > s + 1 ? Math.sin(t * 14) * 0.35 : 0;
      cam = { pos: mix3(p, [-1.2, 5.8, 17.5], [-0.8, 5.8, 16]), look: [0.3, 5.4, 5], fov: 60 };
      actors = (
        <>
          <Character look={KOFI} t={t} pos={[-1.8, 0, 5.4]} rotY={0.6} mood="happy" talk counter="GARY" counterColor="#a7f3d0" armsForward={0.6} />
          <Character look={STEVE} t={t} pos={[2.2, 0, 5]} rotY={-0.5} mood="shock" headYaw={shakeNo} />
          <Character look={KIDS[2]} t={t} pos={[5.2, 0, 2.6]} rotY={-0.5} mood="sleepy" />
        </>
      );
      break;
    }
    case 10: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.8, h[1] + 0.8, h[2] + 7.5], [0.5, h[1] + 0.7, h[2] + 6]), look: [0, h[1] + 1.6, h[2]], fov: 54 };
      actors = <Character look={KOFI} t={t} pos={P} mood="smug" talk bubble="THE PLAN" headTilt={-0.1} />;
      break;
    }
    case 11: {
      world = "class";
      const grab = lin(t, ev(7) - 0.35, ev(7));
      const MP: V3 = [-1.4, 0, 5.4];
      cam = { pos: mix3(p, [0.4, 6.2, 14], [0.2, 6, 12.5]), look: [0, 4.4, 4], fov: 56 };
      actors = (
        <>
          <Character look={ME} t={t} pos={MP} mood={grab > 0.5 ? "shock" : "happy"} armsForward={0.55} startle={lin(t, ev(7), ev(7) + 0.4)} />
          <Character look={KOFI} t={t} pos={[2.6, 0, 6.6]} rotY={-0.6} mood={grab > 0.5 ? "smug" : "angry"} armsForward={grab < 1 ? 1 : 0.4} />
          <Pencil pos={mix3(grab, [-0.4, 3.05, 6.8], [2.9, 4.6, 8])} rot={grab * 2.5} />
        </>
      );
      break;
    }
    case 12: {
      world = "class";
      const lean = lin(t, s + 0.3, s + 0.9);
      cam = { pos: mix3(p, [0, 7.4, 18], [0, 7, 16.5]), look: [0, 4, 3], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, 5.4]} mood="sad" />
          {[[-3.7, 5.4], [3.7, 5.4], [-3.7, 0.4], [3.7, 0.4], [0, 0.4]].map(([x, z], i) => (
            <Character key={i} look={KIDS[i % 4]} t={t} phase={i} pos={[x, 0, z]} rotY={x === 0 ? 0 : Math.sign(x) * 0.4}
              tilt={x === 0 ? 0 : -Math.sign(x) * 0.3 * lean} pitch={x === 0 ? -0.3 * lean : 0} mood={i % 2 ? "scared" : "shock"} gaze={x > 0 ? -1 : 1} />
          ))}
        </>
      );
      break;
    }
    case 13: {
      world = "class";
      const peek = lin(t, s + 0.3, s + 0.7);
      cam = { pos: mix3(p, [-1, 5.4, 6], [-1.6, 5.4, 4.8]), look: [-4, 4.6, -6], fov: 56 };
      actors = (
        <>
          <Character look={TEACH} t={t} pos={[-4 + peek * 1.7, 0, -7]} tilt={-peek * 0.18} mood="scared" gaze={1} />
          <Plant pos={[-4, 0, -4.6]} />
        </>
      );
      break;
    }
    case 14: {
      world = "home";
      const MP: V3 = [-1.6, 0, 3];
      const on = lin(t, s, s + 0.4);
      cam = { pos: mix3(p, [1, 5.8, 14], [0.6, 5.8, 12]), look: [0, 5, 3], fov: 56 };
      sh = shake(t, ev(9), 0.08, 0.3);
      const hd = headOf(MP);
      actors = (
        <>
          <Character look={ME} t={t} pos={MP} rotY={0.3} mood="neutral" startle={lin(t, ev(9) - 0.1, ev(9) + 0.3)} />
          <PillowHelmet head={[hd[0], hd[1] + (1 - on) * 3, hd[2]]} />
          <Character look={KOFI} t={t} pos={[2.2, 0, 3.4]} rotY={-0.4} mood="happy" armsUp={lin(t, s + 0.6, s + 0.9)} jump={t > ev(9)} />
        </>
      );
      break;
    }
    case 15: {
      world = "home";
      const r = lin(t, s + 0.3, e - 0.2, 0.8, 3.2);
      const a = (t - s) * 4;
      cam = { pos: mix3(p, [0, 6.5, 16], [0, 6.2, 15]), look: [0, 3.6, 2], fov: 58 };
      actors = (
        <>
          <BubbleBall center={[0, 3.2, 2]} r={r} t={t} mood="sad" />
          <Character look={KOFI} t={t} pos={[Math.sin(a) * 4.6, 0, 2 + Math.cos(a) * 4.6]} rotY={a + Math.PI / 2} run mood="happy" />
        </>
      );
      break;
    }
    case 16: {
      world = "home";
      cam = { pos: mix3(p, [0.3, 5.2, 13.5], [0.3, 5.2, 13]), look: [0, 4, 2], fov: 56 };
      actors = (
        <>
          <BubbleBall center={[-1, 3.2, 2]} t={t} mood="neutral" headTilt={0.05} />
          <Character look={KOFI} t={t} pos={[3.6, 0, 3]} rotY={-0.4} mood="smug" armsForward={0.5} />
        </>
      );
      break;
    }
    case 17:
    case 18: {
      world = "party";
      if (k === 17) {
        cam = { pos: mix3(p, [0, 7.5, 22], [0, 6.8, 18]), look: [0, 4.5, -3], fov: 60 };
        actors = (
          <>
            <BubbleBall center={[-2.5, 3.2, 1.5]} t={t} mood="happy" />
            <Character look={KOFI} t={t} pos={[3.6, 0, 2]} rotY={-0.3} mood="angry" gaze={-1} />
            <Character look={MOM} t={t} pos={[7.5, 0, -1]} rotY={-0.4} mood="happy" />
            <Character look={KIDS[0]} t={t} pos={[-8, 0, -1]} rotY={0.4} mood="happy" />
          </>
        );
      } else {
        cam = { pos: mix3(p, [0.4, 3.8, 0.2], [0.3, 3.6, -0.8]), look: [0, 2.9, -4], fov: 52 };
        actors = <Character look={MOM} t={t} pos={[-4.8, 0, -6.6]} rotY={0.5} mood="happy" talk={false} />;
      }
      break;
    }
    case 19: {
      world = "party";
      const P: V3 = [0, 0, 2];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.6, h[1] + 0.7, h[2] + 7.4], [0.4, h[1] + 0.6, h[2] + 5.6]), look: [0, h[1] + 0.5, h[2]], fov: 54 };
      actors = <Character look={KOFI} t={t} pos={P} mood="shout" talk armsForward={0.9} headTilt={-0.1} />;
      break;
    }
    case 20: {
      world = "party";
      const C: V3 = [0, 3.2, 1.5];
      const sneeze = ev(12);
      const pre = t < sneeze;
      const h = [0, 3.2 - 2.7 + 4.62, 1.5];
      cam = { pos: mix3(p, [0.4, h[1] + 0.4, 9.8], [0.3, h[1] + 0.4, 8.6]), look: [0, h[1] + 0.3, 1.5], fov: 52 };
      sh = shake(t, sneeze, 0.3, 0.5);
      actors = <BubbleBall center={C} t={t} mood={pre ? (t > s + 0.6 ? "sleepy" : "neutral") : "shock"} headTilt={pre ? -lin(t, s + 0.5, sneeze) * 0.35 : 0.25} />;
      break;
    }
    case 21: {
      world = "party";
      const tip = lin(t, s, s + 0.7);
      const dist = lin(t, s + 0.7, e, 0, 18);
      const x = dist;
      cam = { pos: mix3(p, [2, 6.5, 19], [8, 6, 19]), look: [x * 0.8, 3.2, 1.5], fov: 60 };
      actors = (
        <>
          <BubbleBall center={[x, 3.2, 1.5]} roll={[0, -tip * 0.6 - dist / 3.2]} tumble t={t} mood="shock" flail={1} />
          <Character look={KOFI} t={t} pos={[-5, 0, 2]} rotY={0.5} mood="shock" armsUp={1} startle={lin(t, s + 0.2, s + 0.6)} />
        </>
      );
      break;
    }
    case 22: {
      const x = interpolate(t, [s, e], [-14, 14], clamp);
      cam = { pos: [x - 9, 4.5, 17], look: [x, 2.8, 3], fov: 60 };
      actors = <BubbleBall center={[x, 3.2, 3]} roll={[0, -(x + 14) / 3.2]} tumble t={t} mood="scared" flail={1} />;
      break;
    }
    case 23: {
      const x = interpolate(t, [s, e], [-10, 6], clamp);
      cam = { pos: [x + 7, 5.2, 15], look: [x, 3.6, 5], fov: 58 };
      actors = (
        <>
          <Character look={KOFI} t={t} pos={[x, 0, 5]} rotY={Math.PI / 2} run mood="shout" talk />
          <BubbleBall center={[x + 15, 3.2, 3]} roll={[0, -(x + 15) / 3.2]} tumble t={t} mood="scared" />
        </>
      );
      break;
    }
    case 24: {
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.6, h[2] + 6], [0.2, h[1] + 0.5, h[2] + 4.6]), look: [0, h[1] + 0.7, h[2]], fov: 54 };
      sh = [Math.sin(t * 45) * 0.06, 0];
      actors = <Character look={KOFI} t={t} pos={P} mood="shout" talk flail={1} />;
      break;
    }
    case 25: {
      const x = interpolate(t, [s, e], [-12, 10], clamp);
      cam = { pos: mix3(p, [0, 5, 20], [0, 5, 18.5]), look: [0, 2.8, 3], fov: 60 };
      sh = shake(t, s + 0.2, 0.08, 0.3);
      actors = (
        <>
          <Car x={7} z={-1.5} rotY={-Math.PI / 2} color="#2563eb" />
          <BubbleBall center={[x, 3.2, 3.6]} roll={[0, -(x + 12) / 3.2]} tumble t={t} mood="scared" />
          <Pet pos={[-3.2, 0, 8.5]} kind="cat" t={t} rotY={0.3} scale={1.3} />
          {t > ev(15) - 0.6 && <Sign text="EXCUSE ME?!" pos={[-3.2, 2.9, 8.5]} h={0.8} tail />}
        </>
      );
      break;
    }
    case 26: {
      world = "dock";
      const z = interpolate(t, [s, e], [1, -9], clamp);
      cam = { pos: [10, 4, z - 3], look: [0, 2.8, z - 2], fov: 60 };
      actors = <BubbleBall center={[0, BALL_Y, z]} roll={[-(1 - z) / 3.2, 0]} tumble t={t} mood="scared" flail={1} />;
      break;
    }
    case 27: {
      world = "dock";
      const z = interpolate(t, [s, e], [-9, -11.5], clamp);
      cam = { pos: mix3(p, [0.4, 4.4, z - 9], [0.3, 4.3, z - 7.4]), look: [0, 4.1, z], fov: 52 };
      actors = <BubbleBall center={[0, BALL_Y, z]} roll={[-(1 - z) / 3.2, 0]} rotY={Math.PI} t={t} mood="cry" />;
      break;
    }
    case 28:
    case 29: {
      world = "dock";
      const z = interpolate(t, [at(28), stopAt], [-11.5, -16.6], clamp);
      const dx = k === 29 ? interpolate(t, [s, s + 1.3], [2.6, 0], clamp) : 2.6;
      cam = k === 28
        ? { pos: mix3(p, [0.8, 1.3, -21.6], [0.6, 1.2, -21.2]), look: [0, 2.6, -10], fov: 56 }
        : { pos: mix3(p, [2.6, 1.6, -23.5], [2.2, 1.5, -23]), look: [0.5, 1.4, -19], fov: 50 };
      actors = (
        <>
          <BubbleBall center={[0, BALL_Y, z]} roll={[-(1 - z) / 3.2, 0]} rotY={Math.PI} t={t} mood="cry" />
          {k === 29 && <Pet pos={[dx, 0.4, -20.2]} rotY={dx > 0.05 ? -Math.PI / 2 : 0} walk={dx > 0.05} t={t} tag />}
        </>
      );
      break;
    }
    case 30: {
      world = "dock";
      const z = interpolate(t, [s, stopAt], [-14.8, -16.6], clamp);
      const paw = lin(t, stopAt - 0.45, stopAt - 0.1);
      cam = { pos: mix3(p, [9, 3.4, -15.5], [8, 3, -16.5]), look: [0, 2.2, -17.8], fov: 56 };
      sh = shake(t, stopAt, 0.3, 0.5);
      actors = (
        <>
          <BubbleBall center={[0, BALL_Y, z]} roll={[-(1 - z) / 3.2, 0]} tumble={t < stopAt} rotY={Math.PI / 2} t={t} mood={t > stopAt ? "shock" : "cry"} />
          <Pet pos={[0, 0.4, -20.2]} paw={paw} t={t} tag />
        </>
      );
      break;
    }
    case 31: {
      world = "dock";
      cam = { pos: mix3(p, [0.1, 0.85, -16.4], [0.05, 0.85, -16.9]), look: [0, 1.15, -19.6], fov: 34 };
      sh = shake(t, ev(18), 0.04, 0.3);
      actors = <Pet pos={[0, 0.4, -20.2]} t={t} tag wag={0.3} />;
      break;
    }
    case 32: {
      world = "dock";
      const P: V3 = [0, 0.4, -15.5];
      const g = lin(t, ev(19) - 0.2, ev(19) + 0.6);
      cam = { pos: mix3(p, [3, 4.2, -25], [2.4, 4, -23.6]), look: [0, 3, -17], fov: 56 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={Math.PI} mood={g > 0.5 ? "happy" : "shock"} armsForward={0.85} headTilt={0.3} />
          {g > 0 && (
            <>
              <mesh position={[1.5, 4.0, -17.1]}>
                <sphereGeometry args={[0.5 * g + Math.sin(t * 9) * 0.05, 16, 12]} />
                <meshBasicMaterial color="#ffe680" transparent opacity={0.85 * g} toneMapped={false} />
              </mesh>
              <pointLight position={[1.5, 4.0, -17.6]} color="#ffd54a" intensity={40 * g} distance={10} />
            </>
          )}
          <Pet pos={[0, 0.4, -19.6]} rotY={Math.PI} t={t} wag={lin(t, at(32) + 1.2, at(32) + 1.5)} hop={t > at(32) + 1.4} tag scale={1.1} />
        </>
      );
      break;
    }
    case 33: {
      world = "dock";
      const P: V3 = [0, 0.4, -15.5];
      const lift = lin(t, s + 0.1, s + 0.6);
      cam = { pos: mix3(p, [1.5, 6, -26], [1, 6.6, -28]), look: [0, 5.2, -15.5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={Math.PI} mood="laugh" armsUp={lift} talk={false} />
          <Pet pos={[0, P[1] + 2.3 + lift * 5.3, -16.0]} rotY={Math.PI} t={t} wag={1} tag scale={1.1} />
        </>
      );
      break;
    }
    case 34: {
      world = "dock";
      const P: V3 = [0, 0.4, -15.5];
      const h = headOf(P);
      cam = { pos: mix3(p, [-0.5, h[1] + 0.6, h[2] - 6.4], [-0.3, h[1] + 0.5, h[2] - 5.2]), look: [0, h[1] + 0.6, h[2]], fov: 54 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={Math.PI} mood={t > ev(20) - 0.3 ? "smug" : "neutral"} headTilt={t > ev(20) - 0.3 ? -0.12 : 0} />
          <Pet pos={[1.6, 0.4, -17.4]} rotY={Math.PI - 0.4} t={t} wag={1} tag />
        </>
      );
      break;
    }
    case 35: {
      world = "dock";
      const P: V3 = [0, 0.4, -12];
      cam = { pos: mix3(p, [0.6, 5.6, -21], [0.4, 5.4, -19.6]), look: [0, 5.2, -12], fov: 56 };
      actors = (
        <>
          <Character look={KOFI} t={t} pos={P} rotY={Math.PI} mood="cry" armsForward={1} jump={t > ev(21) - 0.2} />
          <FishBowl pos={[0, P[1] + 3.6, P[2] - 2.1]} t={t} />
          <Sign text="GARY" pos={[0, P[1] + 6.1, P[2] - 1.2]} rotY={Math.PI} h={0.8} bg="#a7f3d0" />
        </>
      );
      break;
    }
    default: {
      cam = { pos: mix3(p, [0.3, 6.6, 8.6], [0.6, 7.4, 10.5]), look: [0.2, 5.1, 4], fov: 54 };
      actors = (
        <>
          <Wrist pos={[0, 5, 4]} text="DEATH" t={t} glow={0.35} />
          <Pet pos={[-0.5, 5.05, 4.25]} t={t} wag={1} tag rotY={0.3} scale={0.6} />
        </>
      );
    }
  }

  const sky = world === "town" || world === "dock" ? SKY : ROOMSKY;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      <HQLights warm={world !== "dock"} />
      {world === "town" && <TownHQ t={t} sky />}
      {world === "class" && <Classroom />}
      {(world === "home" || world === "party") && <PartyRoom deco={world === "party"} t={t} />}
      {world === "dock" && <DockWorld />}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze16 = t > at(16) + 0.15 && t < end(16) + 0.1;
  const danger = t > at(26) && t < ev(17) ? 0.1 + Math.max(0, Math.sin(t * 10)) * 0.15 : 0;
  const speed = interpolate(t, [at(22) - 0.1, at(22) + 0.3, end(24) - 0.3, end(24)], [0, 0.8, 0.8, 0], clamp)
    + interpolate(t, [at(26) - 0.1, at(26) + 0.3, end(26) - 0.2, end(26)], [0, 0.7, 0.7, 0], clamp);
  const outro = interpolate(t, [end(36) + 0.05, end(36) + 0.35], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze16) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={Math.min(1, speed)} />
      <ColorFlash t={t} at={ev(4)} color="#ef4444" peak={0.55} dur={0.35} />
      <ColorFlash t={t} at={ev(17)} color="#ffffff" peak={0.75} />
      <ColorFlash t={t} at={ev(19)} color="#fde68a" peak={0.6} dur={0.4} />
      <ImpactText t={t} at={ev(0)} text="MATCH!" color="#86efac" />
      <ImpactText t={t} at={ev(1)} text="PIZZA!" color="#fb923c" />
      <ImpactText t={t} at={ev(2)} text="???" color="#e9d5ff" />
      <ImpactText t={t} at={ev(4) + 0.05} text="UH OH" color="#ef4444" />
      <ImpactText t={t} at={ev(6)} text="TWICE" />
      <ImpactText t={t} at={ev(7)} text="NOPE" color="#fca5a5" />
      <FreezeLabel t={t} from={at(16) + 0.15} to={end(16) + 0.1} text="Me, one day before 16:" />
      <ImpactText t={t} at={ev(12)} text="ACHOO!" color="#bae6fd" />
      <ImpactText t={t} at={ev(17)} text="BONK" color="#fde047" />
      <ImpactText t={t} at={ev(18) + 0.1} text="PLOT TWIST" color="#f472b6" />
      <ImpactText t={t} at={ev(20)} text="TECHNICALLY" color="#86efac" />
      <ImpactText t={t} at={ev(21)} text="BLUB" color="#fdba74" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          What's on YOURS? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
