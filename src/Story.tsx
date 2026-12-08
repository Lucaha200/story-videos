import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bench, CameraRig, Character, Look, StreetLamp } from "./lib/three-parts";
import { DarkNight, DuskLights, HQLights, TownHQ, TreeHQ, Vignette2D, gradeStyle } from "./lib/hq";

/* Story: "streetlights" Part 1 – be inside before the streetlights turn on. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const fade = (t: number, t0: number, d = 0.25) => interpolate(t, [t0, t0 + d], [0, 1], clamp);

const ME: Look = { skin: "#8d5524", shirt: "#34495e", shirtStyle: "plaid", accent: "#1abc9c", jeans: ["#1c2f55", "#4d6fa8"], hair: "#111111", hairStyle: "short", seed: 51, acc: ["backpack"], accColor: "#e74c3c" };
const MAX: Look = { skin: "#f1c27d", shirt: "#ff8c1a", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#22314f", "#58709c"], hair: "#c0392b", hairStyle: "short", seed: 63, acc: ["cap"], accColor: "#2c3e50" };
const MOM: Look = { skin: "#f1c27d", shirt: "#16a085", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#a0522d", hairStyle: "long", seed: 71, acc: ["glasses"] };

/** a cap lying on the road – all that is left */
const LostCap: React.FC<{ x: number; z: number }> = ({ x, z }) => (
  <group position={[x, 0.05, z]} rotation={[0, 0.6, 0.25]}>
    <mesh castShadow>
      <sphereGeometry args={[0.72, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#2c3e50" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0.02, 0.78]} castShadow>
      <boxGeometry args={[1.1, 0.07, 0.65]} />
      <meshStandardMaterial color="#2c3e50" roughness={0.5} />
    </mesh>
  </group>
);

const LAMPS: [number, number][] = [[-20, 6.6], [12, 6.6], [-7, -5.6], [7, -5.6], [21, -5.6]];
/** hero = the close-up lamp at x=0 on the near sidewalk (only in lamp shots, it would block the others) */
const Lamps: React.FC<{ k: number; hero?: boolean }> = ({ k, hero }) => (
  <>
    {(hero ? [[0, 6.6] as [number, number], ...LAMPS] : LAMPS).map(([x, z]) => (
      <StreetLamp key={`${x},${z}`} x={x} z={z} on={k} />
    ))}
  </>
);
/** flickering switch-on: 0 before t0, flickers for 0.5 s, then 1 */
const lampOn = (t: number, t0: number) => {
  if (t < t0) return 0;
  if (t > t0 + 0.5) return 1;
  return Math.sin((t - t0) * 60) > 0 ? 1 : 0.15;
};

const NIGHT = { top: "#060a1c", bottom: "#1d2b52", fog: "#141c38" };
const DUSK = { top: "#3b2a6b", bottom: "#ff9a5a", fog: "#c98a7a" };
const MORNING = { top: "#ffb48a", bottom: "#ffe6b0", fog: "#ffe6b0" };

const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);

  let sky = NIGHT;
  let lights: React.ReactNode = <DarkNight />;
  let hero = false;
  let world: React.ReactNode = <TownHQ t={t} sky={false} />;
  let lamps = 1;
  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 5, 18], look: [0, 4, 4] };
  let actors: React.ReactNode = null;
  // punch-in on every cut: the shot starts slightly zoomed in and settles
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  switch (k) {
    case 0: {
      // hook: the streetlight flickers on, close-up from below
      sky = { top: "#151a3d", bottom: "#6a4a7a", fog: "#3a2f55" };
      lights = <DuskLights k={0.3} />;
      lamps = lampOn(t, at(0) + L[0].dur * 0.42);
      hero = true;
      cam = { pos: mix3(p, [2.2, 5.2, 11.5], [1.2, 6.2, 9.6]), look: [0, 8.1, 6.6], fov: 58 };
      actors = <TreeHQ x={-5} z={2} seed={4} s={0.9} />;
      break;
    }
    case 1:
      cam = { pos: mix3(p, [-6, 1.8, 10], [-1.5, 1.6, 6.5]), look: [2, 0.6, 1] };
      actors = <LostCap x={2} z={1} />;
      break;
    case 2:
    case 3: {
      sky = DUSK;
      lights = <DuskLights />;
      lamps = 0;
      const close = k === 3;
      cam = close
        ? { pos: mix3(p, [2.4, 5.6, 12.5], [2.1, 5.8, 11.2]), look: [1.8, 6.3, 6], fov: 58 }
        : { pos: mix3(p, [0, 4.6, 16], [0.2, 4.8, 14.5]), look: [0, 5.4, 6] };
      actors = (
        <>
          <Character look={MAX} t={t} pos={[1.8, 0, 6]} rotY={-0.35} headYaw={-0.25} mood="happy" talk={!close || t < at(3) + 1}
            wave={close ? 0 : interpolate(t, [s + 0.6, s + 0.9, s + 1.8, s + 2.1], [0, 1, 1, 0], clamp)}
            counter={close ? "⌚ 8:55" : undefined} counterColor="#ff6b6b" counterScale={close ? 1.3 : 1} />
          <Character look={ME} t={t} pos={[-1.8, 0, 6.3]} rotY={0.35} headYaw={0.3} mood={close ? "shock" : "neutral"} startle={close ? fade(t, at(3) + 1.2, 0.4) : 0} />
        </>
      );
      break;
    }
    case 4: {
      const dark = interpolate(t, [s, e], [0, 1], clamp);
      sky = { top: "#2a1f55", bottom: dark > 0.5 ? "#ff6a3a" : "#ff9a5a", fog: "#b0705a" };
      lights = <DuskLights k={1 - dark * 0.6} />;
      lamps = 0;
      world = (
        <>
          <TownHQ t={t} sky={false} />
          <Bench x={0} z={6} />
        </>
      );
      const lookUp = t > at(4) + L[4].dur * 0.55;
      cam = { pos: mix3(p, [0, 4.6, 18], [0.4, 4.4, 15.5]), look: [0, 5.2, 6] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.2, -0.1, 5.9]} sit headTilt={lookUp ? -0.35 : 0} headYaw={lookUp ? 0 : 0.4} mood={lookUp ? "shock" : "happy"} talk={!lookUp && t > s + 0.4} />
          <Character look={MAX} t={t} pos={[1.2, -0.1, 5.9]} sit headTilt={lookUp ? -0.35 : 0} headYaw={lookUp ? 0 : -0.4} mood={lookUp ? "shock" : "happy"} />
        </>
      );
      break;
    }
    case 5: {
      // RUN – both sprint towards the camera, lamps start flickering
      sky = { top: "#120f2e", bottom: "#6a3a5a", fog: "#3a2f55" };
      lights = <DuskLights k={0.35} />;
      lamps = Math.sin(t * 40) > 0.6 ? 0.35 : 0;
      const z = interpolate(t, [s, e], [-2, 5], clamp);
      const sh = Math.sin(t * 47) * 0.12;
      cam = { pos: [0.4 + sh, 4.2 + Math.cos(t * 41) * 0.08, z + 11], look: [0, 3.8, z] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.6, 0, z + 0.8]} run mood="shout" talk />
          <Character look={MAX} t={t} pos={[1.8, 0, z - 1.2]} run phase={0.3} mood="shock" />
        </>
      );
      break;
    }
    case 6: {
      sky = { top: "#0d0f2a", bottom: "#3a2f5a", fog: "#2a2745" };
      lights = <DuskLights k={0.25} />;
      lamps = 0;
      const meZ = interpolate(t, [s, s + 1.6], [-1, -8.9], clamp);
      const inside = meZ < -8.7;
      const maxZ = interpolate(t, [s, e], [4, -2], clamp);
      cam = { pos: mix3(p, [-10.5, 5.2, 10], [-11, 5, 8.5]), look: [-13.5, 3.6, -6] };
      actors = (
        <>
          {!inside && <Character look={ME} t={t} pos={[-14, 0, meZ]} rotY={Math.PI} run />}
          {inside && <Character look={ME} t={t} pos={[-14, 0.5, -8.6]} rotY={0} mood="shout" armsUp={fade(t, s + 1.7, 0.3)} talk />}
          <Character look={MAX} t={t} pos={[-6.5 + (maxZ - 4) * 0.7, 0, maxZ]} rotY={Math.PI + 0.6} run mood="shock" />
        </>
      );
      break;
    }
    case 7: {
      // click – the lights switch on hard
      lamps = t > at(7) + L[7].dur * 0.6 ? 1 : 0;
      hero = true;
      lights = <DarkNight />;
      sky = NIGHT;
      cam = { pos: mix3(p, [1.4, 6.2, 10.2], [0.9, 6.8, 9.2]), look: [0, 8.1, 6.6], fov: 56 };
      break;
    }
    case 8: {
      cam = { pos: mix3(p, [-11, 5.2, 4], [-9.5, 4.2, 7]), look: mix3(p, [-14, 5, -8.5], [-9, 0.6, 1]) };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-14, 0.5, -8.6]} rotY={0.2} mood="shock" headYaw={interpolate(p, [0, 1], [0, 0.5], clamp)} />
          <LostCap x={-9} z={1} />
        </>
      );
      break;
    }
    case 9:
    case 10:
    case 11: {
      sky = MORNING;
      lights = <HQLights warm />;
      lamps = 0;
      world = <TownHQ t={t} sky />;
      const knock = k === 9 && t > s + 0.8 ? 0.6 + Math.sin(t * 18) * 0.4 : 0;
      if (k === 9) {
        const z = interpolate(t, [s, s + 0.9], [-2, -6.6], clamp);
        cam = { pos: mix3(p, [22, 5.6, 4], [21, 5.4, 2.5]), look: [14, 4.4, -7.5] };
        actors = <Character look={ME} t={t} pos={[14, 0.5, z]} rotY={Math.PI} walk={t < s + 0.9} armsForward={knock} />;
      } else if (k === 10) {
        cam = { pos: mix3(p, [18.5, 6, 4], [17.6, 5.8, 2.5]), look: [14, 5.4, -8.4] };
        actors = (
          <>
            <Character look={MOM} t={t} pos={[14, 0.5, -8.5]} rotY={0} mood="happy" talk={t > at(10) + 1.4} />
            <Character look={ME} t={t} pos={[15.8, 0.5, -4.6]} rotY={Math.PI + 0.35} />
          </>
        );
      } else {
        cam = { pos: mix3(p, [14.4, 5.2, -0.8], [14.2, 5.3, -2]), look: [14, 6.3, -8.5], fov: 56 };
        actors = <Character look={MOM} t={t} pos={[14, 0.5, -8.5]} rotY={0} mood="happy" headTilt={0.12} talk={t < end(11)} />;
      }
      break;
    }
    default: {
      // back to night: I stay outside – ends on the lamp, which loops into shot 0
      sky = { top: "#151a3d", bottom: "#6a4a7a", fog: "#3a2f55" };
      lights = <DuskLights k={0.3} />;
      lamps = lampOn(t, end(12) - 0.3);
      hero = true;
      cam = { pos: mix3(p, [3, 4.4, 15], [2.2, 5.2, 11.5]), look: mix3(p, [1.2, 4.4, 5.6], [0, 8.1, 6.6]) };
      actors = (
        <>
          <Character look={ME} t={t} pos={[1.6, 0, 5.4]} rotY={-0.2} headTilt={-0.25} mood="neutral" />
          <TreeHQ x={-5} z={2} seed={4} s={0.9} />
        </>
      );
    }
  }
  const c = cam.pos;
  // light handheld drift for life
  const hx = Math.sin(t * 1.3) * 0.04;
  const hy = Math.sin(t * 1.7 + 1) * 0.04;
  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={[c[0] + hx, c[1] + hy, c[2]]} look={cam.look} fov={(cam.fov ?? 64) * punch} />
      {lights}
      {world}
      <Lamps k={lamps} hero={hero} />
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const click = at(7) + L[7].dur * 0.6;
  const flash = interpolate(t, [click, click + 0.05, click + 0.25], [0, 0.85, 0], clamp);
  const red = t > at(5) - 0.05 && t < end(5) + 0.1 ? 0.25 + Math.max(0, Math.sin(t * 14)) * 0.2 : 0;
  const part2 = interpolate(t, [end(12) - 0.4, end(12)], [0, 1], ease);
  return (
    <AbsoluteFill style={{ background: "#060a1c" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={gradeStyle}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${red})` }} />
      <AbsoluteFill style={{ background: "#fff6d8", opacity: flash }} />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: part2, scale: String(0.8 + part2 * 0.2) }}>
        <span style={{ fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 700, fontSize: 96, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Part 2? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
