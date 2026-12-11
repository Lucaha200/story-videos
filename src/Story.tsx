import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bench, CameraRig, Character, Desk, Look, Mood, Rain, Room } from "./lib/three-parts";
import { DuskLights, GrassTufts, HQLights, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "burp-thunder" – in this town, every burp is as loud as thunder. Theo's concert burp, then a bear at camp. ~100 s, comedy. */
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
/** head centre of a full-size Character standing at p */
const headOf = (p: V3): V3 => [p[0], p[1] + 4.62, p[2]];
/** mouth of a Character standing at p facing +z */
const mouthOf = (p: V3): V3 => [p[0], p[1] + 4.3, p[2] + 0.72];

const ME: Look = { skin: "#e0ac69", shirt: "#0ea5e9", shirtStyle: "stripe", accent: "#ffffff", jeans: ["#1f2937", "#4b5563"], hair: "#5b3a1e", hairStyle: "short", seed: 101, face: "smirk", acc: ["backpack"], accColor: "#f97316" };
const THEO: Look = { skin: "#f1c27d", shirt: "#ef4444", shirtStyle: "star", accent: "#fde047", jeans: ["#1c2f55", "#4d6fa8"], hair: "#e8b04a", hairStyle: "messy", seed: 102, face: "dot" };
const PRINCIPAL: Look = { skin: "#c68642", shirt: "#14532d", shirtStyle: "plain", accent: "#facc15", jeans: ["#1e293b", "#334155"], hair: "#111", hairStyle: "bald", seed: 103, face: "classic", acc: ["glasses"] };
const TEACHER: Look = { skin: "#f1c27d", shirt: "#facc15", shirtStyle: "plaid", accent: "#b45309", jeans: ["#3a3a40", "#6a6a72"], hair: "#b91c1c", hairStyle: "long", seed: 104, face: "freckles" };
const GRANDPA: Look = { skin: "#f1c27d", shirt: "#92400e", shirtStyle: "plaid", accent: "#fde68a", jeans: ["#3f3f46", "#71717a"], hair: "#d4d4d8", hairStyle: "short", seed: 105, face: "chill", acc: ["glasses"] };
const KIDS: Look[] = [
  { skin: "#8d5524", shirt: "#a855f7", shirtStyle: "hoodie", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#111", hairStyle: "messy", seed: 111, face: "cute", acc: ["cap"], accColor: "#22c55e" },
  { skin: "#f1c27d", shirt: "#22c55e", shirtStyle: "stripe", accent: "#fef08a", jeans: ["#2b2b30", "#55555c"], hair: "#3b2a1a", hairStyle: "long", seed: 112, face: "freckles" },
  { skin: "#5a3825", shirt: "#f97316", shirtStyle: "plain", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "short", seed: 113, face: "chill", acc: ["headphones"], accColor: "#e11d48" },
  { skin: "#e0ac69", shirt: "#ec4899", shirtStyle: "star", accent: "#ffffff", jeans: ["#3a3a40", "#6a6a72"], hair: "#f59e0b", hairStyle: "long", seed: 114, face: "cute" },
  { skin: "#f1c27d", shirt: "#3b82f6", shirtStyle: "plaid", accent: "#1e3a8a", jeans: ["#22314f", "#58709c"], hair: "#7c2d12", hairStyle: "messy", seed: 115, face: "smirk", acc: ["glasses"] },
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

/** a flat sign with text, facing +z */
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

/* ---------- burp effects ---------- */
/** thunder burp: rings blasting out of the mouth toward +z, plus little lightning bolts */
const Shockwave: React.FC<{ o: V3; t: number; at: number; size?: number; dur?: number; bolts?: boolean; rotY?: number }> = ({ o, t, at: t0, size = 6, dur = 0.9, bolts = true, rotY = 0 }) => {
  if (t < t0 - 0.05 || t > t0 + dur + 0.4) return null;
  return (
    <group position={o} rotation={[0, rotY, 0]}>
      {[0, 1, 2].map((k) => {
        const p = (t - t0 - k * 0.13) / dur;
        if (p <= 0 || p >= 1) return null;
        return (
          <mesh key={k} position={[0, 0, p * size * 0.5]} scale={0.25 + p * size}>
            <torusGeometry args={[1, 0.05 + p * 0.04, 8, 48]} />
            <meshBasicMaterial color={k === 1 ? "#fde68a" : "#ffffff"} transparent opacity={(1 - p) * 0.75} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
      {bolts &&
        [0, 1, 2, 3, 4, 5].map((i) => {
          const p = (t - t0) / 0.55;
          if (p <= 0 || p >= 1 || Math.floor(t * 20 + i) % 3 === 0) return null;
          const a = (i / 6) * Math.PI * 2 + 0.4;
          const r = 1.2 + p * size * 0.45;
          return (
            <group key={i} position={[Math.cos(a) * r, Math.sin(a) * r, p * 1.5]} rotation={[0, 0, a + Math.PI / 2]} scale={0.6 + p * 0.8}>
              {[[-0.15, 0.35, 0.5], [0.12, 0, -0.5], [-0.1, -0.35, 0.5]].map(([x, y, rz], j) => (
                <mesh key={j} position={[x, y, 0]} rotation={[0, 0, rz]}>
                  <boxGeometry args={[0.12, 0.5, 0.05]} />
                  <meshBasicMaterial color="#facc15" toneMapped={false} />
                </mesh>
              ))}
            </group>
          );
        })}
    </group>
  );
};

/** soda bottle (tilt in radians around x) */
const Soda: React.FC<{ pos: V3; scale?: number; rot?: V3; color?: string; glow?: number }> = ({ pos, scale = 1, rot = [0, 0, 0], color = "#16a34a", glow = 0 }) => (
  <group position={pos} rotation={rot} scale={scale}>
    <mesh position={[0, 0.55, 0]} castShadow>
      <cylinderGeometry args={[0.28, 0.28, 1.1, 18]} />
      <meshStandardMaterial color={color} roughness={0.15} transparent opacity={0.9} emissive={color} emissiveIntensity={glow} />
    </mesh>
    <mesh position={[0, 1.3, 0]}>
      <cylinderGeometry args={[0.1, 0.28, 0.45, 18]} />
      <meshStandardMaterial color={color} roughness={0.15} transparent opacity={0.9} />
    </mesh>
    <mesh position={[0, 1.58, 0]}>
      <cylinderGeometry args={[0.11, 0.11, 0.12, 12]} />
      <meshStandardMaterial color="#dc2626" />
    </mesh>
    <mesh position={[0, 0.6, 0]}>
      <cylinderGeometry args={[0.29, 0.29, 0.4, 18]} />
      <meshStandardMaterial color="#fef3c7" emissive="#fef3c7" emissiveIntensity={glow * 0.5} />
    </mesh>
  </group>
);

/** soda can */
const Can: React.FC<{ pos: V3; scale?: number; color?: string; rot?: V3 }> = ({ pos, scale = 1, color = "#dc2626", rot = [0, 0, 0] }) => (
  <group position={pos} rotation={rot} scale={scale}>
    <mesh position={[0, 0.35, 0]} castShadow>
      <cylinderGeometry args={[0.22, 0.22, 0.7, 18]} />
      <meshStandardMaterial color={color} metalness={0.5} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.35, 0]}>
      <cylinderGeometry args={[0.225, 0.225, 0.18, 18]} />
      <meshStandardMaterial color="#ffffff" />
    </mesh>
    <mesh position={[0, 0.72, 0]}>
      <cylinderGeometry args={[0.19, 0.22, 0.05, 18]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
    </mesh>
  </group>
);

/** bald principal + a wig that can fly away (fly 0..1) */
const Principal: React.FC<{ pos: V3; rotY?: number; t: number; mood?: Mood; talk?: boolean; wig?: boolean; fly?: number; armsUp?: number; startle?: number; gaze?: number; sit?: boolean; flail?: number; nod?: number; wave?: number; armsForward?: number; headTilt?: number }> = ({
  pos, rotY = 0, t, mood = "neutral", talk, wig = true, fly = 0, armsUp, startle, gaze, sit, flail, nod = 0, wave, armsForward, headTilt,
}) => {
  const hop = startle ? Math.sin(Math.min(1, startle) * Math.PI) * 0.5 : 0;
  const hy = sit ? -0.95 : 0;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Character look={PRINCIPAL} t={t} pos={[0, 0, 0]} mood={mood} talk={talk} armsUp={armsUp} startle={startle} gaze={gaze} sit={sit} flail={flail} pitch={nod} wave={wave} armsForward={armsForward} headTilt={headTilt} />
      {wig && (
        <group position={[0, 5.12 + hy + hop + fly * 6, -0.05 - fly * 5]} rotation={[-fly * 5, fly * 3, 0]}>
          {[[0, 0.05, 0, 0.62], [-0.45, -0.12, 0.1, 0.42], [0.45, -0.12, 0.1, 0.42], [-0.28, 0.12, 0.35, 0.4], [0.28, 0.12, 0.35, 0.4], [0, -0.2, -0.4, 0.5], [-0.5, -0.4, -0.25, 0.36], [0.5, -0.4, -0.25, 0.36]].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <sphereGeometry args={[r, 14, 10]} />
              <meshStandardMaterial color="#7c4a1e" roughness={0.75} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};

/** blocky brown bear, faces +z. stand 0..1 rears up, dance sways, walk/run move the legs */
const Bear: React.FC<{ pos: V3; rotY?: number; t: number; stand?: number; dance?: boolean; walk?: boolean; run?: boolean; roar?: number; scale?: number; sniff?: boolean }> = ({
  pos, rotY = 0, t, stand = 0, dance, walk, run, roar = 0, scale = 1, sniff,
}) => {
  const fur = "#7a4a26";
  const dark = "#5b3519";
  const f = run ? 16 : walk ? 7 : 0;
  const leg = (ph: number) => Math.sin(t * f + ph) * (run ? 0.8 : 0.4);
  const st = dance ? 1 : stand;
  const sway = dance ? Math.sin(t * 7) * 0.25 : 0;
  const bob = run ? Math.abs(Math.sin(t * f)) * 0.3 : 0;
  const sn = sniff ? Math.sin(t * 14) * 0.06 : 0;
  return (
    <group position={[pos[0], pos[1] + bob, pos[2]]} rotation={[0, rotY, 0]} scale={scale}>
      {/* hind legs */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.85, 1.6, -1.1 + st * 1.0]} rotation={[leg(s > 0 ? 0 : Math.PI) * (1 - st), 0, 0]}>
          <mesh position={[0, -0.8, 0]} castShadow>
            <boxGeometry args={[0.85, 1.7, 0.95]} />
            <meshStandardMaterial color={dark} roughness={0.9} />
          </mesh>
        </group>
      ))}
      <group position={[0, 1.6, -1.1 + st * 1.0]} rotation={[-st * 1.35, 0, sway]}>
        {/* body */}
        <mesh position={[0, 0.65, 1.3]} castShadow>
          <boxGeometry args={[2.3, 2.0, 3.4]} />
          <meshStandardMaterial color={fur} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.1, 1.4]} castShadow>
          <boxGeometry args={[1.6, 0.5, 2.6]} />
          <meshStandardMaterial color="#a0693c" roughness={0.9} />
        </mesh>
        {/* front legs / arms */}
        {[-1, 1].map((s) => {
          const wave = dance ? Math.sin(t * 7 + (s > 0 ? 0 : Math.PI)) * 0.8 + 0.6 : 0;
          return (
            <group key={s} position={[s * 0.85, 0.2, 2.5]} rotation={[leg(s > 0 ? Math.PI : 0) * (1 - st) + st * 0.6 - wave * st, 0, s * (st * 0.5 + wave * 0.3)]}>
              <mesh position={[0, -0.8, 0]} castShadow>
                <boxGeometry args={[0.75, 1.7, 0.8]} />
                <meshStandardMaterial color={dark} roughness={0.9} />
              </mesh>
              <mesh position={[0, -1.6, 0.15]}>
                <boxGeometry args={[0.8, 0.25, 0.95]} />
                <meshStandardMaterial color="#3b2412" roughness={0.9} />
              </mesh>
            </group>
          );
        })}
        {/* head */}
        <group position={[0, 1.2, 3.25]} rotation={[st * 1.35 - 0.1 + sn, 0, -sway * 0.6]}>
          <mesh castShadow>
            <boxGeometry args={[1.65, 1.45, 1.4]} />
            <meshStandardMaterial color={fur} roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.25, 0.85]} castShadow>
            <boxGeometry args={[0.85, 0.65, 0.6]} />
            <meshStandardMaterial color="#c08a5a" roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.05, 1.17]}>
            <boxGeometry args={[0.38, 0.25, 0.1]} />
            <meshStandardMaterial color="#111" roughness={0.3} />
          </mesh>
          {roar > 0.01 && (
            <mesh position={[0, -0.5, 1.13]} scale={[1, roar, 1]}>
              <boxGeometry args={[0.55, 0.35, 0.06]} />
              <meshStandardMaterial color="#7f1d1d" />
            </mesh>
          )}
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.42, 0.25, 0.71]}>
                <sphereGeometry args={[0.13, 12, 10]} />
                <meshStandardMaterial color="#111" roughness={0.15} />
              </mesh>
              <mesh position={[s * 0.38, 0.3, 0.82]}>
                <sphereGeometry args={[0.04, 8, 6]} />
                <meshBasicMaterial color="#fff" />
              </mesh>
              <mesh position={[s * 0.65, 0.85, -0.1]} castShadow>
                <boxGeometry args={[0.45, 0.45, 0.3]} />
                <meshStandardMaterial color={dark} roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

/** stage with curtains for the school concert (front edge at z≈-1.6, top at y=1.2). curtains fly away with fly 0..1 */
const Stage: React.FC<{ fly?: number; title?: string }> = ({ fly = 0, title = "WINTER CONCERT" }) => (
  <group>
    <mesh position={[0, 0.6, -6]} receiveShadow castShadow>
      <boxGeometry args={[24, 1.2, 9]} />
      <meshStandardMaterial color="#8b5a33" roughness={0.7} />
    </mesh>
    <mesh position={[0, 1.21, -6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[23.8, 8.8]} />
      <meshStandardMaterial color="#a0693c" roughness={0.6} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * (9.5 + fly * 4), 6.5 + fly * 14, -2.6 + fly * 18]} rotation={[fly * 1.2, 0, s * fly * 1.5]} castShadow>
        <boxGeometry args={[5, 12, 0.5]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.8} />
      </mesh>
    ))}
    <mesh position={[0, 11.6 + fly * 10, -2.6 + fly * 16]} rotation={[fly * 1.5, 0, 0]}>
      <boxGeometry args={[24, 2, 0.5]} />
      <meshStandardMaterial color="#991b1b" roughness={0.8} />
    </mesh>
    {title && <Sign text={title} pos={[0, 8.9, -9.9]} h={1.2} bg="#fde047" />}
    {[-6, -2, 2, 6].map((x) => (
      <mesh key={x} position={[x, 0.75, -1.45]}>
        <boxGeometry args={[0.6, 0.3, 0.3]} />
        <meshStandardMaterial color="#fff7c2" emissive="#ffe08a" emissiveIntensity={1.4} />
      </mesh>
    ))}
  </group>
);

/** the tuba; hide 0..1 lets the player's eyes peek out of the bell, it trembles */
const Tuba: React.FC<{ pos: V3; t: number; hide?: number; rotY?: number }> = ({ pos, t, hide = 0, rotY = 0 }) => {
  const tr = hide > 0.5 ? Math.sin(t * 50) * 0.04 : 0;
  const gold = <meshStandardMaterial color="#eab308" metalness={0.85} roughness={0.22} />;
  return (
    <group position={[pos[0] + tr, pos[1], pos[2]]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 2.6, 24]} />
        {gold}
      </mesh>
      <mesh position={[0, 4.1, 0.2]} rotation={[0.35, 0, 0]} castShadow>
        <cylinderGeometry args={[1.5, 0.5, 1.6, 32, 1, true]} />
        <meshStandardMaterial color="#eab308" metalness={0.85} roughness={0.22} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 4.85, 0.48]} rotation={[0.35 - Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.45, 32]} />
        <meshBasicMaterial color="#1a1206" />
      </mesh>
      <mesh position={[0.7, 2.4, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.55, 0.14, 10, 24]} />
        {gold}
      </mesh>
      {hide > 0.3 &&
        [-1, 1].map((s) => (
          <group key={s} position={[s * 0.35, 4.75, 0.62]}>
            <mesh scale={[1, 1.25, 0.5]}>
              <sphereGeometry args={[0.2, 14, 10]} />
              <meshBasicMaterial color="#fff" />
            </mesh>
            <mesh position={[Math.sin(t * 3) * 0.06, -0.03, 0.1]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshBasicMaterial color="#111" />
            </mesh>
          </group>
        ))}
    </group>
  );
};

/** campfire with flickering flames and a warm light */
const Campfire: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos}>
    {[0, 1, 2, 3].map((i) => (
      <mesh key={i} position={[0, 0.25, 0]} rotation={[0, (i * Math.PI) / 4, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 2.2, 10]} />
        <meshStandardMaterial color="#5b3519" roughness={0.95} />
      </mesh>
    ))}
    {[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2;
      const fl = 0.8 + Math.sin(t * 13 + i * 2) * 0.2 + Math.sin(t * 7.3 + i) * 0.1;
      return (
        <mesh key={i} position={[Math.cos(a) * 0.3, 0.9 * fl, Math.sin(a) * 0.3]} scale={[1, fl, 1]}>
          <coneGeometry args={[0.35, 1.6, 8]} />
          <meshBasicMaterial color={i % 2 ? "#fb923c" : "#fde047"} toneMapped={false} transparent opacity={0.9} />
        </mesh>
      );
    })}
    <pointLight position={[0, 2, 0]} intensity={70 + Math.sin(t * 11) * 10} distance={22} color="#ff9a4a" />
  </group>
);

const Tent: React.FC<{ pos: V3; rotY?: number; color?: string }> = ({ pos, rotY = 0, color = "#f97316" }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh position={[0, 1.6, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 1.6]} castShadow receiveShadow>
      <coneGeometry args={[3, 3.2, 4]} />
      <meshStandardMaterial color={color} roughness={0.8} flatShading />
    </mesh>
    <mesh position={[0, 0.9, 2.1]}>
      <planeGeometry args={[1.2, 1.7]} />
      <meshStandardMaterial color="#3b2412" side={THREE.DoubleSide} />
    </mesh>
  </group>
);

/** forest tree; bare 0..1 drops the leaves */
const CampTree: React.FC<{ x: number; z: number; s?: number; seed?: number; bare?: number; rustle?: number; t?: number }> = ({ x, z, s = 1, seed = 1, bare = 0, rustle = 0, t = 0 }) => {
  const greens = ["#15803d", "#16a34a", "#166534", "#22a34a"];
  const shakeX = rustle * Math.sin(t * 30 + seed) * 0.15;
  return (
    <group position={[x + shakeX, 0, z]} scale={s}>
      <mesh position={[0, 3, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.6, 6, 10]} />
        <meshStandardMaterial color="#6b4423" roughness={0.95} />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.8, 5.6, 0]} rotation={[0, 0, -d * 0.8]} castShadow>
          <cylinderGeometry args={[0.12, 0.2, 2.2, 8]} />
          <meshStandardMaterial color="#6b4423" roughness={0.95} />
        </mesh>
      ))}
      {bare < 1 &&
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 5.2 + i * 1.5 - bare * 3, 0]} scale={1 - bare * 0.6} castShadow>
            <coneGeometry args={[2.8 - i * 0.7, 2.6, 9]} />
            <meshStandardMaterial color={greens[(i + seed) % 4]} roughness={0.8} transparent={bare > 0} opacity={1 - bare} />
          </mesh>
        ))}
    </group>
  );
};

/** green leaves raining down (p 0..1 through the shot) */
const FallingLeaves: React.FC<{ t: number; center?: [number, number] }> = ({ t, center = [0, 2] }) => (
  <group>
    {Array.from({ length: 140 }).map((_, i) => {
      const x = center[0] + (rnd(i + 3) - 0.5) * 30;
      const z = center[1] + (rnd(i + 51) - 0.5) * 18;
      const y = 14 - ((rnd(i + 9) * 14 + t * 5) % 14);
      return (
        <mesh key={i} position={[x + Math.sin(t * 3 + i) * 0.4, y, z]} rotation={[t * 3 + i, t * 2 + i, 0]}>
          <planeGeometry args={[0.35, 0.22]} />
          <meshStandardMaterial color={i % 3 ? "#16a34a" : "#84cc16"} side={THREE.DoubleSide} />
        </mesh>
      );
    })}
  </group>
);

/** marshmallow on a stick, held out from (pos) toward the fire */
const Mallow: React.FC<{ pos: V3; rotY?: number }> = ({ pos, rotY = 0 }) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0, 1.1]} rotation={[Math.PI / 2 - 0.3, 0, 0]}>
      <cylinderGeometry args={[0.04, 0.04, 2.4, 6]} />
      <meshStandardMaterial color="#a16207" />
    </mesh>
    <mesh position={[0, 0.38, 2.3]}>
      <cylinderGeometry args={[0.2, 0.2, 0.35, 14]} />
      <meshStandardMaterial color="#fffaf0" roughness={0.9} />
    </mesh>
  </group>
);

const Pot: React.FC<{ pos: V3; rot?: V3 }> = ({ pos, rot = [0, 0, 0] }) => (
  <group position={pos} rotation={rot}>
    <mesh castShadow>
      <cylinderGeometry args={[0.55, 0.5, 0.6, 20]} />
      <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.25} />
    </mesh>
    <mesh position={[0.75, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.07, 0.07, 0.6, 8]} />
      <meshStandardMaterial color="#111" />
    </mesh>
  </group>
);

/** music note floating up */
const Note: React.FC<{ pos: V3; color?: string }> = ({ pos, color = "#fde047" }) => (
  <group position={pos}>
    <mesh scale={[1.2, 0.9, 0.6]}>
      <sphereGeometry args={[0.22, 12, 10]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
    <mesh position={[0.22, 0.55, 0]}>
      <boxGeometry args={[0.07, 1.1, 0.07]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
    <mesh position={[0.4, 1.0, 0]} rotation={[0, 0, -0.5]}>
      <boxGeometry args={[0.4, 0.12, 0.07]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  </group>
);

/* ---------- worlds ---------- */
const Bookshelf: React.FC<{ x: number; z: number; t: number; blast?: number }> = ({ x, z, t, blast = 0 }) => {
  const cols = ["#dc2626", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2"];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 4, -0.2]} castShadow receiveShadow>
        <boxGeometry args={[6, 8, 1.4]} />
        <meshStandardMaterial color="#7c4a26" roughness={0.8} />
      </mesh>
      {[1.4, 3.4, 5.4].map((y, r) =>
        Array.from({ length: 9 }).map((_, i) => {
          const fly = blast > 0 && (i + r) % 2 === 0 ? blast : 0;
          return (
            <mesh key={`${r}-${i}`} position={[-2.4 + i * 0.6 + fly * (rnd(i + r * 9) - 0.5) * 6, y + 0.65 + fly * (1 + rnd(i * 3 + r) * 3), 0.6 + fly * 6]} rotation={[fly * (3 + i), fly * 2, 0]} castShadow>
              <boxGeometry args={[0.45, 1.3 - (i % 3) * 0.15, 1.0]} />
              <meshStandardMaterial color={cols[(i + r * 2) % cols.length]} roughness={0.7} />
            </mesh>
          );
        }),
      )}
    </group>
  );
};

const Library: React.FC<{ t: number; blast: number }> = ({ t, blast }) => (
  <group>
    <Room w={28} d={20} h={11} wall="#f5e6c8" floor="#9a6b45" windowLight={false} />
    <Bookshelf x={-6.5} z={-8.6} t={t} blast={blast} />
    <Bookshelf x={0} z={-8.6} t={t} blast={blast} />
    <Bookshelf x={6.5} z={-8.6} t={t} blast={blast} />
    <Sign text="QUIET PLEASE" pos={[0, 9.4, -9.5]} h={1.1} bg="#ffffff" />
  </group>
);

const Hall: React.FC<{ fly?: number; title?: string }> = ({ fly = 0, title }) => (
  <group>
    <Room w={34} d={26} h={14} wall="#3b2f5c" floor="#6b4a2f" windowLight={false} />
    <Stage fly={fly} title={title} />
  </group>
);

/** seated audience facing the stage (rotY = π), rows at z = 8 and 13 */
const Audience: React.FC<{ t: number; mood?: Mood; blown?: number; cheer?: number; skipCenter?: boolean }> = ({ t, mood = "happy", blown = 0, cheer = 0, skipCenter }) => (
  <>
    {[8, 13].map((z, r) => (
      <group key={z}>
        <Bench x={-4.2} z={z} rotY={Math.PI} />
        <Bench x={4.2} z={z} rotY={Math.PI} />
        {[-5.6, -2.8, 2.8, 5.6].map((x, i) => {
          if (skipCenter && r === 0 && (i === 1 || i === 2)) return null;
          const lk = KIDS[(i + r * 2) % KIDS.length];
          return (
            <Character key={i} look={lk} t={t} phase={i + r} pos={[x, -0.1, z - 0.2]} rotY={Math.PI} sit mood={blown > 0.3 ? "shock" : mood} flail={blown} armsUp={cheer} />
          );
        })}
      </group>
    ))}
  </>
);

const Camp: React.FC<{ t: number; bare?: number; rustle?: number }> = ({ t, bare = 0, rustle = 0 }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial color="#3f8f3a" roughness={0.95} />
    </mesh>
    {[
      [-14, -12, 1.2, 1], [-7, -16, 1.4, 2], [0, -18, 1.5, 3], [8, -15, 1.3, 4], [15, -11, 1.2, 5], [21, -4, 1.3, 6], [-21, -5, 1.3, 7],
      [-24, 6, 1.4, 8], [24, 8, 1.4, 9], [-4, -24, 1.6, 10], [12, -22, 1.5, 11], [-15, -22, 1.5, 12],
    ].map(([x, z, s, sd]) => (
      <CampTree key={sd} x={x} z={z} s={s} seed={sd} bare={bare} rustle={sd < 6 ? rustle : 0} t={t} />
    ))}
    <Tent pos={[-9, 0, -5]} rotY={0.4} color="#f97316" />
    <Tent pos={[9, 0, -6]} rotY={-0.4} color="#2563eb" />
    <Campfire pos={[0, 0, 2]} t={t} />
    {[[-3.2, 2, Math.PI / 2], [3.2, 2, Math.PI / 2]].map(([x, z, r], i) => (
      <mesh key={i} position={[x, 0.45, z]} rotation={[Math.PI / 2, 0, r]} castShadow>
        <cylinderGeometry args={[0.45, 0.45, 3.2, 12]} />
        <meshStandardMaterial color="#6b4423" roughness={0.95} />
      </mesh>
    ))}
    <GrassTufts x0={-16} x1={16} z0={-8} z1={14} n={500} seed={4} />
  </group>
);

const Bathroom: React.FC = () => (
  <group>
    <Room w={20} d={16} h={10} wall="#bae6fd" floor="#e0f2fe" windowLight={false} />
    <mesh position={[0, 8.6, 3]}>
      <cylinderGeometry args={[0.6, 0.3, 0.4, 16]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh position={[0, 9.2, 0.5]} rotation={[0.3, 0, 0]}>
      <cylinderGeometry args={[0.08, 0.08, 5, 8]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
    </mesh>
  </group>
);

const Kitchen: React.FC = () => (
  <group>
    <Room w={24} d={18} h={9} wall="#fde68a" floor="#a7835c" />
    <Desk x={0} z={4} />
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const DUSK = { top: "#2a2050", bottom: "#ff8c5a", fog: "#6a4a6a" };
const ROOM = { top: "#fde7c8", bottom: "#fde7c8", fog: "#fde7c8" };
const HALL = { top: "#1e1b3a", bottom: "#2e2552", fog: "#241d42" };

/* ---------- scenes ---------- */
const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let world: "town" | "library" | "hall" | "camp" | "bath" | "kitchen" = "town";
  let bare = 0;
  let rustle = 0;
  let curtains = 0;
  let blast = 0;
  let hallTitle = "WINTER CONCERT";
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0: {
      // hook: a kid gulps soda and BURPS – the two kids behind get blown away
      const b = ev(0);
      const P: V3 = [0, 0, 6];
      const blown = lin(t, b, b + 0.3);
      cam = { pos: mix3(p, [0.4, 5.4, 17], [0.3, 5.3, 15]), look: [0, 4.4, 4], fov: 58 };
      sh = shake(t, b, 0.3, 0.5);
      actors = (
        <>
          <Character look={KIDS[0]} t={t} pos={P} mood={t > b - 0.1 ? "shout" : t > b - 0.7 ? "shock" : "happy"} armsUp={lin(t, b, b + 0.2) * 0.4} pitch={t < b ? lin(t, b - 0.6, b - 0.1) * -0.15 : 0} />
          {t < b - 0.3 && <Can pos={[0.75, 4.1, 6.9]} rot={[-1.9, 0, 0]} scale={1.3} />}
          <Character look={KIDS[1]} t={t} pos={[-3.6 - blown * 4, blown * 2.5, 2.5 - blown * 3]} rotY={0.4} mood={blown > 0.1 ? "shock" : "happy"} flail={blown} tilt={blown * 0.8} />
          <Character look={KIDS[2]} t={t} pos={[3.6 + blown * 4, blown * 2.2, 2.5 - blown * 3]} rotY={-0.4} mood={blown > 0.1 ? "scared" : "happy"} flail={blown} tilt={-blown * 0.8} />
          <Shockwave o={mouthOf(P)} t={t} at={b} size={7} />
        </>
      );
      break;
    }
    case 1: {
      // breakfast burp, windows rattle
      const b = ev(1);
      const P: V3 = [0, 0, 6];
      cam = { pos: mix3(p, [2, 6.5, 20], [1.5, 6.2, 18]), look: [0, 5.5, -2], fov: 60 };
      sh = shake(t, b, 0.25, 0.6);
      actors = (
        <>
          <Character look={KIDS[3]} t={t} pos={P} mood={t > b ? "smug" : "happy"} startle={lin(t, b, b + 0.4)} />
          <mesh position={[0.9, 3.0, 6.8]}>
            <cylinderGeometry args={[0.5, 0.3, 0.4, 16]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <Shockwave o={mouthOf(P)} t={t} at={b} size={4} bolts={false} />
        </>
      );
      break;
    }
    case 2: {
      world = "library";
      const b = ev(2);
      blast = lin(t, b, b + 0.8);
      const P: V3 = [0, 0, 1];
      cam = { pos: mix3(p, [0.5, 5.8, 16], [0.3, 5.6, 14]), look: [0, 4.6, 0], fov: 60 };
      sh = shake(t, b, 0.3, 0.5);
      actors = (
        <>
          <Character look={GRANDPA} t={t} pos={P} mood={t > b + 0.3 ? "smug" : t > b - 0.1 ? "shout" : "sleepy"} />
          <Shockwave o={mouthOf(P)} t={t} at={b} size={6} />
          {t > b + 1.4 && <Sign text="STORM ALERT!" pos={[0, 8.2, 2]} h={1.0} bg="#fde047" scale={pop(t, b + 1.4)} />}
        </>
      );
      break;
    }
    case 3: {
      // soda = weapon: a kid aims a can, two others surrender
      cam = { pos: mix3(p, [-2.5, 5.6, 19], [-2, 5.5, 17.5]), look: [0.8, 4.2, 4], fov: 58 };
      actors = (
        <>
          <Character look={KIDS[4]} t={t} pos={[-3.2, 0, 6]} rotY={0.9} mood="smug" armsForward={1} />
          <Can pos={[-1.7, 3.0, 7.0]} rot={[0, 0, -Math.PI / 2]} scale={1.3} />
          <Character look={KIDS[1]} t={t} pos={[2.6, 0, 4]} rotY={-0.6} mood="scared" armsUp={lin(t, s, s + 0.3)} />
          <Character look={KIDS[2]} t={t} pos={[5.4, 0, 6.5]} rotY={-0.8} mood="shock" armsUp={lin(t, s + 0.1, s + 0.4)} />
        </>
      );
      break;
    }
    case 4: {
      cam = { pos: mix3(p, [0.4, 5.6, 15.5], [0.3, 5.5, 13.5]), look: [0, 4.6, 5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 5.5]} rotY={0.3} mood="happy" gaze={1} />
          <Character look={THEO} t={t} pos={[2.2, 0, 5.5]} rotY={-0.3} mood="laugh" armsUp={0.35} gaze={-1} />
          <Soda pos={[3.15, 4.9, 6.2]} scale={1.1} rot={[0, 0, 0.3]} />
        </>
      );
      break;
    }
    case 5: {
      world = "kitchen";
      const n = [0, 0.33, 0.66].filter((f) => p > f).length;
      const P: V3 = [0, 0, 1.6];
      cam = { pos: mix3(p, [0.3, 6.2, 14], [0.2, 6, 12.5]), look: [0, 4.4, 3], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={p > 0.8 ? "laugh" : "happy"} armsUp={0.25} />
          {Array.from({ length: n * 2 }).map((_, i) => (
            <Can key={i} pos={[-1.5 + (i % 4) * 1.0, 2.75 + Math.floor(i / 4) * 0.75, 4.4]} scale={1} color={["#dc2626", "#16a34a", "#2563eb"][i % 3]} />
          ))}
        </>
      );
      break;
    }
    case 6: {
      world = "kitchen";
      const P: V3 = [0, 0, 4];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.4, h[1] + 0.3, h[2] + 8], [0.3, h[1] + 0.3, h[2] + 6.5]), look: [0, h[1] + 0.2, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood="happy" armsUp={0.6} headTilt={Math.sin(t * 3) * 0.15} />
          {[0, 1, 2].map((i) => {
            const q = ((t * 0.6 + i / 3) % 1);
            return <Note key={i} pos={[-1.8 + i * 1.6 + Math.sin(t * 2 + i) * 0.3, h[1] + 0.4 + q * 2.2, h[2] + 0.5]} color={["#fde047", "#f472b6", "#60a5fa"][i]} />;
          })}
        </>
      );
      break;
    }
    case 7: {
      world = "hall";
      cam = { pos: mix3(p, [0, 6.2, 11], [0, 6, 9]), look: [0, 5.4, -4], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={[0, 1.2, -4.5]} mood="laugh" jump={t > ev(6)} armsUp={lin(t, ev(6), ev(6) + 0.3)} />
          <Sign text="SOLO: THEO" pos={[0, 7.3, -3.8]} h={1.0} bg="#f472b6" fg="#fff" scale={pop(t, ev(6))} />
        </>
      );
      break;
    }
    case 8: {
      world = "hall";
      // from the stage looking at the crowd, principal front row centre
      cam = { pos: mix3(p, [0, 7.5, -1], [0, 7, 0.5]), look: [0, 3, 11], fov: 62 };
      actors = (
        <>
          <Audience t={t} skipCenter />
          <Principal pos={[0, -0.1, 7.8]} rotY={Math.PI} t={t} sit mood="smug" />
        </>
      );
      break;
    }
    case 9: {
      world = "hall";
      hallTitle = "";
      const P: V3 = [0, 1.2, -4.5];
      const h = headOf(P);
      const breath = lin(t, s, e);
      cam = { pos: mix3(p, [0.3, h[1] + 0.3, h[2] + 8], [0.2, h[1] + 0.2, h[2] + 5.5]), look: [0, h[1] + 0.3, h[2]], fov: 56 };
      actors = <Character look={THEO} t={t} pos={P} mood={p > 0.6 ? "shock" : "happy"} armsUp={breath * 0.5} pitch={-breath * 0.12} />;
      break;
    }
    case 10: {
      world = "hall";
      const b = ev(8);
      const P: V3 = [0, 1.2, -4.5];
      cam = { pos: mix3(p, [0, 6.2, 9], [0, 6.2, 11]), look: [0, 5.2, -4], fov: 60 };
      sh = shake(t, b, 0.45, 0.8);
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={t > b - 0.15 ? "shout" : "shock"} armsUp={lin(t, b, b + 0.2) * 0.7} pitch={t > b ? 0.1 : 0} />
          <Shockwave o={mouthOf(P)} t={t} at={b} size={9} />
        </>
      );
      break;
    }
    case 11: {
      world = "hall";
      curtains = lin(t, s + 0.2, ev(9) - 0.2);
      cam = { pos: mix3(p, [0, 6.8, -0.5], [0, 6.6, 1.5]), look: [0, 4.6, 9], fov: 60 };
      sh = [Math.sin(t * 30) * 0.04, 0];
      actors = (
        <>
          <Audience t={t} blown={0.8} skipCenter />
          <Principal pos={[0, -0.1, 7.8]} rotY={Math.PI} t={t} sit mood={t > ev(9) ? "shock" : "scared"} fly={lin(t, ev(9) - 0.15, ev(9) + 0.6)} flail={0.6} />
        </>
      );
      // curtains fly toward the audience: drawn with the hall below (fly param)
      break;
    }
    case 12: {
      world = "hall";
      const hide = lin(t, ev(10) - 0.3, ev(10));
      cam = { pos: mix3(p, [6.8, 5.4, 6], [6.4, 5.3, 4.8]), look: [9, 4, -0.5], fov: 56 };
      actors = (
        <>
          <Tuba pos={[9, 0, -0.5]} t={t} hide={hide} rotY={-0.5} />
          {hide < 0.5 && <Character look={KIDS[4]} t={t} pos={[9.8, 0, -1.6]} rotY={-0.5} mood="shock" />}
        </>
      );
      break;
    }
    case 13: {
      world = "hall";
      const P: V3 = [0, 0, 7];
      const h = headOf(P);
      const evr = ev(11);
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] - 7.5], [0.2, h[1] + 0.3, h[2] - 5.6]), look: [0, h[1] + 0.3, h[2]], fov: 56 };
      sh = shake(t, evr, 0.3, 0.5);
      actors = <Principal pos={P} rotY={Math.PI} t={t} wig={false} mood={t > evr - 0.5 ? "shout" : "angry"} talk armsUp={lin(t, evr - 0.3, evr) * 0.8} />;
      break;
    }
    case 14: {
      world = "bath";
      const P: V3 = [0, 0, 3];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.5, h[2] + 8], [0.2, h[1] + 0.4, h[2] + 6.4]), look: [0, h[1] - 0.2, h[2]], fov: 56 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={p > 0.5 ? "cry" : "sad"} headTilt={0.15} />
          <Rain t={t} center={[0, 3]} />
        </>
      );
      break;
    }
    case 15: {
      world = "camp";
      const w = lin(t, s, e);
      cam = { pos: mix3(p, [0, 7, 24], [0, 6.5, 21]), look: [0, 3.5, 2], fov: 60 };
      actors = (
        <>
          <Principal pos={[-1 + w * 2, 0, 7 - w * 2]} rotY={Math.PI - 0.1} t={t} mood="smug" armsUp={0.3} />
          <Character look={ME} t={t} pos={[-5 + w * 2, 0, 9 - w * 2]} rotY={Math.PI} walk mood="happy" />
          <Character look={THEO} t={t} pos={[3 + w * 2, 0, 10 - w * 2]} rotY={Math.PI} walk mood="sad" phase={1} />
          <Character look={KIDS[3]} t={t} pos={[6 + w * 2, 0, 12 - w * 2]} rotY={Math.PI} walk mood="happy" phase={2} />
          <Character look={TEACHER} t={t} pos={[-7 + w * 2, 0, 12 - w * 2]} rotY={Math.PI} walk mood="happy" phase={3} />
        </>
      );
      break;
    }
    case 16: {
      world = "camp";
      cam = { pos: mix3(p, [0.4, 5.2, 17], [0.3, 5.0, 15.5]), look: [0, 2.8, 2.5], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-3.2, 0, 3.6]} rotY={0.9} sit mood="laugh" />
          <Character look={THEO} t={t} pos={[3.2, 0, 3.6]} rotY={-0.9} sit mood="happy" phase={1} />
          <Mallow pos={[-2.4, 2.6, 3.6]} rotY={2.2} />
          <Mallow pos={[2.4, 2.6, 3.6]} rotY={-2.2} />
        </>
      );
      break;
    }
    case 17: {
      world = "camp";
      rustle = lin(t, s + 0.3, s + 0.8);
      const peek = lin(t, s + 1.0, e);
      cam = { pos: mix3(p, [0, 4.5, 10], [0, 4.8, 6]), look: [-2, 4, -12], fov: 54 };
      actors = (
        <>
          <Bear pos={[-4.5 + peek * 1.5, 0, -16 + peek * 3]} rotY={0.3} t={t} walk={peek > 0} scale={1.2} />
          <Character look={THEO} t={t} pos={[3.4, 0, 2.4]} rotY={Math.PI - 0.4} mood="scared" sit />
        </>
      );
      break;
    }
    case 18: {
      world = "camp";
      const st = lin(t, ev(14), ev(14) + 0.5);
      cam = { pos: mix3(p, [0, 3.2, 4], [0, 3.0, 2.5]), look: [0, 5.5, -8], fov: 60 };
      sh = shake(t, ev(14), 0.2, 0.5);
      actors = <Bear pos={[0, 0, -9]} t={t} stand={st} roar={st} scale={1.3} />;
      break;
    }
    case 19: {
      world = "camp";
      cam = { pos: mix3(p, [5, 5, 13], [4.2, 4.8, 11.5]), look: [-0.5, 2.6, 2], fov: 58 };
      actors = (
        <>
          <Bear pos={[-2.5, 0, -2.6]} rotY={0.5} t={t} sniff scale={1.1} />
          <Mallow pos={[0.6, 0.4, 3]} rotY={-2.6} />
          <Character look={KIDS[3]} t={t} pos={[5.6, 0, 3]} rotY={-0.6} mood="scared" armsUp={0.7} />
          <Character look={TEACHER} t={t} pos={[7.4, 0, 0]} rotY={-0.7} mood="shock" flail={0.6} />
        </>
      );
      break;
    }
    case 20: {
      world = "camp";
      const P: V3 = [0, 0, 5];
      const bang = ev(15);
      const clang = Math.abs(Math.sin((t - s) * 9)) * 0.6;
      cam = { pos: mix3(p, [0.4, 5.2, 14], [0.3, 5.1, 12.5]), look: [0, 4.2, 4], fov: 56 };
      sh = shake(t, bang, 0.12, 0.3);
      actors = (
        <>
          <Character look={ME} t={t} pos={P} mood={t > bang - 0.3 ? "shout" : "scared"} armsUp={0.85} talk={false} />
          <Pot pos={[-1.6 + clang, 6.4, 5.4]} rot={[0, 0, Math.PI / 2]} />
          <Pot pos={[1.6 - clang, 6.4, 5.4]} rot={[0, 0, -Math.PI / 2]} />
        </>
      );
      break;
    }
    case 21: {
      world = "camp";
      cam = { pos: mix3(p, [0, 5.5, 13], [0, 5.3, 11]), look: [0, 4.2, -2], fov: 58 };
      actors = (
        <>
          <Bear pos={[0, 0, -4]} t={t} dance scale={1.05} />
          <Note pos={[-3, 7 + Math.sin(t * 4) * 0.4, -2]} />
          <Note pos={[3.2, 7.5 + Math.cos(t * 4) * 0.4, -2]} color="#f472b6" />
        </>
      );
      break;
    }
    case 22: {
      world = "camp";
      const P: V3 = [0.5, 0, 5];
      const up = lin(t, s + 0.6, s + 1.4);
      cam = { pos: mix3(p, [0.5, 6.5, 18], [0.4, 7, 16.5]), look: [0.4, 6.0, 4], fov: 60 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood="scared" armsUp={0.75} />
          <Character look={ME} t={t} pos={[P[0] + (1 - up) * 2.5, up * 4.15, P[2] + 0.1]} sit={up > 0.5} mood="smug" armsUp={up} />
        </>
      );
      break;
    }
    case 23: {
      world = "camp";
      const st = lin(t, s + 0.1, s + 0.8);
      cam = { pos: mix3(p, [8, 4, 18], [7, 4, 16.5]), look: [0, 6, 0], fov: 62 };
      actors = (
        <>
          <Bear pos={[-3, 0, -3]} rotY={0.4} t={t} stand={st} roar={st} scale={1.45} />
          <Character look={THEO} t={t} pos={[3, 0, 4]} rotY={-0.7} mood="scared" armsUp={0.75} />
          <Character look={ME} t={t} pos={[3, 4.15, 4.1]} rotY={-0.7} sit mood="shock" />
        </>
      );
      break;
    }
    case 24: {
      world = "camp";
      const w = lin(t, s, e);
      cam = { pos: mix3(p, [9, 5, 12], [8, 5, 10.5]), look: [-1, 3.8, 0], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={[1.4, 0, 6.5]} rotY={Math.PI - 0.2} mood="scared" />
          <Bear pos={[-1, 0, -8 + w * 5]} rotY={0.1} t={t} walk scale={1.2} />
        </>
      );
      break;
    }
    case 25: {
      world = "camp";
      const g = lin(t, ev(19) - 0.2, ev(19) + 0.3);
      cam = { pos: mix3(p, [-7.7, 3.4, 11.5], [-7.8, 3.2, 9.8]), look: [-8, 2.2, 4], fov: 54 };
      actors = (
        <>
          <group position={[-8, 0, 4]}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <boxGeometry args={[2.6, 1.4, 1.6]} />
            <meshStandardMaterial color="#e11d48" roughness={0.5} />
          </mesh>
          <Sign text="EMERGENCY" pos={[0, 0.8, 0.82]} h={0.5} bg="#ffffff" />
          <Soda pos={[0, 1.4, 0]} scale={1.3} glow={g * 0.8} />
          {g > 0.2 && <pointLight position={[0, 3.5, 1.5]} intensity={30 * g} distance={8} color="#bbf7d0" />}
          </group>
        </>
      );
      break;
    }
    case 26: {
      world = "camp";
      const P: V3 = [-1.5, 0, 5];
      const throwAt = ev(20);
      const fl = lin(t, throwAt - 0.15, e);
      const shk = t < throwAt - 0.15 ? Math.sin(t * 40) * 0.4 : 0;
      cam = { pos: mix3(p, [1.5, 5.6, 16], [1.3, 5.6, 14.5]), look: [1.5, 4.8, 4], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} rotY={0.3} mood={fl > 0 ? "shout" : "angry"} armsUp={fl > 0 ? 1 : 0.5} />
          <Soda pos={fl > 0 ? [P[0] + fl * 9, 6.5 + Math.sin(fl * Math.PI) * 2.5, P[2]] : [P[0] + 0.2, 6.6 + shk, P[2] + 0.6]} rot={[0, 0, fl * 8 + shk]} scale={1.0} />
        </>
      );
      break;
    }
    case 27: {
      world = "camp";
      const nod = Math.max(0, Math.sin((t - s - 1.4) * 9)) * lin(t, s + 1.4, s + 1.6) * (1 - lin(t, e - 0.4, e));
      cam = { pos: mix3(p, [0.3, 5.6, 15], [0.2, 5.5, 13.5]), look: [0, 4.6, 4], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={[-2.3, 0, 5]} rotY={0.4} mood="scared" gaze={1} />
          <Soda pos={[-1.5, 2.6, 6]} scale={0.9} />
          <Principal pos={[2.4, 0, 5]} rotY={-0.4} t={t} wig={false} mood={t > s + 1.4 ? "smug" : "neutral"} gaze={-1} nod={nod * 0.25} />
        </>
      );
      break;
    }
    case 28: {
      world = "camp";
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      const drink = lin(t, s + 0.2, ev(21) - 0.2);
      cam = { pos: mix3(p, [0.4, h[1] + 0.3, h[2] + 7.5], [0.3, h[1] + 0.3, h[2] + 6]), look: [0, h[1], h[2]], fov: 56 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={t > ev(21) ? "smug" : "neutral"} pitch={-drink * 0.2} armsUp={0.45} />
          {t < ev(21) && <Soda pos={[0.15, h[1] - 0.1 + drink * 0.3, h[2] + 0.95]} rot={[-1.8 - drink * 0.6, 0, 0]} scale={0.9} />}
        </>
      );
      break;
    }
    case 29: {
      world = "camp";
      const b = ev(22);
      const P: V3 = [0, 0, 4];
      cam = { pos: mix3(p, [0.4, 6.0, 14], [0.3, 6.6, 20]), look: [0, 5.3, 0], fov: 62 };
      sh = shake(t, b, 0.6, 1.0);
      bare = lin(t, b + 0.1, b + 0.9) * 0.4;
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={t > b - 0.15 ? "shout" : "shock"} armsUp={lin(t, b, b + 0.2) * 0.8} />
          <Shockwave o={mouthOf(P)} t={t} at={b} size={14} dur={1.1} />
          <Bear pos={[-5, 0, -5]} rotY={0.3} t={t} stand={1 - lin(t, b, b + 0.4)} scale={1.2} />
        </>
      );
      break;
    }
    case 30: {
      world = "camp";
      bare = lin(t, s, s + 0.8) * 0.6 + 0.4;
      cam = { pos: mix3(p, [0, 5, 20], [0, 6, 19]), look: [0, 7, -6], fov: 62 };
      actors = (
        <>
          <FallingLeaves t={t} center={[0, 0]} />
          <Character look={ME} t={t} pos={[-2.6, 0, 6]} rotY={-0.2} mood="shock" headTilt={0.1} pitch={-0.15} />
          <Character look={KIDS[3]} t={t} pos={[2.6, 0, 6]} rotY={0.2} mood="laugh" armsUp={0.6} />
        </>
      );
      break;
    }
    case 31: {
      world = "camp";
      bare = 1;
      const x = interpolate(t, [s, e], [-2, 30], { ...clamp, easing: Easing.in(Easing.quad) });
      cam = { pos: [-4, 3.6, 15], look: [x * 0.5, 2.5, 0], fov: 58 };
      actors = (
        <>
          <Bear pos={[x, 0, 1]} rotY={Math.PI / 2} t={t} run scale={1.1} />
          <Mallow pos={[-3, 0.3, 4]} rotY={1} />
          <Mallow pos={[-2, 0.3, 5]} rotY={0.4} />
        </>
      );
      break;
    }
    case 32: {
      world = "camp";
      bare = 1;
      const P: V3 = [0, 0, 5];
      const h = headOf(P);
      const turn = t > s + 1.1;
      cam = { pos: mix3(p, [0.3, h[1] + 0.4, h[2] + 7.5], [0.2, h[1] + 0.3, h[2] + 5.8]), look: [0, h[1] + 0.2, h[2]], fov: 56 };
      actors = <Principal pos={P} t={t} wig={false} mood={turn ? "laugh" : "shock"} talk={turn} />;
      break;
    }
    case 33: {
      const P: V3 = [0, 0, 6];
      cam = { pos: mix3(p, [0.4, 6.6, 17], [0.3, 6.4, 15]), look: [0, 6.0, 5], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood="smug" armsUp={0.3} />
          <Sign text="OFFICIAL BEAR ALARM" pos={[0, 6.6, 6.2]} h={0.65} bg="#fde047" scale={pop(t, ev(24) - 0.3)} />
          <Character look={KIDS[2]} t={t} pos={[-4.5, 0, 3.5]} rotY={0.4} mood="happy" wave={1} />
          <Character look={KIDS[0]} t={t} pos={[4.5, 0, 3.5]} rotY={-0.4} mood="laugh" />
        </>
      );
      break;
    }
    case 34: {
      const c = pop(t, ev(25) - 0.2, 0.4);
      cam = { pos: mix3(p, [0.4, 5.6, 15], [0.3, 5.5, 13.5]), look: [0, 4.4, 5], fov: 58 };
      actors = (
        <>
          <Principal pos={[2.4, 0, 5]} rotY={-0.4} t={t} wig={false} mood="happy" armsForward={1} />
          <Character look={THEO} t={t} pos={[-2.4, 0, 5]} rotY={0.4} mood={c > 0.5 ? "laugh" : "shock"} startle={lin(t, ev(25), ev(25) + 0.4)} />
          <group position={[0, 2.6, 6.5]} scale={Math.max(0.01, c)}>
            <mesh castShadow>
              <boxGeometry args={[2.2, 0.6, 1.4]} />
              <meshStandardMaterial color="#facc15" roughness={0.6} />
            </mesh>
            {Array.from({ length: 6 }).map((_, i) => (
              <Can key={i} pos={[-0.7 + (i % 3) * 0.7, 0.3, -0.35 + Math.floor(i / 3) * 0.7]} color={["#dc2626", "#16a34a", "#2563eb"][i % 3]} />
            ))}
          </group>
        </>
      );
      break;
    }
    case 35: {
      world = "hall";
      hallTitle = "SPRING CONCERT";
      const b = ev(26);
      const P: V3 = [0, 1.2, -4.5];
      cam = { pos: mix3(p, [0, 5.8, 8], [0, 5.8, 10]), look: [0, 5.7, -4], fov: 60 };
      sh = shake(t, b, 0.35, 0.6);
      actors = (
        <>
          <Character look={THEO} t={t} pos={P} mood={t > b - 0.15 ? "shout" : "smug"} armsUp={lin(t, b, b + 0.2) * 0.9} />
          <Shockwave o={mouthOf(P)} t={t} at={b} size={9} />
          <Character look={KIDS[1]} t={t} pos={[-4, 0, 6]} rotY={Math.PI} mood="laugh" armsUp={lin(t, b + 0.2, b + 0.5)} />
          <Character look={KIDS[0]} t={t} pos={[4, 0, 6]} rotY={Math.PI} mood="laugh" armsUp={lin(t, b + 0.3, b + 0.6)} />
        </>
      );
      break;
    }
    default: {
      world = "hall";
      hallTitle = "SPRING CONCERT";
      cam = { pos: mix3(p, [0.3, 5.8, 9], [0.3, 5.6, 7.5]), look: [0, 5.8, -4], fov: 58 };
      actors = (
        <>
          <Character look={THEO} t={t} pos={[1.8, 1.2, -4.5]} rotY={-0.2} mood="laugh" wave={1} />
          <Character look={ME} t={t} pos={[-1.8, 1.2, -4.5]} rotY={0.2} mood="happy" armsUp={0.8} />
          <Soda pos={[2.8, 4.6, -3.8]} scale={1} rot={[0, 0, 0.4]} />
        </>
      );
    }
  }
  if (k === 11) curtains = lin(t, s + 0.2, ev(9) - 0.2);
  if (k === 10) curtains = lin(t, ev(8) + 0.4, e) * 0.15;

  const sky = world === "hall" ? HALL : world === "camp" ? DUSK : world === "town" ? SKY : ROOM;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      {world === "camp" ? <DuskLights k={0.55} /> : <HQLights warm={world !== "town"} dim={world === "hall"} />}
      {world === "town" && <TownHQ t={t} />}
      {world === "library" && <Library t={t} blast={blast} />}
      {world === "hall" && <Hall fly={curtains} title={hallTitle} />}
      {world === "camp" && <Camp t={t} bare={bare} rustle={rustle} />}
      {world === "bath" && <Bathroom />}
      {world === "kitchen" && <Kitchen />}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze23 = t > ev(17) && t < end(23) + 0.1;
  const danger = (t > at(18) && t < end(19)) || (t > at(24) && t < end(24)) ? 0.08 + Math.max(0, Math.sin(t * 10)) * 0.14 : 0;
  const speed = interpolate(t, [at(31) - 0.1, at(31) + 0.2, end(31) - 0.3, end(31)], [0, 0.8, 0.8, 0], clamp);
  const outro = interpolate(t, [end(36) + 0.05, end(36) + 0.35], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze23) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={Math.min(1, speed)} />
      <ColorFlash t={t} at={ev(0)} color="#ffffff" peak={0.6} />
      <ColorFlash t={t} at={ev(8)} color="#ffffff" peak={0.75} dur={0.35} />
      <ColorFlash t={t} at={ev(11)} color="#ef4444" peak={0.45} dur={0.35} />
      <ColorFlash t={t} at={ev(19)} color="#fde68a" peak={0.5} dur={0.35} />
      <ColorFlash t={t} at={ev(22)} color="#ffffff" peak={0.85} dur={0.45} />
      <ImpactText t={t} at={ev(0)} text="BUUURP" color="#fde047" />
      <ImpactText t={t} at={ev(2)} text="KABOOM" color="#7dd3fc" />
      <ImpactText t={t} at={ev(8)} text="BUUUURP!!" color="#fde047" />
      <ImpactText t={t} at={ev(9)} text="MY WIG!" color="#fca5a5" />
      <ImpactText t={t} at={ev(11)} text="EVER!" color="#ef4444" />
      <ImpactText t={t} at={ev(14)} text="RUN?!" color="#fca5a5" />
      <ImpactText t={t} at={ev(16)} text="BRUH" color="#fde047" />
      <FreezeLabel t={t} from={ev(17)} to={end(23) + 0.1} text="Plan B results:" />
      <ImpactText t={t} at={ev(21)} text="GULP" color="#86efac" />
      <ImpactText t={t} at={ev(22)} text="KA-BURP!!" color="#fde047" dur={1.3} />
      <ImpactText t={t} at={ev(26)} text="ENCORE!" color="#86efac" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          What would YOU do? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
