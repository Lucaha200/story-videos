import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL, mouthAt } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bench, CameraRig, Car, Character, Look, Mood, Room } from "./lib/three-parts";
import { DuskLights, HQLights, HouseHQ, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "pets-talk-once" – in this town, pets can talk, but only one sentence a year. Waffles, the broken vase and Christmas dinner. ~93 s, comedy. */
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
/** jaw opening 0..1 from the narration (lip sync for animals) */
const jaw = (t: number) => {
  const m = mouthAt(t);
  return m ? m.level / 3 : Math.max(0, Math.sin(t * 22));
};

const ME: Look = { skin: "#f1c27d", shirt: "#16a34a", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1f2937", "#4b5563"], hair: "#a16207", hairStyle: "messy", seed: 161, face: "freckles", acc: ["headphones"], accColor: "#ef4444" };
const POPPY: Look = { skin: "#f1c27d", shirt: "#f472b6", shirtStyle: "star", accent: "#ffffff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#a16207", hairStyle: "long", seed: 162, face: "dot" };
const GRANDMA: Look = { skin: "#f1c27d", shirt: "#7c3aed", shirtStyle: "plaid", accent: "#ddd6fe", jeans: ["#44403c", "#78716c"], hair: "#e5e7eb", hairStyle: "long", seed: 163, face: "classic", acc: ["glasses"], shoe: "#7c2d12" };
const LEE: Look = { skin: "#e0ac69", shirt: "#0ea5e9", shirtStyle: "stripe", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#111", hairStyle: "short", seed: 164, face: "chill", acc: ["cap"], accColor: "#f59e0b" };
const FINCH: Look = { skin: "#8d5524", shirt: "#f59e0b", shirtStyle: "plain", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "long", seed: 165, face: "smirk", acc: ["glasses"] };
const KIDS: Look[] = [
  { skin: "#c68642", shirt: "#ef4444", shirtStyle: "stripe", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#111", hairStyle: "short", seed: 171, face: "cute" },
  { skin: "#e0ac69", shirt: "#a855f7", shirtStyle: "hoodie", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#7c2d12", hairStyle: "long", seed: 172, face: "classic" },
  { skin: "#5a3825", shirt: "#14b8a6", shirtStyle: "plaid", accent: "#134e4a", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111", hairStyle: "messy", seed: 173, face: "smirk", acc: ["cap"], accColor: "#14b8a6" },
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

/* ---------- animals ---------- */
/** dog: ~3 units tall. talk = jaw from narration, stare = big pupils, sleep = closed eyes, stand 0..1 rears up, look -1..1 turns the head */
const Dog: React.FC<{ pos: V3; rotY?: number; t: number; color?: string; spot?: string; talk?: boolean; jawOpen?: number; sleep?: boolean; stand?: number; look?: number; santa?: boolean; wag?: number; eat?: boolean; scale?: number; shock?: boolean }> = ({
  pos, rotY = 0, t, color = "#c08a4b", spot = "#7c4a26", talk, jawOpen = 0, sleep, stand = 0, look = 0, santa, wag = 1, eat, scale = 1, shock,
}) => {
  const j = Math.max(jawOpen, talk ? jaw(t) : 0);
  const bob = eat ? Math.abs(Math.sin(t * 12)) * 0.35 : 0;
  const breathe = sleep ? Math.sin(t * 2) * 0.05 : 0;
  const mat = (c: string) => <meshStandardMaterial color={c} roughness={0.75} />;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <group rotation={[-stand * 0.95, 0, 0]} position={[0, stand * 0.6, -stand * 0.6]}>
        {/* body */}
        <mesh position={[0, 1.7, 0]} castShadow scale={[1, 1 + breathe, 1]}>
          <boxGeometry args={[1.5, 1.3, 2.6]} />
          {mat(color)}
        </mesh>
        <mesh position={[0.4, 2.2, -0.2]}>
          <boxGeometry args={[0.8, 0.5, 1.0]} />
          {mat(spot)}
        </mesh>
        {/* legs */}
        {[[-0.5, 0.9], [0.5, 0.9], [-0.5, -0.9], [0.5, -0.9]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.55, z]} castShadow>
            <boxGeometry args={[0.42, 1.1, 0.42]} />
            {mat(i < 2 ? color : spot)}
          </mesh>
        ))}
        {/* collar */}
        <mesh position={[0, 2.35, 1.15]}>
          <boxGeometry args={[1.3, 0.22, 0.4]} />
          <meshStandardMaterial color="#dc2626" roughness={0.5} />
        </mesh>
        <mesh position={[0, 2.12, 1.38]}>
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* tail */}
        <group position={[0, 2.2, -1.3]} rotation={[0.7, Math.sin(t * 14) * 0.6 * wag, 0]}>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[0.2, 0.9, 0.2]} />
            {mat(color)}
          </mesh>
        </group>
        {/* head */}
        <group position={[0, 2.85 - bob, 1.45 + bob * 0.4]} rotation={[bob * 0.8 + stand * 0.6, look * 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.25, 1.15, 1.15]} />
            {mat(color)}
          </mesh>
          {/* snout upper */}
          <mesh position={[0, -0.12, 0.75]} castShadow>
            <boxGeometry args={[0.7, 0.32, 0.6]} />
            {mat("#e6c08f")}
          </mesh>
          <mesh position={[0, 0.06, 1.06]}>
            <boxGeometry args={[0.28, 0.2, 0.08]} />
            <meshStandardMaterial color="#111" roughness={0.3} />
          </mesh>
          {/* jaw */}
          <group position={[0, -0.3, 0.45]} rotation={[j * 0.55, 0, 0]}>
            <mesh position={[0, -0.06, 0.3]}>
              <boxGeometry args={[0.66, 0.14, 0.58]} />
              {mat("#e6c08f")}
            </mesh>
            {j > 0.05 && (
              <mesh position={[0, 0.03, 0.3]}>
                <boxGeometry args={[0.5, 0.04, 0.45]} />
                <meshStandardMaterial color="#f472b6" />
              </mesh>
            )}
          </group>
          {j > 0.05 && (
            <mesh position={[0, -0.3, 0.6]}>
              <boxGeometry args={[0.6, 0.02 + j * 0.25, 0.5]} />
              <meshBasicMaterial color="#4c0519" />
            </mesh>
          )}
          {/* eyes */}
          {[-0.3, 0.3].map((x) =>
            sleep ? (
              <mesh key={x} position={[x, 0.2, 0.58]}>
                <boxGeometry args={[0.26, 0.05, 0.02]} />
                <meshBasicMaterial color="#111" />
              </mesh>
            ) : (
              <group key={x} position={[x, 0.2, 0.58]}>
                <mesh scale={[1, 1, 0.4]}>
                  <sphereGeometry args={[shock ? 0.2 : 0.16, 14, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[look * 0.04, 0, 0.06]} scale={[1, 1, 0.4]}>
                  <sphereGeometry args={[shock ? 0.08 : 0.11, 12, 8]} />
                  <meshBasicMaterial color="#111" />
                </mesh>
              </group>
            ),
          )}
          {/* floppy ears */}
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.7, 0.05, -0.1]} rotation={[0, 0, sx * (0.15 + Math.sin(t * 3) * 0.04)]}>
              <boxGeometry args={[0.2, 0.9, 0.6]} />
              {mat(spot)}
            </mesh>
          ))}
          {santa && (
            <group position={[0.1, 0.65, 0]} rotation={[0, 0, -0.35]}>
              <mesh position={[0, 0.5, 0]} castShadow>
                <coneGeometry args={[0.6, 1.3, 16]} />
                <meshStandardMaterial color="#dc2626" roughness={0.7} />
              </mesh>
              <mesh>
                <torusGeometry args={[0.6, 0.14, 8, 20]} />
                <meshStandardMaterial color="#ffffff" roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.2, 0]}>
                <sphereGeometry args={[0.2, 10, 8]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
};

/** cat (Duchess: white with pearl collar), ~2 units tall; talk = jaw */
const Cat: React.FC<{ pos: V3; rotY?: number; t: number; color?: string; talk?: boolean; pearls?: boolean; smug?: boolean; scale?: number; look?: number }> = ({ pos, rotY = 0, t, color = "#f8fafc", talk, pearls, smug, scale = 1, look = 0 }) => {
  const j = talk ? jaw(t) : 0;
  const m = <meshStandardMaterial color={color} roughness={0.85} />;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={scale}>
      <mesh position={[0, 0.8, -0.1]} castShadow>
        <boxGeometry args={[1.0, 1.0, 1.4]} />
        {m}
      </mesh>
      {[[-0.3, 0.45], [0.3, 0.45], [-0.3, -0.55], [0.3, -0.55]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.25, z]}>
          <boxGeometry args={[0.22, 0.5, 0.22]} />
          {m}
        </mesh>
      ))}
      <group position={[0, 1.0, -0.8]} rotation={[-0.4 + Math.sin(t * 2.5) * 0.2, 0, 0]}>
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.09, 0.12, 1.4, 6]} />
          {m}
        </mesh>
      </group>
      <group position={[0, 1.75, 0.45]} rotation={[0, look * 0.6, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.0, 0.85, 0.85]} />
          {m}
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.32, 0.55, 0]} rotation={[0, 0, s * -0.2]}>
            <coneGeometry args={[0.2, 0.42, 4]} />
            {m}
          </mesh>
        ))}
        {[-0.22, 0.22].map((x) => (
          <group key={x} position={[x, 0.1, 0.43]}>
            <mesh scale={[1, smug ? 0.45 : 1, 0.4]}>
              <sphereGeometry args={[0.12, 12, 8]} />
              <meshBasicMaterial color="#84cc16" />
            </mesh>
            <mesh position={[0, 0, 0.04]} scale={[0.35, smug ? 0.45 : 1, 0.4]}>
              <sphereGeometry args={[0.1, 10, 8]} />
              <meshBasicMaterial color="#111" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.08, 0.44]}>
          <sphereGeometry args={[0.06, 8, 6]} />
          <meshBasicMaterial color="#f472b6" />
        </mesh>
        <mesh position={[0, -0.26, 0.43]}>
          <boxGeometry args={[0.3, 0.03 + j * 0.2, 0.02]} />
          <meshBasicMaterial color="#4c0519" />
        </mesh>
      </group>
      {pearls &&
        Array.from({ length: 9 }).map((_, i) => {
          const a = -Math.PI * 0.85 + (i / 8) * Math.PI * 0.7 + Math.PI / 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.45 - 0, 1.32, 0.4 + Math.sin(a) * 0.1]}>
              <sphereGeometry args={[0.08, 8, 6]} />
              <meshStandardMaterial color="#fffbeb" metalness={0.3} roughness={0.2} />
            </mesh>
          );
        })}
    </group>
  );
};

const FishBowl: React.FC<{ pos: V3; t: number; talk?: boolean }> = ({ pos, t, talk }) => {
  const j = talk ? jaw(t) : 0;
  const fx = Math.sin(t * 1.5) * 0.25;
  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[1.0, 24, 18]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.05} depthWrite={false} />
      </mesh>
      <group position={[fx, -0.05, 0.25]} rotation={[0, Math.cos(t * 1.5) > 0 ? 0.3 : -0.3, 0]}>
        <mesh scale={[0.5, 0.36, 0.25]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#f97316" roughness={0.4} />
        </mesh>
        <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.22, 0.35, 4]} />
          <meshStandardMaterial color="#fb923c" />
        </mesh>
        <mesh position={[0.25, 0.08, 0.2]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        <mesh position={[0.48, -0.05, 0.08]} scale={[0.4, 0.4 + j, 0.4]}>
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshBasicMaterial color="#7c2d12" />
        </mesh>
      </group>
    </group>
  );
};

/* ---------- props ---------- */
const Vase: React.FC<{ pos: V3; gum?: number; t?: number; broken?: number; flowers?: boolean }> = ({ pos, gum = 0, t = 0, broken = 0, flowers = true }) => {
  if (broken > 0) {
    return (
      <group position={pos}>
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2;
          const r = broken * (1.5 + rnd(i) * 2);
          return (
            <mesh key={i} position={[Math.cos(a) * r, Math.max(0.15, 1 + broken * 3 * Math.sin(broken * Math.PI) - broken * broken * 2 * rnd(i + 3)), Math.sin(a) * r * 0.6]} rotation={[i, broken * 6 + i, 0]}>
              <boxGeometry args={[0.45, 0.35, 0.08]} />
              <meshStandardMaterial color={i % 2 ? "#2563eb" : "#f8fafc"} roughness={0.2} />
            </mesh>
          );
        })}
      </group>
    );
  }
  return (
    <group position={pos}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.45, 2.0, 20]} />
        <meshStandardMaterial color="#2563eb" roughness={0.15} metalness={0.1} />
      </mesh>
      <mesh position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.47, 0.5, 0.3, 20]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.25, 0]} scale={[1, 0.6, 1]}>
        <sphereGeometry args={[0.6, 20, 14]} />
        <meshStandardMaterial color="#2563eb" roughness={0.15} />
      </mesh>
      {flowers &&
        [-0.3, 0, 0.3].map((x, i) => (
          <group key={i} position={[x, 2.5 + (i === 1 ? 0.3 : 0), 0]}>
            <mesh position={[0, -0.4, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.9, 6]} />
              <meshStandardMaterial color="#16a34a" />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.22, 10, 8]} />
              <meshStandardMaterial color={["#f43f5e", "#facc15", "#f472b6"][i]} />
            </mesh>
          </group>
        ))}
      {gum > 0 &&
        Array.from({ length: 7 }).map((_, i) => {
          const y = 0.4 + rnd(i) * 1.4;
          const a = rnd(i + 2) * Math.PI - Math.PI / 2;
          const drip = gum > 1 ? ((t * 0.6 + rnd(i + 5)) % 1) * 1.2 : 0;
          return (
            <group key={i}>
              <mesh position={[Math.sin(a) * 0.45, y, Math.cos(a) * 0.45]} scale={0.16}>
                <sphereGeometry args={[1, 10, 8]} />
                <meshStandardMaterial color="#f9a8d4" roughness={0.3} />
              </mesh>
              {drip > 0 && (
                <mesh position={[Math.sin(a) * 0.48, y - drip, Math.cos(a) * 0.48]} scale={[0.06, 0.1 + drip * 0.15, 0.06]}>
                  <sphereGeometry args={[1, 8, 6]} />
                  <meshStandardMaterial color="#f9a8d4" roughness={0.3} />
                </mesh>
              )}
            </group>
          );
        })}
    </group>
  );
};

const Ball: React.FC<{ pos: V3; t?: number; scale?: number }> = ({ pos, t = 0, scale = 1 }) => (
  <group position={pos} rotation={[t * 8, t * 5, 0]} scale={scale}>
    <mesh castShadow>
      <sphereGeometry args={[0.5, 18, 14]} />
      <meshStandardMaterial color="#ffffff" roughness={0.5} />
    </mesh>
    {Array.from({ length: 8 }).map((_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const b = i % 2 ? 0.6 : -0.6;
      return (
        <mesh key={i} position={[Math.cos(a) * Math.cos(b) * 0.49, Math.sin(b) * 0.49, Math.sin(a) * Math.cos(b) * 0.49]} scale={0.12}>
          <sphereGeometry args={[1, 6, 4]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      );
    })}
  </group>
);

const Bacon: React.FC<{ pos: V3; n?: number }> = ({ pos, n = 6 }) => (
  <group position={pos}>
    <mesh>
      <cylinderGeometry args={[1.0, 0.8, 0.12, 28]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.3} />
    </mesh>
    {Array.from({ length: n }).map((_, i) => (
      <mesh key={i} position={[-0.5 + (i % 3) * 0.5, 0.1 + Math.floor(i / 3) * 0.06, -0.15 + Math.floor(i / 3) * 0.3]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.28, 0.06, 1.1]} />
        <meshStandardMaterial color={i % 2 ? "#b91c1c" : "#c2410c"} roughness={0.6} />
      </mesh>
    ))}
  </group>
);

const XmasTree: React.FC<{ pos: V3; t: number }> = ({ pos, t }) => (
  <group position={pos}>
    {[0, 1, 2].map((i) => (
      <mesh key={i} position={[0, 2.2 + i * 1.6, 0]} castShadow>
        <coneGeometry args={[2.4 - i * 0.65, 2.6, 16]} />
        <meshStandardMaterial color="#166534" roughness={0.8} />
      </mesh>
    ))}
    <mesh position={[0, 0.5, 0]}>
      <cylinderGeometry args={[0.35, 0.35, 1, 10]} />
      <meshStandardMaterial color="#78350f" />
    </mesh>
    {Array.from({ length: 14 }).map((_, i) => {
      const y = 1.6 + (i / 14) * 4.6;
      const r = 2.1 - (i / 14) * 1.8;
      const a = i * 2.4;
      return (
        <mesh key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
          <sphereGeometry args={[0.16, 8, 6]} />
          <meshBasicMaterial color={(i + Math.floor(t * 3)) % 3 === 0 ? "#fde047" : i % 2 ? "#ef4444" : "#38bdf8"} toneMapped={false} />
        </mesh>
      );
    })}
    <mesh position={[0, 7.0, 0]}>
      <octahedronGeometry args={[0.4, 0]} />
      <meshBasicMaterial color="#fde047" toneMapped={false} />
    </mesh>
  </group>
);

/** dinner table: top at y=2.8, x -5..5, z -2..2 */
const Table: React.FC<{ vase?: boolean; turkey?: boolean }> = ({ turkey = true }) => (
  <group>
    <mesh position={[0, 2.65, 0]} castShadow receiveShadow>
      <boxGeometry args={[10, 0.3, 4]} />
      <meshStandardMaterial color="#fef2f2" roughness={0.9} />
    </mesh>
    <mesh position={[0, 2.5, 2.01]}>
      <boxGeometry args={[10, 0.6, 0.02]} />
      <meshStandardMaterial color="#dc2626" roughness={0.9} />
    </mesh>
    {[[-4.6, -1.7], [4.6, -1.7], [-4.6, 1.7], [4.6, 1.7]].map(([x, z], i) => (
      <mesh key={i} position={[x, 1.25, z]}>
        <boxGeometry args={[0.3, 2.5, 0.3]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
    ))}
    {turkey && (
      <group position={[2.6, 3.1, 0.2]}>
        <mesh scale={[1, 0.65, 0.8]} castShadow>
          <sphereGeometry args={[0.8, 18, 12]} />
          <meshStandardMaterial color="#b45309" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[1.2, 1.0, 0.1, 24]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>
    )}
    {[-3.2, -1.2, 1.0].map((x) => (
      <mesh key={x} position={[x, 2.85, -1.1]}>
        <cylinderGeometry args={[0.55, 0.45, 0.08, 20]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
    ))}
  </group>
);

const Money: React.FC<{ pos: V3; scale?: number; t: number }> = ({ pos, scale = 1, t }) =>
  scale <= 0.01 ? null : (
    <group position={pos} scale={scale} rotation={[0, 0, Math.sin(t * 6) * 0.15]}>
      <mesh>
        <boxGeometry args={[1.3, 0.62, 0.04]} />
        <meshStandardMaterial color="#4ade80" />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <circleGeometry args={[0.2, 16]} />
        <meshBasicMaterial color="#166534" />
      </mesh>
    </group>
  );

const Snow: React.FC<{ t: number }> = ({ t }) => (
  <group>
    {Array.from({ length: 180 }).map((_, i) => (
      <mesh key={i} position={[(rnd(i + 1) - 0.5) * 34 + Math.sin(t + i) * 0.4, 16 - ((rnd(i + 7) * 16 + t * 2) % 16), 4 + (rnd(i + 99) - 0.5) * 20]}>
        <sphereGeometry args={[0.07, 6, 4]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    ))}
  </group>
);

/* ---------- worlds ---------- */
const Living: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Room w={28} d={20} h={10} wall="#fde7c8" floor="#9a6b45" windowLight />
    <XmasTree pos={[9, 0, -6]} t={t} />
    <mesh position={[-8, 1.5, -7.6]} castShadow>
      <boxGeometry args={[7, 3, 3]} />
      <meshStandardMaterial color="#0f766e" roughness={0.9} />
    </mesh>
    <mesh position={[-8, 3.6, -8.9]} castShadow>
      <boxGeometry args={[7, 2.4, 0.8]} />
      <meshStandardMaterial color="#115e59" roughness={0.9} />
    </mesh>
    {Array.from({ length: 9 }).map((_, i) => (
      <mesh key={i} position={[-12 + i * 3, 8.6 - Math.sin((i % 3) * 1.4) * 0.4, -9.6]}>
        <sphereGeometry args={[0.2, 8, 6]} />
        <meshBasicMaterial color={(i + Math.floor(t * 2)) % 2 ? "#fde047" : "#ef4444"} toneMapped={false} />
      </mesh>
    ))}
  </group>
);

const Garage: React.FC = () => (
  <group>
    <Room w={24} d={18} h={9} wall="#cbd5e1" floor="#64748b" windowLight={false} />
    <Car x={-6} z={-3} rotY={0.1} color="#ef4444" />
    {[3, 6].map((x) => (
      <mesh key={x} position={[x + 2, 1, -7]} castShadow>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#d6a35c" roughness={0.9} />
      </mesh>
    ))}
  </group>
);

/** kitchen-side door with a cat flap (flap open 0..1); door front at z=-9.7 */
const CatFlapDoor: React.FC<{ x: number; flap: number }> = ({ x, flap }) => (
  <group position={[x, 0, -9.7]}>
    <mesh position={[0, 4, 0]}>
      <boxGeometry args={[4, 8, 0.3]} />
      <meshStandardMaterial color="#92400e" roughness={0.8} />
    </mesh>
    <mesh position={[0, 1.2, 0.16]}>
      <boxGeometry args={[2.0, 1.8, 0.05]} />
      <meshStandardMaterial color="#1f2937" />
    </mesh>
    <group position={[0, 2.1, 0.2]} rotation={[-flap * 1.2, 0, 0]}>
      <mesh position={[0, -0.85, 0]}>
        <boxGeometry args={[1.9, 1.7, 0.06]} />
        <meshStandardMaterial color="#94a3b8" transparent opacity={0.8} />
      </mesh>
    </group>
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const DUSK = { top: "#1e1b4b", bottom: "#f97316", fog: "#4c3a6b" };
const ROOM = { top: "#fde7c8", bottom: "#fde7c8", fog: "#fde7c8" };

/* dinner seats */
const G_POS: V3 = [-3, 0, -3.2];
const ME_POS: V3 = [0, 0, -3.2];
const PO_POS: V3 = [3, 0, -3.2];
const W_POS: V3 = [6.2, 0, 0.3];
const D_POS: V3 = [-6.4, 1.4, 0.3];

/* ---------- scenes ---------- */
const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let world: "town" | "home" | "dinner" | "garage" | "door" = "town";
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0: {
      // hook: close-up of a dog, mouth zipped, "1 SENTENCE / YEAR"
      const b = ev(0);
      cam = { pos: mix3(p, [0.4, 3.6, 9.5], [0.3, 3.5, 7.5]), look: [0, 3.0, 2], fov: 56 };
      actors = (
        <>
          <Dog pos={[0, 0, 1]} t={t} jawOpen={t < b ? Math.abs(Math.sin(t * 9)) * 0.7 : 0} shock={t > b} />
          <Sign text="1 SENTENCE" pos={[0, 1.5, 3.2]} h={0.7} bg="#fde047" scale={pop(t, b - 0.4)} />
          <Sign text="PER YEAR" pos={[0, 0.8, 3.2]} h={0.55} bg="#ffffff" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 1: {
      cam = { pos: mix3(p, [0.4, 6.2, 19], [0.3, 6.0, 17]), look: [0, 3.8, 4], fov: 60 };
      actors = (
        <>
          <Dog pos={[-3.2, 0, 6]} t={t} rotY={0.3} color="#f5f5f4" spot="#a8a29e" />
          <Cat pos={[3.2, 0, 6]} t={t} rotY={-0.3} color="#f59e0b" />
          {[[-5.5, 3.2], [-1.2, 3], [1.4, 3.2], [5.4, 3]].map(([x, z], i) => (
            <Character key={i} look={i === 3 ? LEE : KIDS[i % 3]} t={t} phase={i} pos={[x, 0, z]} rotY={-x * 0.06} mood={i % 2 ? "neutral" : "happy"} pitch={0.25} />
          ))}
          <Sign text="DAY 364..." pos={[0, 7.4, 3]} h={0.9} bg="#ffffff" scale={pop(t, s + 0.2)} />
        </>
      );
      break;
    }
    case 2: {
      const b = ev(1);
      cam = { pos: mix3(p, [0.4, 5.0, 13], [0.3, 4.8, 11.5]), look: [0, 3.8, 4], fov: 58 };
      actors = (
        <>
          <Bench x={0} z={3.5} />
          <Character look={LEE} t={t} pos={[-1.6, -0.1, 3.8]} sit mood={t > b ? "sad" : "happy"} armsForward={0.6} />
          <FishBowl pos={[1.3, 3.0, 4.3]} t={t} talk={t > b - 0.6 && t < b + 0.4} />
          <Sign text="BLUB." pos={[1.3, 5.2, 4.3]} h={0.8} bg="#bae6fd" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 3: {
      const b = ev(2);
      const run = lin(t, b, e);
      cam = { pos: mix3(p, [0.4, 5.4, 15], [0.3, 5.3, 13.5]), look: [0, 4.0, 4], fov: 58 };
      actors = (
        <>
          <Cat pos={[1.8, 0, 5]} rotY={-0.4} t={t} color="#334155" talk={t < b} smug />
          <Character look={FINCH} t={t} pos={[-2 - run * 9, 0, 5]} rotY={t > b ? -Math.PI / 2 : 0.4} run={t > b} mood={t > b ? "scared" : "shock"} startle={lin(t, s + 0.5, s + 0.9)} />
          <Sign text="SOLD" pos={[-3, 6.8, 2]} h={1.0} bg="#ef4444" fg="#ffffff" scale={pop(t, b + 0.15)} />
        </>
      );
      break;
    }
    case 4: {
      const beats = [s + 0.45, s + 1.05, s + 1.6];
      cam = { pos: mix3(p, [0.4, 4.6, 14], [0.3, 4.5, 12.5]), look: [0, 3.2, 4], fov: 58 };
      actors = (
        <>
          <Dog pos={[-2.4, 0, 4]} rotY={0.5} t={t} color="#78350f" spot="#451a03" jawOpen={t > beats[0] && t < beats[0] + 0.35 ? 0.9 : t > beats[2] && t < beats[2] + 0.35 ? 0.9 : 0} />
          <Dog pos={[2.4, 0, 4]} rotY={-0.5} t={t} color="#fde68a" spot="#d97706" jawOpen={t > beats[1] && t < beats[1] + 0.35 ? 0.9 : 0} />
          <Ball pos={[0, 0.5 + Math.abs(Math.sin(t * 5)) * 1.5, 5.5]} t={t} />
          <Sign text="BALL?" pos={[-1.7, 5.0, 4.5]} h={0.7} bg="#ffffff" scale={pop(t, beats[0])} />
          <Sign text="BALL!" pos={[1.7, 5.0, 4.5]} h={0.7} bg="#fde047" scale={pop(t, beats[1])} />
          <Sign text="BALL." pos={[0, 3.6, 6.2]} h={0.7} bg="#ffffff" scale={pop(t, beats[2])} />
        </>
      );
      break;
    }
    case 5: {
      world = "home";
      cam = { pos: mix3(p, [0.4, 5.2, 15], [0.3, 5.0, 13.5]), look: [0, 3.8, 3], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.4, 0, 3.5]} rotY={0.4} mood="happy" gaze={1} />
          <Dog pos={[2.0, 0, 3.5]} rotY={-0.5} t={t} wag={1} />
        </>
      );
      break;
    }
    case 6: {
      world = "home";
      cam = { pos: mix3(p, [0.2, 3.3, 7.5], [0.1, 3.2, 5.8]), look: [0, 2.9, 1.5], fov: 54 };
      actors = <Dog pos={[0, 0, 0]} t={t} wag={0} shock={t > ev(4)} />;
      break;
    }
    case 7: {
      world = "home";
      const k1 = (t - s) % 1.2;
      const bx = -2.6 + Math.sin((t - s) * 2.6) * 2.6;
      cam = { pos: mix3(p, [0.4, 5.6, 17], [0.3, 5.4, 15]), look: [0, 4.0, 3], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-3.6, 0, 3.5]} rotY={0.7} mood="laugh" startle={lin(k1, 0, 0.4)} />
          <Character look={POPPY} t={t} pos={[3.6, 0, 3.5]} rotY={-0.7} mood="laugh" armsUp={0.4} />
          <Ball pos={[bx * 0.6 + 1.5, 0.5 + Math.abs(Math.sin((t - s) * 2.6)) * 2.5, 4]} t={t} />
          <Vase pos={[0, 2.8, -4]} />
          <mesh position={[0, 1.4, -4]} castShadow>
            <boxGeometry args={[2, 2.8, 2]} />
            <meshStandardMaterial color="#a16207" />
          </mesh>
        </>
      );
      break;
    }
    case 8: {
      world = "home";
      const b = ev(5);
      const fly = lin(t, s, b);
      cam = { pos: mix3(p, [0.4, 4.6, 10], [0.3, 4.4, 8.5]), look: [0, 3.4, -2], fov: 56 };
      sh = shake(t, b, 0.2, 0.4);
      actors = (
        <>
          <mesh position={[0, 1.4, -3]} castShadow>
            <boxGeometry args={[2, 2.8, 2]} />
            <meshStandardMaterial color="#a16207" />
          </mesh>
          {t < b ? <Vase pos={[0, 2.8, -3]} /> : <Vase pos={[0, 2.8, -3]} broken={lin(t, b, b + 0.8)} />}
          <Ball pos={[-4 + fly * 4, 2.5 + Math.sin(fly * Math.PI) * 2 + 1.5 * fly, 2 - fly * 5]} t={t} />
        </>
      );
      break;
    }
    case 9: {
      world = "home";
      cam = { pos: mix3(p, [0.4, 5.0, 13], [0.3, 4.8, 11]), look: [0, 3.8, 0], fov: 58 };
      actors = (
        <>
          <mesh position={[0, 1.4, -1]} castShadow>
            <boxGeometry args={[2, 2.8, 2]} />
            <meshStandardMaterial color="#a16207" />
          </mesh>
          <Vase pos={[0, 2.8, -1]} gum={lin(t, s + 0.6, s + 0.9) > 0 ? 1 : 0} flowers={false} />
          <Character look={ME} t={t} pos={[-3.2, 0, 1.5]} rotY={0.5} mood={t > ev(6) ? "smug" : "neutral"} />
          <Character look={POPPY} t={t} pos={[3.2, 0, 1.5]} rotY={-0.5} mood="smug" wave={lin(t, ev(6), ev(6) + 0.3) * 0.7} />
        </>
      );
      break;
    }
    case 10: {
      world = "home";
      const b = ev(7);
      cam = { pos: mix3(p, [0.4, 5.6, 15], [0.3, 5.4, 13]), look: [0, 4.6, 2], fov: 58 };
      actors = (
        <>
          <Sign text="XMAS DINNER" pos={[0, 6.6, 0]} h={0.9} bg="#dc2626" fg="#ffffff" scale={pop(t, s + 0.2)} />
          <Sign text="GRANDMA: 7PM" pos={[0, 5.7, 0]} h={0.7} bg="#ffffff" scale={pop(t, b)} />
          <Character look={ME} t={t} pos={[-2.2, 0, 3.5]} rotY={0.3} mood={t > b ? "scared" : "neutral"} startle={lin(t, b, b + 0.4)} />
          <Character look={POPPY} t={t} pos={[2.2, 0, 3.5]} rotY={-0.3} mood={t > b ? "scared" : "neutral"} startle={lin(t, b, b + 0.4)} />
        </>
      );
      break;
    }
    case 11: {
      world = "home";
      cam = { pos: mix3(p, [0.2, 3.3, 7.5], [0.1, 3.2, 5.8]), look: [0, 2.9, 1.5], fov: 54 };
      actors = <Dog pos={[0, 0, 0]} t={t} wag={0} jawOpen={Math.max(0, Math.sin(t * 9)) * 0.35} look={Math.sin(t * 1.5) * 0.5} />;
      break;
    }
    case 12: {
      world = "home";
      const P: V3 = [0, 0, 3];
      const h = headOf(P);
      cam = { pos: mix3(p, [0.3, h[1] + 0.2, h[2] + 7.5], [0.2, h[1] + 0.1, h[2] + 5.6]), look: [0, h[1], h[2]], fov: 56 };
      actors = <Character look={POPPY} t={t} pos={P} mood={p > 0.5 ? "scared" : "shock"} talk headTilt={0.1} />;
      break;
    }
    case 13: {
      world = "home";
      const b = ev(9);
      cam = { pos: mix3(p, [0.4, 5.0, 14], [0.3, 4.8, 12.5]), look: [0, 3.6, 3], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.0, 0, 3.5]} rotY={0.5} mood="smug" armsForward={0.9} />
          <Bacon pos={[-1.1, 3.3, 5.2]} />
          <Dog pos={[2.6, 0, 3.5]} rotY={-0.7} t={t} wag={2} jawOpen={0.4} />
          <Sign text="PLAN A" pos={[0, 8.0, 3]} h={1.0} bg="#fde047" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 14: {
      world = "home";
      const b = ev(10);
      cam = { pos: mix3(p, [0.3, 3.6, 9], [0.2, 3.4, 7.5]), look: [0, 2.6, 1.5], fov: 56 };
      actors = (
        <>
          <Dog pos={[0, 0, 0]} t={t} eat={t < b} wag={t < b ? 2 : 0} shock={t > b} />
          <Bacon pos={[0, 0.1, 2.4]} n={t < b ? Math.max(0, 6 - Math.floor((t - s) * 5)) : 0} />
        </>
      );
      break;
    }
    case 15: {
      world = "home";
      const b = ev(11);
      cam = { pos: mix3(p, [0.4, 5.2, 14], [0.3, 5.0, 12.5]), look: [0, 3.8, 3], fov: 58 };
      actors = (
        <>
          <Character look={POPPY} t={t} pos={[-2.0, 0, 3.5]} rotY={0.5} mood="happy" talk armsForward={0.9} />
          <Sign text="YOU LOOK YOUNG!" pos={[-0.8, 4.2, 5.4]} h={0.55} bg="#ffffff" rotY={0.4} scale={pop(t, s + 0.6)} />
          <Dog pos={[2.6, 0, 3.5]} rotY={-0.7} t={t} wag={0.3} look={0.3} />
          <Sign text="PLAN B" pos={[0, 8.0, 3]} h={1.0} bg="#fde047" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 16: {
      world = "home";
      cam = { pos: mix3(p, [0.4, 4.0, 9.5], [0.3, 3.8, 8]), look: [0, 2.0, 1.5], fov: 56 };
      actors = (
        <>
          <group position={[0, -0.9, 0]}>
            <Dog pos={[0, 0, 0]} t={t} sleep wag={0} />
          </group>
          {[0, 1].map((i) => (
            <mesh key={i} position={[-1 + i * 2, 0.03, 2]} rotation={[-Math.PI / 2, 0, i - 0.5]}>
              <planeGeometry args={[1.6, 1.1]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          ))}
          <Sign text="Zzz" pos={[1.6, 3.8 + ((t - s) % 1) * 0.6, 1.5]} h={0.7} bg="#e0e7ff" scale={pop(t, ev(12))} />
        </>
      );
      break;
    }
    case 17: {
      world = "garage";
      const b = ev(13);
      cam = { pos: mix3(p, [0.4, 5.2, 15], [0.3, 5.0, 13.5]), look: [0, 3.8, 2], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[2.4, 0, 3.5]} rotY={-0.4} mood="smug" walk={p > 0.5} />
          <Dog pos={[-1.6, 0, 3]} rotY={0.4} t={t} wag={0} look={0.5} />
          <Sign text="PLAN C" pos={[0, 8.0, 3]} h={1.0} bg="#fde047" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 18: {
      world = "home";
      const b = ev(14);
      const come = lin(t, b - 0.35, b + 0.2);
      cam = { pos: mix3(p, [0.4, 4.6, 6], [0.3, 4.4, 4.5]), look: [0, 2.8, -8], fov: 58 };
      actors = (
        <>
          <CatFlapDoor x={0} flap={Math.sin(come * Math.PI)} />
          {t > b - 0.35 && <Dog pos={[0, 0, -10.4 + come * 3.4]} t={t} santa wag={2} />}
          <Character look={POPPY} t={t} pos={[-3.6, 0, -3]} rotY={0.7} mood={t > b ? "shock" : "neutral"} startle={lin(t, b, b + 0.4)} />
        </>
      );
      break;
    }
    case 19: {
      world = "home";
      cam = { pos: mix3(p, [0.2, 3.6, 7.5], [0.1, 3.5, 6]), look: [0, 3.3, 1.5], fov: 54 };
      actors = <Dog pos={[0, 0, 0]} t={t} santa wag={2} look={Math.sin(t * 3) * 0.3} />;
      break;
    }
    case 20: {
      world = "door";
      const b = ev(16);
      cam = { pos: mix3(p, [0.4, 4.8, 13], [0.3, 4.6, 11]), look: [0, 4.0, -4], fov: 58 };
      actors = (
        <mesh position={[1.6, 4.0, -9.4]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshBasicMaterial color={t > b ? "#fde047" : "#a16207"} toneMapped={false} />
        </mesh>
      );
      break;
    }
    case 21: {
      world = "door";
      const P: V3 = [0, 0, -5.5];
      cam = { pos: mix3(p, [0.4, 5.0, 4], [0.3, 4.9, 2.5]), look: [0, 4.2, -5], fov: 58 };
      actors = (
        <>
          <Character look={GRANDMA} t={t} pos={P} mood="happy" armsForward={0.85} wave={0} />
          <Cat pos={[0, 2.5, -3.3]} t={t} pearls smug scale={0.85} />
        </>
      );
      break;
    }
    case 22: {
      world = "dinner";
      cam = { pos: mix3(p, [0.4, 7.4, 19], [0.3, 7.2, 17]), look: [0, 4.0, 0], fov: 60 };
      actors = <Vase pos={[0, 2.8, 0.5]} gum={1} />;
      break;
    }
    case 23: {
      world = "dinner";
      const h = headOf(G_POS);
      cam = { pos: mix3(p, [-2.7, h[1] + 0.3, h[2] + 8], [-2.8, h[1] + 0.2, h[2] + 6.2]), look: [-3, h[1] - 0.2, h[2]], fov: 56 };
      actors = <Vase pos={[0, 2.8, 0.5]} gum={1} />;
      break;
    }
    case 24: {
      world = "dinner";
      const b = ev(17);
      const lift = lin(t, s, s + 0.7);
      cam = { pos: mix3(p, [-1.4, 5.4, 9], [-1.3, 5.6, 7.5]), look: [-1.5, 4.6, 0], fov: 56 };
      actors = <Vase pos={[-1.5 * lift, 2.8 + lift * 1.4, 0.5 + lift * 0.4]} gum={t > b - 0.8 ? 2 : 1} t={t} />;
      break;
    }
    case 25: {
      world = "dinner";
      cam = { pos: mix3(p, [0.4, 7.0, 18], [0.3, 6.8, 16]), look: [1, 4.2, 0], fov: 60 };
      actors = <Vase pos={[-1.5, 4.2, 0.9]} gum={2} t={t} />;
      break;
    }
    case 26: {
      world = "dinner";
      const lk = t < s + (e - s) * 0.5 ? 0.9 : -0.9;
      cam = { pos: mix3(p, [0.5, 5.8, 10], [0.8, 5.6, 9]), look: [4.2, 4.2, -0.8], fov: 56 };
      actors = <Vase pos={[-1.5, 4.2, 0.9]} gum={2} t={t} />;
      void lk;
      break;
    }
    case 27: {
      world = "dinner";
      cam = { pos: mix3(p, [1.0, 5.3, 3.8], [1.6, 5.2, 3.4]), look: [5.1, 5.0, 1.0], fov: 52 };
      break;
    }
    case 28: {
      world = "dinner";
      const b = ev(19);
      cam = { pos: mix3(p, [1.2, 5.3, 3.7], [1.6, 5.2, 3.4]), look: [5.1, 5.0, 1.0], fov: 52 };
      sh = shake(t, b, 0.2, 0.4);
      break;
    }
    case 29: {
      world = "dinner";
      cam = { pos: mix3(p, [0.4, 6.4, 12], [0.3, 6.2, 10.5]), look: [1.5, 4.8, -2], fov: 58 };
      actors = <Vase pos={[-1.5, 4.2, 0.9]} gum={2} t={t} />;
      break;
    }
    case 30: {
      world = "dinner";
      const b = ev(21);
      cam = { pos: mix3(p, [1.5, 1.6, 4], [1.5, 1.5, 3.2]), look: [1.5, 2.2, -3], fov: 58 };
      actors = (
        <>
          {[-1, 1].map((sd) => {
            const x = 1.5 + sd * (0.9 - lin(t, b - 0.25, b) * 0.6);
            return (
              <mesh key={sd} position={[x, 2.1, -1.4]} rotation={[0, 0, sd * 0.4]}>
                <boxGeometry args={[0.45, 0.6, 0.45]} />
                <meshStandardMaterial color="#f1c27d" />
              </mesh>
            );
          })}
          <Sign text="*CLAP*" pos={[1.5, 2.9, -1.2]} h={0.4} bg="#fde047" scale={pop(t, b)} />
        </>
      );
      break;
    }
    case 31: {
      world = "dinner";
      cam = { pos: mix3(p, [-4.2, 4.2, 6], [-4.6, 4.1, 5]), look: [-6.4, 3.4, 0.3], fov: 54 };
      break;
    }
    case 32: {
      world = "dinner";
      const b = ev(23);
      cam = { pos: mix3(p, [-5.0, 3.9, 5.2], [-5.2, 3.8, 4.6]), look: [-6.4, 3.4, 0.3], fov: 52 };
      sh = shake(t, b, 0.2, 0.4);
      break;
    }
    case 33: {
      world = "dinner";
      const h = headOf(G_POS);
      cam = { pos: mix3(p, [-2.0, h[1] + 0.4, h[2] + 9], [-2.6, h[1] + 0.3, h[2] + 6.5]), look: [-2.6, h[1] - 0.4, h[2]], fov: 56 };
      break;
    }
    case 34: {
      world = "dinner";
      cam = { pos: mix3(p, [-1.5, 6.0, 12], [-1.4, 5.8, 10.5]), look: [-1.5, 5.0, -2], fov: 58 };
      actors = <Vase pos={[-3.5, 2.8, 0.5]} gum={2} t={t} />;
      break;
    }
    case 35: {
      world = "dinner";
      const b = ev(25);
      cam = { pos: mix3(p, [0.4, 6.6, 15], [0.3, 6.4, 13]), look: [0, 4.8, -1], fov: 58 };
      actors = (
        <>
          <Money pos={[ME_POS[0], 7.0, ME_POS[2] + 0.5]} t={t} scale={pop(t, s + 0.3)} />
          <Money pos={[PO_POS[0], 7.0, PO_POS[2] + 0.5]} t={t + 1} scale={pop(t, s + 0.5)} />
          <Sign text="$0" pos={[D_POS[0] + 1.5, 5.6, D_POS[2]]} h={0.6} bg="#fca5a5" scale={pop(t, b)} />
        </>
      );
      break;
    }
    default: {
      world = "home";
      cam = { pos: mix3(p, [0.4, 5.0, 14], [0.3, 4.8, 12]), look: [0, 3.8, 3], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 3.5]} rotY={0.3} mood="laugh" gaze={0} />
          <Dog pos={[2.0, 0, 3.5]} rotY={-0.3} t={t} santa wag={2} />
        </>
      );
    }
  }

  // dinner cast (always seated around the table; per-shot moods)
  let dinner: React.ReactNode = null;
  if (world === "dinner") {
    const frozen = k >= 25 && k <= 28;
    const tt = frozen ? s : t;
    const gMood: Mood = k === 23 ? "happy" : k === 24 ? "shock" : k === 33 ? "angry" : k === 34 ? "laugh" : k === 35 ? "happy" : k >= 25 && k <= 28 ? "shock" : k === 29 ? "neutral" : k === 32 ? "shock" : "happy";
    const kidMood: Mood = k <= 23 ? "neutral" : k <= 28 ? "scared" : k <= 30 ? "laugh" : k <= 33 ? "scared" : k === 34 ? "shock" : "laugh";
    const wStand = k >= 25 && k <= 28 ? lin(t, at(25), at(25) + 0.6) * 0.5 : 0;
    const wLook = k === 26 ? (t < s + (e - s) * 0.5 ? 1 : 0.4) : k >= 27 && k <= 28 ? 0 : -0.3;
    const wJaw = k === 27 ? lin(t, s + 0.2, e) * 0.8 : 0;
    dinner = (
      <>
        <Table />
        <Character look={GRANDMA} t={tt} pos={G_POS} mood={gMood} talk={k === 23 || k === 34} armsForward={k === 24 || (k >= 25 && k <= 29) ? 0.9 : 0} armsUp={k === 34 ? lin(t, ev(24), ev(24) + 0.3) : 0} />
        <Character look={ME} t={tt} pos={ME_POS} mood={kidMood} armsUp={k === 29 || k === 35 ? 0.9 : 0} jump={k === 29} />
        <Character look={POPPY} t={tt} pos={PO_POS} mood={kidMood} armsUp={k === 29 || k === 35 ? 0.9 : 0} jump={k === 29} />
        <mesh position={[W_POS[0], 0.8, W_POS[2]]} castShadow>
          <boxGeometry args={[2.6, 1.6, 2.6]} />
          <meshStandardMaterial color="#7c2d12" />
        </mesh>
        <Dog pos={[W_POS[0], 1.6, W_POS[2]]} rotY={-Math.PI / 2 + 0.6} t={t} santa stand={wStand} look={wLook} jawOpen={wJaw} talk={k === 28} wag={k === 29 || k === 35 ? 2 : 0.3} shock={k === 32 || k === 31} />
        <mesh position={[D_POS[0], 0.7, D_POS[2]]} castShadow>
          <boxGeometry args={[2.4, 1.4, 2.4]} />
          <meshStandardMaterial color="#7c2d12" />
        </mesh>
        <Cat pos={D_POS} rotY={Math.PI / 2 - 0.6} t={t} pearls smug={k !== 35} talk={k === 32} look={k >= 31 ? 0.4 : 0} />
        {k !== 22 && k !== 23 && k !== 24 && k !== 25 && k !== 26 && k !== 29 && k !== 34 && <Vase pos={[0, 2.8, 0.5]} gum={1} />}
      </>
    );
  }

  const sky = world === "door" ? DUSK : world === "town" ? SKY : ROOM;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      {world === "door" ? <DuskLights k={0.7} /> : <HQLights warm={world !== "town"} dim={world === "garage"} />}
      {world === "town" && <TownHQ t={t} />}
      {(world === "home" || world === "dinner") && <Living t={t} />}
      {world === "garage" && <Garage />}
      {world === "door" && (
        <>
          <TownHQ t={t} sky={false} />
          <HouseHQ x={0} z={-14} wall="#fca5a5" roof="#4f9d48" seed={21} w={12} h={9} />
          <Snow t={t} />
          <pointLight position={[0, 6, -7]} intensity={30} distance={14} color="#fde68a" />
        </>
      )}
      {dinner}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze6 = t > ev(4) && t < end(6) + 0.1;
  const freeze25 = t > at(25) + 0.7 && t < end(26);
  const danger = (t > at(27) && t < end(28)) || (t > at(32) && t < end(32)) ? 0.05 + Math.max(0, Math.sin(t * 8)) * 0.1 : 0;
  const speed = interpolate(t, [at(18), at(18) + 0.15, end(18) - 0.2, end(18)], [0, 0.5, 0.5, 0], clamp);
  const outro = interpolate(t, [end(36) + 0.05, end(36) + 0.35], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#fde7c8" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze6 || freeze25) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={Math.min(1, speed)} />
      <ColorFlash t={t} at={ev(5)} color="#ffffff" peak={0.6} />
      <ColorFlash t={t} at={ev(19)} color="#fde047" peak={0.55} dur={0.35} />
      <ColorFlash t={t} at={ev(23)} color="#ef4444" peak={0.4} dur={0.35} />
      <ColorFlash t={t} at={ev(24)} color="#86efac" peak={0.45} dur={0.35} />
      <ImpactText t={t} at={ev(2)} text="NOPE" color="#fca5a5" />
      <FreezeLabel t={t} from={ev(4)} to={end(6) + 0.1} text="Waffles, the witness:" />
      <ImpactText t={t} at={ev(5)} text="OOPS" color="#fde047" />
      <ImpactText t={t} at={ev(8)} text="SNITCH?!" color="#fca5a5" />
      <ImpactText t={t} at={ev(15)} text="HO HO NO" color="#fca5a5" />
      <FreezeLabel t={t} from={at(25) + 0.7} to={end(26)} text="Everyone, 0 breaths:" />
      <ImpactText t={t} at={ev(19)} text="BACON?!" color="#fde047" dur={1.3} />
      <ImpactText t={t} at={ev(22)} text="WAIT WHAT" color="#fca5a5" />
      <ImpactText t={t} at={ev(24)} text="FINALLY!" color="#86efac" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Your pet's sentence? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
