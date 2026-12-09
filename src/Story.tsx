import React from "react";
import { AbsoluteFill, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Character, Look } from "./lib/three-parts";
import { HQLights, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, FreezeLabel, ImpactText, SpeedLines, freezeStyle, shake } from "./lib/fx";

/* Story: "lie-counter" – every lie puts a number over your head, at ten you explode into confetti. Comedy. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];

const ME: Look = { skin: "#c68642", shirt: "#3b82f6", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#2b1a10", hairStyle: "short", seed: 21, acc: ["headphones"], accColor: "#111111" };
const LEO: Look = { skin: "#f1c27d", shirt: "#22c55e", shirtStyle: "plain", accent: "#ffffff", jeans: ["#22314f", "#58709c"], hair: "#e0a040", hairStyle: "short", seed: 33, acc: ["cap"], accColor: "#ef4444" };
const MOM: Look = { skin: "#c68642", shirt: "#a855f7", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#2b1a10", hairStyle: "long", seed: 71, acc: ["glasses"] };
const DAVE: Look = { skin: "#f1c27d", shirt: "#f97316", shirtStyle: "plaid", accent: "#ffd54a", jeans: ["#3a3a40", "#6a6a72"], hair: "#7a4a2a", hairStyle: "short", seed: 44 };

/** confetti burst from a point, driven by time since t0 */
const COLORS = ["#ff4d4d", "#ffd54a", "#4ade80", "#38bdf8", "#c084fc", "#fb923c", "#ffffff"];
const Confetti: React.FC<{ t: number; t0: number; x: number; y: number; z: number; n?: number }> = ({ t, t0, x, y, z, n = 160 }) => {
  const k = t - t0;
  if (k < 0 || k > 3.5) return null;
  return (
    <group position={[x, y, z]}>
      {Array.from({ length: n }).map((_, i) => {
        const a = random(`ca${i}`) * Math.PI * 2;
        const up = 4 + random(`cu${i}`) * 9;
        const sp = 3 + random(`cs${i}`) * 7;
        const drag = 1 - Math.exp(-k * 2.2);
        const px = (Math.cos(a) * sp * drag) / 2.2;
        const pz = (Math.sin(a) * sp * drag) / 2.2;
        const py = (up * drag) / 2.2 - k * k * 1.6;
        if (y + py < 0.05) return null;
        return (
          <mesh key={i} position={[px, py, pz]} rotation={[k * (3 + i % 5), k * (2 + i % 7), i]}>
            <planeGeometry args={[0.32, 0.2]} />
            <meshStandardMaterial color={COLORS[i % COLORS.length]} side={2} roughness={0.5} />
          </mesh>
        );
      })}
    </group>
  );
};

/** a little game console with a crack, held / lying */
const Console: React.FC<{ pos: V3; rotY?: number }> = ({ pos, rotY = 0 }) => (
  <group position={pos} rotation={[0.2, rotY, 0.15]}>
    <mesh castShadow>
      <boxGeometry args={[1.5, 0.35, 1.1]} />
      <meshStandardMaterial color="#f4f4f5" roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.18, 0]}>
      <boxGeometry args={[1.5, 0.02, 0.08]} />
      <meshStandardMaterial color="#111" />
    </mesh>
    <mesh position={[-0.2, 0.181, 0.2]} rotation={[0, 0.8, 0]}>
      <boxGeometry args={[0.9, 0.02, 0.04]} />
      <meshStandardMaterial color="#111" />
    </mesh>
  </group>
);

/** Leo is a kid: same rig, scaled down */
const Kid: React.FC<React.ComponentProps<typeof Character>> = (props) => (
  <group position={props.pos} scale={0.78}>
    <Character {...props} pos={[0, 0, 0]} counterScale={(props.counterScale ?? 1) / 0.78} />
  </group>
);

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const HOME: V3 = [14, 0.5, -8.5]; // pink house porch

const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let actors: React.ReactNode = null;
  let sh: [number, number] = [0, 0];

  switch (k) {
    case 0:
    case 1: {
      // Dave lies, number climbs, BOOM confetti
      const boom = ev(2);
      const n = t < ev(0) ? "7" : t < at(1) ? "8" : t < boom - 0.45 ? "9" : "10";
      const gone = t > boom;
      cam = k === 0
        ? { pos: mix3(p, [-2, 5.4, 14], [-1.6, 5.8, 11.5]), look: [0, 5, 3], fov: 60 }
        : { pos: mix3(p, [1.5, 5.6, 13], [1, 6, 15]), look: [0, 5.4, 3], fov: 60 };
      sh = shake(t, boom, 0.3, 0.5);
      const panic = k === 1 && t > boom - 0.7;
      actors = (
        <>
          {!gone && (
            <Character look={DAVE} t={t} pos={[0, 0, 3]} rotY={-0.15} mood={panic ? "shock" : "happy"} talk={k === 0}
              flail={panic} counter={n} counterColor={n === "10" ? "#ff4d4d" : "#ffd54a"}
              counterScale={n === "10" ? 1.5 + Math.sin(t * 40) * 0.15 : n === "9" ? 1.25 : 1.1} />
          )}
          <Confetti t={t} t0={boom} x={0} y={3.5} z={3} n={200} />
        </>
      );
      break;
    }
    case 2:
    case 3: {
      const close = k === 3;
      cam = close
        ? { pos: mix3(p, [1.2, 3.6, 8.4], [1, 3.7, 7.4]), look: [0.2, 4.1, 3], fov: 56 }
        : { pos: mix3(p, [3, 4.8, 15], [2.4, 4.6, 12.5]), look: [0, 3.8, 3] };
      actors = (
        <>
          <Kid look={LEO} t={t} pos={[0, 0, 3]} rotY={-0.1} mood="happy" wave={close ? 0 : interpolate(t - s, [0.3, 0.6, 1.4, 1.7], [0, 1, 1, 0], clamp)}
            jump={!close && t - s > 1.2} counter="9" counterColor="#ff4d4d" counterScale={1.2} talk={false} />
          {!close && <Character look={ME} t={t} pos={[-3.6, 0, 4]} rotY={0.5} headYaw={0.3} mood="neutral" />}
        </>
      );
      break;
    }
    case 4:
    case 5:
    case 6:
    case 7: {
      // the cookie interrogation at the porch
      const momTalk = (k === 4 && t > s + 0.5) || k === 7;
      const leoTalk = k === 6;
      if (k === 4) cam = { pos: mix3(p, [21, 5.4, 4], [20, 5.2, 2.2]), look: [14, 4, -7] };
      if (k === 5 || k === 6) cam = { pos: mix3(p, [16.6, 4.2, 1.2], [16.2, 4.1, 0.2]), look: [14.6, 3.9, -6], fov: 56 };
      if (k === 7) cam = { pos: mix3(p, [13.2, 6.1, -3.2], [13.4, 6.1, -4]), look: [14, 6, -8.5], fov: 54 };
      actors = (
        <>
          <Character look={MOM} t={t} pos={HOME} rotY={0} mood={k === 7 ? "neutral" : "happy"} talk={momTalk}
            headTilt={k === 7 ? 0.15 : 0} pitch={k === 7 ? 0.06 : 0} />
          <Kid look={LEO} t={t} pos={[14.4, 0, -5.6]} rotY={k === 4 ? Math.PI + 0.3 : 0.35} headYaw={0.2}
            mood={k === 7 ? "shock" : "happy"} talk={leoTalk} counter="9" counterColor="#ff4d4d" counterScale={1.1}
            startle={k === 7 ? interpolate(t, [ev(6), ev(6) + 0.4], [0, 1], clamp) : 0} />
        </>
      );
      break;
    }
    case 8: {
      // the number starts shaking
      const kk = interpolate(t, [s, e], [0, 1], clamp);
      const j = Math.sin(t * 70) * 0.06 * (0.3 + kk);
      cam = { pos: mix3(p, [16.2, 4.4, 1.6], [15.6, 4.6, 0.4]), look: [14.4, 4.8, -5.6], fov: 56 };
      sh = [Math.sin(t * 50) * 0.04 * kk, Math.cos(t * 47) * 0.04 * kk];
      actors = (
        <Kid look={LEO} t={t} pos={[14.4 + j, 0, -5.6]} rotY={0.35} headTilt={-0.25} mood="shock"
          counter={kk < 0.45 ? "9" : kk < 0.8 ? "9.5" : "9.9"} counterColor="#ff2d2d" counterScale={1.1 + kk * 0.35 + Math.sin(t * 45) * 0.08 * kk} />
      );
      break;
    }
    case 9: {
      cam = { pos: mix3(p, [6.5, 5, 9], [7.5, 5, 7]), look: [12.4, 4, -4.4], fov: 56 };
      sh = shake(t, at(9), 0.2, 0.4);
      actors = (
        <>
          <Character look={ME} t={t} pos={[11, 0, -3.5]} rotY={0.6} mood="shout" talk armsUp />
          <Kid look={LEO} t={t} pos={[14.4, 0, -5.6]} rotY={0.35} mood="shock" startle={interpolate(t, [at(9) + 0.3, at(9) + 0.8], [0, 1], clamp)}
            counter="9.9" counterColor="#ff2d2d" counterScale={1.8 + Math.sin(t * 45) * 0.15} />
        </>
      );
      break;
    }
    case 10: {
      // Leo sprints down the street towards the camera, screaming the truth
      const x = interpolate(t, [s, e], [10, -12], clamp);
      cam = { pos: [x - 9, 3.8 + Math.cos(t * 41) * 0.06, 9], look: [x - 1, 3, 1.5], fov: 62 };
      sh = [Math.sin(t * 47) * 0.08, 0];
      actors = (
        <Kid look={LEO} t={t} pos={[x, 0, 1.5]} rotY={-Math.PI / 2} run flail={0.6} mood="shout" talk
          counter="9.9" counterColor="#ff2d2d" counterScale={1.6 + Math.sin(t * 45) * 0.12} />
      );
      break;
    }
    case 11: {
      const drop = ev(9);
      const happy = t > ev(10);
      cam = { pos: mix3(p, [-10, 4.4, 10], [-11, 4.6, 8.5]), look: [-12, 3.6, 1.5], fov: 58 };
      actors = (
        <Kid look={LEO} t={t} pos={[-12, 0, 1.5]} rotY={0.3} mood={happy ? "happy" : "shock"} jump={happy}
          headTilt={t < drop ? -0.3 : 0}
          counter={t < drop ? "9.9" : "8"} counterColor={t < drop ? "#ff2d2d" : "#4ade80"}
          counterScale={t < drop ? 1.6 : interpolate(t, [drop, drop + 0.15, drop + 0.35], [2, 1.5, 1.2], clamp)} />
      );
      break;
    }
    case 12:
    case 13: {
      const lie = k === 13;
      cam = lie
        ? { pos: mix3(p, [-1.6, 5.6, 9], [-1.9, 5.6, 8]), look: [-2.6, 5.6, 3], fov: 54 }
        : { pos: mix3(p, [3, 4.6, 14], [2.2, 4.6, 12]), look: [-0.6, 3.6, 3] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.6, 0, 3]} rotY={lie ? 0.05 : 0.6} headYaw={lie ? 0 : 0.2} mood={lie ? "happy" : "shock"} talk={lie}
            startle={!lie ? interpolate(t, [at(12) + 1.4, at(12) + 1.8], [0, 1], clamp) : 0} />
          {!lie && (
            <>
              <Kid look={LEO} t={t} pos={[1.4, 0, 3]} rotY={-0.6} mood="happy" talk counter="0" counterColor="#4ade80" counterScale={1.1} />
              <Console pos={[0.6, 2.2, 3.9]} rotY={-0.4} />
            </>
          )}
        </>
      );
      break;
    }
    default: {
      // Ding. One. – my own counter pops up
      const ding = ev(11);
      cam = { pos: mix3(p, [-1.9, 5.8, 9], [-2.1, 6.4, 10.8]), look: [-2.6, 6.4, 3], fov: 56 };
      sh = shake(t, ev(12), 0.12, 0.35);
      actors = (
        <Character look={ME} t={t} pos={[-2.6, 0, 3]} rotY={0.05} mood={t > ding + 0.3 ? "shock" : "happy"}
          headTilt={t > ding + 0.3 ? -0.3 : 0}
          counter={t > ding ? "1" : undefined} counterColor="#ffd54a" counterScale={interpolate(t, [ding, ding + 0.12, ding + 0.3], [0.2, 1.8, 1.4], clamp)} />
      );
    }
  }
  const c = cam.pos;
  const hx = Math.sin(t * 1.3) * 0.04 + sh[0];
  const hy = Math.sin(t * 1.7 + 1) * 0.04 + sh[1];
  return (
    <>
      <Background top={SKY.top} bottom={SKY.bottom} fog={SKY.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      <HQLights warm />
      <TownHQ t={t} sky />
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const freeze = t > ev(5) && t < end(5) + 0.1;
  const lieFreeze = t > at(13) + 0.9 && t < end(13);
  const run = interpolate(t, [at(9) + 0.2, at(9) + 0.5, end(10) - 0.2, end(10) + 0.1], [0, 1, 1, 0], clamp);
  const danger = t > at(8) && t < end(10) ? 0.12 + Math.max(0, Math.sin(t * 14)) * 0.18 : 0;
  const outro = interpolate(t, [end(14) + 0.2, end(14) + 0.5], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={{ ...gradeStyle, ...freezeStyle(freeze || lieFreeze) }}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${danger})` }} />
      <SpeedLines t={t} strength={run} />
      <ColorFlash t={t} at={ev(2)} color="#fff6d8" peak={0.7} dur={0.25} />
      <ColorFlash t={t} at={ev(9)} color="#bbf7d0" peak={0.5} />
      <ColorFlash t={t} at={ev(6)} color="#ff3b3b" peak={0.35} />
      <ImpactText t={t} at={ev(2)} text="BOOM" color="#ff4d4d" />
      <ImpactText t={t} at={ev(4)} text="BRUH" />
      <FreezeLabel t={t} from={ev(5)} to={end(5) + 0.1} text="Leo, about to ruin his life:" />
      <ImpactText t={t} at={ev(6)} text="NO DOG?!" color="#ff4d4d" />
      <ImpactText t={t} at={at(9) + 0.05} text="RUN!!" color="#ff4d4d" rotate={5} dur={0.9} />
      <ImpactText t={t} at={ev(9)} text="-1" color="#4ade80" y={1000} />
      <ImpactText t={t} at={at(12) + 1.4} text="MY CONSOLE?!" />
      <FreezeLabel t={t} from={at(13) + 0.9} to={end(13)} text="Me, lying:" />
      <ImpactText t={t} at={ev(12)} text="OH NO" color="#ffd54a" dur={1.2} />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro, scale: String(0.8 + outro * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 700, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          What's YOUR number? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
