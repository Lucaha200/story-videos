import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Character, Desk, Look, Room } from "./lib/three-parts";
import { HQLights, HouseHQ, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";
import { grass, rep } from "./lib/textures";

/* Story: "laugh-balloons" – every laugh makes a balloon pop out of your mouth. ~97 s, long-form like the owner's example. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];
const lin = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], clamp);

const ME: Look = { skin: "#c68642", shirt: "#3b82f6", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#2b1a10", hairStyle: "short", seed: 21, acc: ["headphones"], accColor: "#111111" };
const NOAH: Look = { skin: "#f1c27d", shirt: "#dc2626", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#22314f", "#58709c"], hair: "#6b4226", hairStyle: "messy", seed: 37 };
const NOAH_RED: Look = { ...NOAH, skin: "#ef7b6b" };
const GIRL: Look = { skin: "#f1c27d", shirt: "#f472b6", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#f5d76e", hairStyle: "long", seed: 55 };
const GUY: Look = { skin: "#8d5524", shirt: "#f97316", shirtStyle: "plaid", accent: "#ffd54a", jeans: ["#3a3a40", "#6a6a72"], hair: "#111111", hairStyle: "bald", seed: 44 };
const TEACH: Look = { skin: "#f1c27d", shirt: "#64748b", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#9ca3af", hairStyle: "short", seed: 81, acc: ["glasses"] };
const FIRE: Look = { skin: "#c68642", shirt: "#c9a227", shirtStyle: "plain", accent: "#ffffff", jeans: ["#3d3a2a", "#5d5a40"], hair: "#111111", hairStyle: "short", seed: 91, acc: ["cap"], accColor: "#b91c1c" };
const KIDS: Look[] = [
  { skin: "#f1c27d", shirt: "#22c55e", shirtStyle: "plain", accent: "#fff", jeans: ["#22314f", "#58709c"], hair: "#e0a040", hairStyle: "short", seed: 12, acc: ["cap"], accColor: "#2563eb" },
  { skin: "#8d5524", shirt: "#a855f7", shirtStyle: "hoodie", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#111", hairStyle: "long", seed: 13 },
  { skin: "#c68642", shirt: "#eab308", shirtStyle: "plaid", accent: "#fff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#3b2a1a", hairStyle: "messy", seed: 14 },
  { skin: "#f1c27d", shirt: "#0ea5e9", shirtStyle: "plain", accent: "#fff", jeans: ["#3a3a40", "#6a6a72"], hair: "#b45309", hairStyle: "short", seed: 15, acc: ["backpack"], accColor: "#f43f5e" },
];
const BCOL = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#14b8a6"];
const CROWD_POS: [number, number][] = [[-6, 1], [-3.2, 2.2], [3.4, 1.8], [6.2, 0.8], [8.8, 2.6]];

/* ---------- set pieces ---------- */
const Balloon: React.FC<{ pos: V3; size?: number; color?: string; string?: number }> = ({ pos, size = 1, color = "#ef4444", string = 1.6 }) => (
  <group position={pos} scale={size}>
    <mesh castShadow scale={[1, 1.18, 1]}>
      <sphereGeometry args={[0.6, 28, 20]} />
      <meshStandardMaterial color={color} roughness={0.25} metalness={0.05} />
    </mesh>
    <mesh position={[0.2, 0.3, 0.45]} scale={[0.5, 0.8, 0.3]}>
      <sphereGeometry args={[0.2, 12, 8]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
    </mesh>
    <mesh position={[0, -0.74, 0]}>
      <coneGeometry args={[0.1, 0.16, 10]} />
      <meshStandardMaterial color={color} />
    </mesh>
    <mesh position={[0, -0.8 - string / 2, 0]}>
      <cylinderGeometry args={[0.015, 0.015, string, 4]} />
      <meshBasicMaterial color="#f5f5f5" />
    </mesh>
  </group>
);

/** a balloon that pops out of a mouth at t0, inflates and floats up */
const MouthBalloon: React.FC<{ t: number; t0: number; mouth: V3; size?: number; color?: string; rise?: number; grow?: number }> = ({ t, t0, mouth, size = 1, color = "#ef4444", rise = 1.8, grow = 0.35 }) => {
  const k = t - t0;
  if (k < 0) return null;
  const s = interpolate(k, [0, grow * 0.6, grow], [0.1, size * 1.12, size], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const y = mouth[1] + s * 0.9 + Math.max(0, k - grow) * rise;
  const sway = Math.sin(k * 2.3 + t0) * 0.25 * Math.min(1, k);
  return <Balloon pos={[mouth[0] + sway, y, mouth[2] + 0.4]} size={s} color={color} string={0.6} />;
};

/** mouth position of a full-size Character standing at pos facing +z */
const mouthOf = (p: V3, scale = 1): V3 => [p[0], p[1] + 5.25 * scale, p[2] + 0.75 * scale];

const Pine: React.FC<{ x: number; z: number; s?: number }> = ({ x, z, s = 1 }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 1, 0]} castShadow>
      <cylinderGeometry args={[0.35, 0.45, 2, 8]} />
      <meshStandardMaterial color="#6b4226" roughness={0.9} />
    </mesh>
    {[0, 1, 2].map((i) => (
      <group key={i}>
        <mesh position={[0, 3 + i * 2, 0]} castShadow>
          <coneGeometry args={[3 - i * 0.8, 3.2, 10]} />
          <meshStandardMaterial color="#1f5f3a" roughness={0.8} />
        </mesh>
        <mesh position={[0, 3.8 + i * 2, 0]}>
          <coneGeometry args={[(3 - i * 0.8) * 0.62, 1.4, 10]} />
          <meshStandardMaterial color="#f4f8ff" roughness={0.6} />
        </mesh>
      </group>
    ))}
  </group>
);

/** falling snow in a box around the scene */
const Snow: React.FC<{ t: number; n?: number; cx: number; cz: number; wind?: number }> = ({ t, n = 900, cx, cz, wind = 1.5 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.SphereGeometry(0.07, 6, 4), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff" }), []);
  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const sp = 2 + random(`sv${i}`) * 2;
      const y = 22 - ((random(`sy${i}`) * 22 + t * sp) % 22);
      const x = cx - 22 + ((random(`sx${i}`) * 44 + t * wind) % 44);
      const z = cz - 18 + random(`sz${i}`) * 30;
      d.position.set(x + Math.sin(t * 2 + i) * 0.3, y, z);
      const sc = 0.6 + random(`ss${i}`) * 1.2;
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      ref.current!.setMatrixAt(i, d.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [t, n, cx, cz, wind]);
  return <instancedMesh ref={ref} args={[geo, mat, n]} />;
};

const Fog: React.FC<{ color: string; near: number; far: number }> = ({ color, near, far }) => {
  const { scene } = useThree();
  scene.fog = new THREE.Fog(color, near, far);
  return null;
};

/* lake world: shore (crowd) at z≈10, lake centred at (0,0,-8) */
const FLOE0: V3 = [0, 0, -6];
const Lake: React.FC<{ broken: number; floe: V3 }> = ({ broken, floe }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial map={rep(grass(), 40, 40)} color="#f1f5fb" roughness={0.95} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -8]} receiveShadow>
      <circleGeometry args={[15, 48]} />
      <meshStandardMaterial color="#cfe8f7" roughness={0.15} metalness={0.1} />
    </mesh>
    {broken > 0 && (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[floe[0], 0.05, floe[2]]}>
        <circleGeometry args={[1.5 + broken * 4.5, 40]} />
        <meshStandardMaterial color="#14385a" roughness={0.1} metalness={0.3} />
      </mesh>
    )}
    <mesh position={[floe[0], 0.12, floe[2]]} receiveShadow castShadow>
      <cylinderGeometry args={[1.9, 2.1, 0.3, 7]} />
      <meshStandardMaterial color="#e2f2fb" roughness={0.2} />
    </mesh>
    {broken <= 0 &&
      Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, (i / 7) * Math.PI * 2 + 0.3]} position={[floe[0], 0.06, floe[2]]}>
          <planeGeometry args={[0.08, 8]} />
          <meshBasicMaterial color="#5b7f99" />
        </mesh>
      ))}
    {[[-14, -18, 1.2], [-6, -22, 1], [4, -21, 1.3], [13, -17, 1], [-19, -6, 0.9], [19, -6, 1.1], [-17, 16, 1], [18, 15, 1.2], [24, 4, 1]].map(([x, z, s], i) => (
      <Pine key={i} x={x} z={z} s={s} />
    ))}
    <HouseHQ x={-26} z={22} wall="#f3e46c" roof="#f4f8ff" seed={6} rotY={Math.PI} />
    <HouseHQ x={26} z={24} wall="#2ec7ef" roof="#f4f8ff" seed={5} rotY={Math.PI} />
  </group>
);

const Sled: React.FC<{ pos: V3 }> = ({ pos }) => (
  <group position={pos}>
    <mesh position={[0, 0.35, 0]} castShadow>
      <boxGeometry args={[1.2, 0.2, 2.2]} />
      <meshStandardMaterial color="#dc2626" roughness={0.4} />
    </mesh>
    {[-0.5, 0.5].map((x) => (
      <mesh key={x} position={[x, 0.12, 0]}>
        <boxGeometry args={[0.1, 0.12, 2.4]} />
        <meshStandardMaterial color="#444" metalness={0.6} roughness={0.3} />
      </mesh>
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
const SNOWSKY = { top: "#9fb2c8", bottom: "#e9eef5", fog: "#e3e9f1" };
const ROOMSKY = { top: "#efe8d8", bottom: "#efe8d8", fog: "#efe8d8" };

const Crowd: React.FC<{ t: number; panic?: boolean; cheer?: boolean; z?: number; stare?: boolean }> = ({ t, panic, cheer, z = 12, stare }) => (
  <>
    {CROWD_POS.map(([x, dz], i) => (
      <Character key={i} look={KIDS[i % 4]} t={t} phase={i * 0.7} pos={[x, 0, z + dz]} rotY={Math.PI + (x > 0 ? 0.25 : -0.25)}
        flail={panic} armsUp={cheer} jump={cheer} mood={panic ? "shock" : cheer ? "happy" : stare ? "shock" : "neutral"} talk={panic || cheer} />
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
  let world: "town" | "class" | "lake" = "town";
  let snow = 0;
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  const crack = ev(8);
  const broken = lin(t, crack, crack + 0.8);
  const floe: V3 = [FLOE0[0] - lin(t, crack, at(30), 0, 3.5), 0, FLOE0[2] - lin(t, crack, at(30), 0, 4)];
  const noahOnFloe: V3 = [floe[0], 0.27, floe[2]];

  switch (k) {
    case 0: {
      const P: V3 = [0, 0, 4];
      cam = { pos: mix3(p, [1.5, 5.4, 12.5], [0.8, 5.8, 10.5]), look: [0, 5.6, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} mood="happy" talk={t < ev(0) - 0.2} headTilt={-0.1} />
          <MouthBalloon t={t} t0={ev(0)} mouth={mouthOf(P)} size={1.2} color="#ef4444" />
        </>
      );
      break;
    }
    case 1:
    case 2: {
      const big = k === 2;
      const P: V3 = big ? [2, 0, 4] : [-2, 0, 4];
      cam = big
        ? { pos: mix3(p, [3, 5, 14], [3.4, 7, 16]), look: [2, 7, 4], fov: 60 }
        : { pos: mix3(p, [-1.5, 5.2, 11], [-1.8, 5.4, 10]), look: [-2, 5.6, 4], fov: 56 };
      actors = big ? (
        <>
          <Character look={GUY} t={t} pos={P} mood="happy" talk armsUp={lin(t, s + 0.3, s + 0.6)} />
          <MouthBalloon t={t} t0={ev(2) - 0.3} mouth={mouthOf(P)} size={3.2} color="#3b82f6" rise={0.6} grow={0.6} />
        </>
      ) : (
        <>
          <Character look={GIRL} t={t} pos={P} mood="happy" talk />
          {[0, 0.35, 0.7, 1.05].map((d, i) => (
            <MouthBalloon key={i} t={t} t0={at(1) + 0.4 + d} mouth={mouthOf(P)} size={0.35} color={BCOL[i + 2]} rise={2.4} />
          ))}
        </>
      );
      break;
    }
    case 3: {
      const lift = lin(t, s + 0.4, e, 0, 9);
      cam = { pos: mix3(p, [6, 4, 16], [5, 6, 18]), look: [2, 6 + lift * 0.7, 4], fov: 62 };
      actors = (
        <group position={[2, lift, 4]}>
          <Character look={GUY} t={t} pos={[0, 0, 0]} mood="shock" flail armsUp={1} />
          <Balloon pos={[0, 9.4, 0.3]} size={3.6} color="#3b82f6" string={1.2} />
        </group>
      );
      break;
    }
    case 4: {
      cam = { pos: mix3(p, [0, 5, 13], [0, 5.2, 11.5]), look: [0, 5, 4], fov: 58 };
      actors = (
        <>
          <Character look={KIDS[0]} t={t} pos={[-2, 0, 4]} rotY={0.4} mood="happy" armsForward={0.6} />
          <Character look={KIDS[1]} t={t} pos={[2, 0, 4]} rotY={-0.4} mood="happy" armsForward={0.6} />
          <MouthBalloon t={t} t0={at(4) + 1.4} mouth={mouthOf([-2, 0, 4])} size={0.2} color="#f59e0b" rise={1.5} />
          <MouthBalloon t={t} t0={at(4) + 1.8} mouth={mouthOf([2, 0, 4])} size={0.2} color="#22c55e" rise={1.5} />
        </>
      );
      break;
    }
    case 5:
    case 6: {
      world = "class";
      cam = k === 5
        ? { pos: mix3(p, [1, 5.4, 12], [0.6, 5.6, 9.5]), look: [0, 5.4, -4], fov: 58 }
        : { pos: mix3(p, [6, 7, 16], [4, 7.5, 18]), look: [0, 5, 0], fov: 64 };
      const laughs = k === 6;
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, -4]} mood="happy" talk wave={k === 5 ? lin(t, s + 0.2, s + 0.5) : 0} armsUp={laughs ? lin(t, s, s + 0.3) : 0} />
          {laughs && (
            <>
              <Character look={TEACH} t={t} pos={[-8, 0, -5]} rotY={0.6} mood="happy" talk />
              {[[-7, 4.4], [0, 4.4], [7, 4.4], [-7, 9.4], [7, 9.4]].map(([x, z], i) => (
                <React.Fragment key={i}>
                  <Character look={KIDS[i % 4]} t={t} phase={i} pos={[x, 0, z]} rotY={Math.PI} mood="happy" talk />
                  <MouthBalloon t={t} t0={at(6) + 0.5 + i * 0.45} mouth={[x, 5.25, z - 0.75]} size={0.8} color={BCOL[i]} rise={1.6} />
                </React.Fragment>
              ))}
              <MouthBalloon t={t} t0={at(6) + 0.6} mouth={[-8, 5.25, -4.3]} size={0.9} color={BCOL[6]} rise={1.6} />
            </>
          )}
        </>
      );
      break;
    }
    case 7:
    case 8:
    case 9:
    case 10: {
      world = "class";
      const NP: V3 = [2.2, 0, 4.4];
      if (k === 7) cam = { pos: mix3(p, [6, 5.6, 14], [5, 5.4, 12]), look: [1, 5, 4], fov: 58 };
      if (k === 8) cam = { pos: mix3(p, [2.6, 5.5, 10.2], [2.4, 5.6, 9.2]), look: [2.2, 5.6, 4.4], fov: 54 };
      if (k === 9) cam = { pos: [5, 5.6, 17], look: [0, 3.5, 4], fov: 62 };
      if (k === 10) cam = { pos: mix3(p, [2.6, 5.6, 9.4], [2.4, 5.6, 8.4]), look: [2.2, 5.7, 4.4], fov: 50 };
      const fall = lin(t, at(9) + L[9].dur * 0.7, at(9) + L[9].dur * 0.85);
      actors = (
        <>
          <Character look={NOAH} t={t} pos={NP} mood={k === 10 && t > at(10) + 0.9 ? "happy" : "neutral"} headTilt={k === 10 ? 0.08 : 0} />
          {(k === 7 || k === 9) && (
            <Character look={ME} t={t} pos={[-2.4, k === 9 ? -fall * 1.2 : 0, k === 9 ? 6 : 4.6]} rotY={k === 9 ? 0.3 : 0.6}
              pitch={k === 9 ? fall * 1.45 : 0} mood={k === 9 ? (fall > 0 ? "shock" : "happy") : "happy"} talk={k === 7}
              flail={k === 9 && fall > 0 && fall < 1} wave={k === 9 && fall === 0 ? 1 : 0} />
          )}
        </>
      );
      if (k === 9) sh = shake(t, ev(4), 0.15, 0.3);
      break;
    }
    case 11: {
      world = "lake";
      snow = 0.7;
      cam = { pos: mix3(p, [0, 7, 22], [0, 6, 18]), look: [0, 3, -6], fov: 62 };
      actors = <Character look={NOAH} t={t} pos={[3, 0, 6]} rotY={Math.PI} walk phase={0.4} />;
      break;
    }
    case 12: {
      world = "lake";
      snow = 0.8;
      const z = interpolate(t, [s, e], [3, -4.6], clamp);
      cam = { pos: mix3(p, [5, 4.5, 12], [4, 5, 9]), look: [0, 3, -3], fov: 58 };
      actors = (
        <>
          <Character look={NOAH} t={t} pos={[0, 0, z]} rotY={Math.PI} walk />
          <Sled pos={[0.4, 0.05, -7.5]} />
        </>
      );
      break;
    }
    case 13:
    case 14: {
      world = "lake";
      snow = 0.7;
      if (k === 13) {
        cam = { pos: mix3(p, [0, 5, 3], [0, 5.2, 4.5]), look: [0, 4.6, 12], fov: 58 };
        actors = <Crowd t={t} stare z={11} />;
      } else {
        cam = { pos: [3.4, 4.2, 1], look: [0, 3.2, -5.6], fov: 58 };
        sh = shake(t, crack, 0.3, 0.5);
        actors = (
          <>
            <Character look={NOAH} t={t} pos={[0, 0.27, -5.6]} rotY={0.4} mood="shock" startle={lin(t, crack, crack + 0.4)} />
            <Sled pos={[0.8, 0.3, -6.8]} />
          </>
        );
      }
      break;
    }
    case 15:
    case 16:
    case 17: {
      world = "lake";
      snow = 0.9;
      if (k === 15) {
        cam = { pos: mix3(p, [4, 7, 8], [3, 8, 10]), look: [floe[0], 1, floe[2]], fov: 58 };
        actors = <Character look={NOAH} t={t} pos={noahOnFloe} rotY={0.3} mood="shock" flail={0.5} />;
      } else if (k === 16) {
        cam = { pos: mix3(p, [1.6, 5.6, 4.4], [1.4, 5.7, 5.4]), look: [0, 5.6, 11], fov: 56 };
        actors = (
          <>
            <Character look={FIRE} t={t} pos={[0, 0, 11]} rotY={Math.PI} mood="neutral" talk wave={lin(t, s + 1.5, s + 1.8)} />
            <Crowd t={t} z={12.5} stare />
          </>
        );
      } else {
        cam = { pos: mix3(p, [0, 5, 2], [0, 5.5, 0]), look: [0, 4, 12], fov: 62 };
        sh = [Math.sin(t * 30) * 0.05, 0];
        actors = (
          <>
            <Character look={FIRE} t={t} pos={[-1.5, 0, 10.5]} rotY={Math.PI} mood="shock" flail />
            <Crowd t={t} panic z={11.5} />
          </>
        );
      }
      break;
    }
    case 18:
    case 19:
    case 25: {
      world = "lake";
      snow = 0.6;
      const MP: V3 = [0, 0, 10];
      cam = { pos: mix3(p, [-0.4, 5.6, 4.2], [-0.3, 5.6, 5.4]), look: [0, 5.7, 10], fov: 52 };
      actors = <Character look={ME} t={t} pos={MP} rotY={Math.PI} mood={k === 18 ? "shock" : k === 19 ? "happy" : "neutral"} headTilt={k === 25 ? 0.15 : 0} />;
      break;
    }
    case 20:
    case 22: {
      world = "lake";
      snow = 0.7;
      cam = { pos: mix3(p, [3.5, 4.6, 16], [3, 5, 14.5]), look: [floe[0], 3, floe[2]], fov: 56 };
      sh = k === 20 ? shake(t, at(20), 0.08, 0.3) : [0, 0];
      actors = (
        <>
          <Character look={ME} t={t} pos={[0.5, 0, 10]} rotY={Math.PI} mood="shout" talk armsForward={0.7} />
          <Character look={NOAH} t={t} pos={noahOnFloe} rotY={0.2} mood="neutral" />
        </>
      );
      break;
    }
    case 21:
    case 23:
    case 24:
    case 28:
    case 29: {
      world = "lake";
      snow = 0.6;
      const giggle = k === 23 && t > at(23) + 0.2 && t < at(23) + 1.2;
      const red = k === 28 || k === 29;
      const fc: V3 = [noahOnFloe[0], noahOnFloe[1] + 5.6, noahOnFloe[2]];
      cam = k === 24
        ? { pos: [floe[0] + 5, 4.5, floe[2] + 7], look: [floe[0], 2.6, floe[2]], fov: 56 }
        : { pos: mix3(p, [fc[0] + 0.4, fc[1], fc[2] + 5.2], [fc[0] + 0.3, fc[1], fc[2] + (red ? 3.6 : 4.4)]), look: fc, fov: 52 };
      if (k === 24) sh = shake(t, ev(13), 0.2, 0.4);
      if (red) sh = [Math.sin(t * 60) * 0.03 * lin(t, at(28), end(29)), 0];
      actors = (
        <>
          <Character look={red ? NOAH_RED : NOAH} t={t} pos={noahOnFloe} rotY={0} mood={giggle ? "happy" : "neutral"}
            talk={giggle} headTilt={red ? Math.sin(t * 40) * 0.03 : 0} />
          {k === 23 && <MouthBalloon t={t} t0={ev(12)} mouth={mouthOf(noahOnFloe)} size={0.25} color="#f59e0b" rise={1} />}
        </>
      );
      break;
    }
    case 26:
    case 27: {
      world = "lake";
      snow = 0.5;
      const flap = 0.5 + Math.sin(t * 14) * 0.5;
      cam = k === 26
        ? { pos: mix3(p, [0.5, 4.8, 3.5], [0.4, 5, 5]), look: [0, 4.2, 10], fov: 56 }
        : { pos: mix3(p, [-12, 6, 7], [-13, 6.5, 9]), look: [0, 3.8, 12], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, 10]} rotY={Math.PI + Math.sin(t * 7) * 0.3} mood="happy" armsForward={flap} jump={t % 0.8 < 0.4} tilt={Math.sin(t * 7) * 0.15} />
          {k === 27 && <Crowd t={t} stare z={14} />}
        </>
      );
      break;
    }
    case 30:
    case 31:
    case 32: {
      world = "lake";
      snow = 0.6;
      const bt = ev(17);
      const lift = k === 32 ? lin(t, s + 0.2, e, 0, 7) : 0;
      const P: V3 = [noahOnFloe[0], noahOnFloe[1] + lift, noahOnFloe[2]];
      const grown = lin(t, bt, bt + 1.2, 0.2, 5.5);
      if (k === 30) cam = { pos: mix3(p, [P[0] + 0.4, 5.9, P[2] + 6], [P[0] + 0.3, 6, P[2] + 5]), look: [P[0], 5.6, P[2]], fov: 54 };
      else cam = { pos: mix3(p, [P[0] + 6, 6 + lift * 0.5, P[2] + 16], [P[0] + 5, 8 + lift * 0.7, P[2] + 19]), look: [P[0], 7 + lift, P[2]], fov: 62 };
      if (k === 30) sh = shake(t, ev(16), 0.25, 0.5);
      actors = (
        <>
          <Character look={NOAH} t={t} pos={P} rotY={0} mood="happy" talk armsUp={k > 30 ? 1 : lin(t, s + 0.2, s + 0.5)} jump={k === 30} />
          {k >= 31 && <Balloon pos={[P[0], P[1] + 6.4 + grown * 0.9, P[2] + 0.4]} size={grown} color="#facc15" string={0.8} />}
        </>
      );
      break;
    }
    case 33:
    case 34: {
      world = "lake";
      snow = 0.4;
      const pp = k === 33 ? lin(t, s, e - 0.3) : 1;
      const P = mix3(pp, [floe[0], 7, floe[2]], [2.6, 0, 10]);
      const landed = pp >= 1;
      cam = k === 33
        ? { pos: mix3(p, [10, 8, 20], [8, 6, 22]), look: [P[0], P[1] + 3, P[2]], fov: 62 }
        : { pos: mix3(p, [1, 5, 2], [1, 5.6, 0.5]), look: [1, 4.4, 11], fov: 62 };
      actors = (
        <>
          <Character look={NOAH} t={t} pos={P} rotY={Math.PI} mood="happy" talk armsUp={!landed} jump={landed && k === 34} />
          {!landed && <Balloon pos={[P[0], P[1] + 9.4, P[2] - 0.4]} size={4.5} color="#facc15" string={0.8} />}
          <Character look={ME} t={t} pos={[-0.6, 0, 10]} rotY={Math.PI} mood="happy" armsUp={k === 34} jump={k === 34} />
          {k === 34 && <Crowd t={t} cheer z={12} />}
          {k === 34 &&
            CROWD_POS.map(([x, dz], i) => (
              <MouthBalloon key={i} t={t} t0={at(34) + 0.2 + i * 0.25} mouth={[x, 5.25, 12 + dz - 0.75]} size={0.7} color={BCOL[i]} />
            ))}
        </>
      );
      break;
    }
    case 35: {
      const P: V3 = [0, 0, 4];
      cam = { pos: mix3(p, [1.2, 5.6, 11], [0.8, 6.2, 12.5]), look: [0, 6.4, 4], fov: 60 };
      actors = (
        <>
          <Character look={NOAH} t={t} pos={P} mood="happy" talk jump />
          {Array.from({ length: 6 }).map((_, i) => (
            <MouthBalloon key={i} t={t} t0={at(35) + 0.1 + i * 0.3} mouth={mouthOf(P)} size={0.9} color={BCOL[i]} rise={3} />
          ))}
        </>
      );
      break;
    }
    case 36: {
      cam = { pos: mix3(p, [0, 6, 24], [0, 9, 30]), look: [0, 12, -6], fov: 64 };
      actors = (
        <>
          {Array.from({ length: 70 }).map((_, i) => (
            <Balloon key={i} pos={[-30 + random(`bx${i}`) * 60, 6 + random(`by${i}`) * 26 + (t - s) * (0.5 + random(`br${i}`)), -20 + random(`bz${i}`) * 24]}
              size={0.8 + random(`bs${i}`) * 1.6} color={BCOL[i % BCOL.length]} />
          ))}
          <Character look={NOAH} t={t} pos={[1.5, 0, 6]} mood="happy" talk jump />
          <Character look={ME} t={t} pos={[-1.5, 0, 6]} mood="neutral" headTilt={-0.3} />
        </>
      );
      break;
    }
    default: {
      const P: V3 = [0, 0, 4];
      cam = { pos: mix3(p, [0.8, 5.8, 10.5], [1.5, 5.4, 12.5]), look: [0, 5.6, 4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={P} mood="happy" talk />
          <Character look={NOAH} t={t} pos={[3.4, 0, 1.5]} rotY={-0.4} mood="happy" talk />
          <MouthBalloon t={t} t0={at(37) + 0.6} mouth={mouthOf([3.4, 0, 1.5])} size={0.6} color="#ec4899" />
        </>
      );
    }
  }

  const sky = world === "lake" ? SNOWSKY : world === "class" ? ROOMSKY : SKY;
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      {world === "lake" && <Fog color={SNOWSKY.fog} near={22} far={90 - snow * 25} />}
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      <HQLights warm={world !== "lake"} dim={world === "lake"} />
      {world === "town" && <TownHQ t={t} sky />}
      {world === "class" && <Classroom />}
      {world === "lake" && <Lake broken={broken} floe={floe} />}
      {snow > 0 && <Snow t={t} n={Math.round(1200 * snow)} cx={c[0]} cz={c[2] - 8} wind={2 + snow * 3} />}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze8 = t > at(8) + 0.2 && t < end(8);
  const freeze19 = t > at(19) + 0.3 && t < end(19);
  const freeze26 = t > at(26) + 0.4 && t < end(26) + 0.2;
  const danger = t > at(14) && t < end(17) ? 0.1 + Math.max(0, Math.sin(t * 10)) * 0.15 : t > at(24) && t < end(24) ? 0.2 : 0;
  const lift = interpolate(t, [at(32), at(32) + 0.3, end(33) - 0.3, end(33)], [0, 0.7, 0.7, 0], clamp);
  const outro = interpolate(t, [end(37) + 0.1, end(37) + 0.4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze8 || freeze19 || freeze26) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={lift} />
      <ColorFlash t={t} at={ev(8)} color="#ffffff" peak={0.8} />
      <ColorFlash t={t} at={ev(16)} color="#fde68a" peak={0.6} dur={0.35} />
      <ImpactText t={t} at={ev(0) + 0.05} text="POP!" color="#ef4444" y={1250} />
      <ImpactText t={t} at={ev(2)} text="BIG" color="#3b82f6" />
      <ImpactText t={t} at={at(3) + 1.5} text="BYE!!" />
      <ImpactText t={t} at={ev(4)} text="OOF" />
      <FreezeLabel t={t} from={at(8) + 0.2} to={end(8)} text="Noah, every day for 3 years:" />
      <ImpactText t={t} at={ev(8)} text="CRACK" color="#e0f2fe" size={170} />
      <FreezeLabel t={t} from={at(19) + 0.3} to={end(19)} text="Me, about to ruin my life:" />
      <ImpactText t={t} at={at(23) + 1.5} text="NOT ENOUGH" color="#ef4444" />
      <FreezeLabel t={t} from={at(26) + 0.4} to={end(26) + 0.2} text="Me, losing all dignity:" />
      <ImpactText t={t} at={ev(14)} text="BAWK BAWK" />
      <ImpactText t={t} at={ev(16)} text="HAHAHA" color="#facc15" dur={1.4} />
      <ImpactText t={t} at={ev(20) + 0.2} text="OOPS" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Would YOU? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
