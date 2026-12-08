import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, Bench, CameraRig, Character, Desk, Look, RainCloud, Rainbow, Room } from "./lib/three-parts";
import { HQLights, TownHQ, TreeHQ, Vignette2D, gradeStyle } from "./lib/hq";

/* Story: "sad-rain" – in this town it only rains on people who are sad. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];

const ME: Look = { skin: "#f5cfa0", shirt: "#27ae60", shirtStyle: "stripe", accent: "#1c7a43", jeans: ["#1c2f55", "#4d6fa8"], hair: "#d6b25a", hairStyle: "short", seed: 31, acc: ["backpack"], accColor: "#e67e22" };
const MIA: Look = { skin: "#8d5524", shirt: "#ff5fa8", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#24365c", "#6a8ac0"], hair: "#2b1a10", hairStyle: "long", seed: 17, acc: ["headphones"], accColor: "#ffffff" };
const GRUMP: Look = { skin: "#e0ac69", shirt: "#5d6066", shirtStyle: "plain", accent: "#fff", jeans: ["#1b2538", "#3f577e"], hair: "#3a3a3a", hairStyle: "short", seed: 41 };
const KID1: Look = { skin: "#ffdbac", shirt: "#3498db", shirtStyle: "star", accent: "#ffffff", jeans: ["#20283a", "#3d4f70"], hair: "#c0392b", hairStyle: "messy", seed: 9, acc: ["cap"], accColor: "#e74c3c" };
const KID2: Look = { skin: "#c68642", shirt: "#f39c12", shirtStyle: "plain", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#111111", hairStyle: "messy", seed: 23 };
const KID3: Look = { skin: "#f1c9a0", shirt: "#8e44ad", shirtStyle: "plaid", accent: "#2c1a3a", jeans: ["#1f2a40", "#47608c"], hair: "#6b4a2b", hairStyle: "long", seed: 29, acc: ["glasses"] };

const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);

  let sky = { top: "#3d8ef0", bottom: "#c4e6ff", fog: "#c4e6ff" };
  const grey = { top: "#7d8ca0", bottom: "#cfd6de", fog: "#cfd6de" };
  const warm = { top: "#ff9b7a", bottom: "#ffe3a8", fog: "#ffe3a8" };
  let world: React.ReactNode = <TownHQ t={t} />;
  let lights: React.ReactNode = <HQLights />;
  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 4, 20], look: [0, 4, 0] };
  let actors: React.ReactNode = null;

  // Mia's cloud appears during line 4
  const cloudIn = interpolate(t, [at(4) + L[4].dur * 0.5, at(4) + L[4].dur * 0.5 + 0.6], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const park = (
    <>
      <TownHQ t={t} sky={false} />
      <Bench x={0} z={6} />
      <TreeHQ x={-7} z={3} s={0.9} seed={3} />
      <TreeHQ x={7.5} z={2.5} s={0.95} seed={6} />
    </>
  );
  const miaSit = { look: MIA, t, pos: [1.2, -0.1, 5.9] as V3, sit: true };

  switch (k) {
    case 0:
      cam = { pos: mix3(p, [0, 4.4, 21], [1, 4.8, 18]), look: [1, 6.4, 5] };
      actors = (
        <>
          <Character look={KID1} t={t} pos={[-9 + t * 2.8, 0, 4.6]} rotY={Math.PI / 2} walk mood="happy" />
          <Character look={KID2} t={t} pos={[-3, 0, 7.5]} rotY={0.4} headYaw={0.3} mood="happy" phase={1} />
          <Character look={GRUMP} t={t} pos={[2.5, 0, 6.5]} rotY={-0.2} headTilt={0.2} mood="sad" />
          <RainCloud x={2.5} z={6.5} t={t} />
        </>
      );
      break;
    case 1:
      cam = { pos: mix3(p, [4.5, 5, 16.5], [3.8, 5.3, 15]), look: [2.2, 7.4, 6.5], fov: 60 };
      actors = (
        <>
          <Character look={GRUMP} t={t} pos={[2.5, 0, 6.5]} rotY={0.1} headTilt={0.2} mood="sad" />
          <RainCloud x={2.5} z={6.5} t={t} />
          <Character look={KID2} t={t} pos={[-1.5, 0, 7.5]} rotY={0.7} headYaw={0.4} mood="shock" talk={t > s + 1.5 && t < s + 2.6} />
        </>
      );
      break;
    case 2: {
      const z = interpolate(t, [s, e - 0.4], [5, -9.8], clamp);
      const gone = z < -9.4;
      cam = { pos: mix3(p, [6, 4.5, 11], [5, 4.8, 9]), look: [0, 3.5, -6] };
      actors = !gone ? (
        <>
          <Character look={GRUMP} t={t} pos={[0, 0, z]} rotY={Math.PI} walk headTilt={0.2} mood="sad" />
          <RainCloud x={0} z={z} t={t} />
        </>
      ) : null;
      break;
    }
    case 3:
      cam = { pos: mix3(p, [0.6, 4.4, 15], [0.4, 4.8, 13.5]), look: [0, 5.4, 6] };
      actors = (
        <>
          <Character look={MIA} t={t} pos={[1.6, 0, 6]} rotY={-0.25} wave mood="happy" talk={(t - s) % 1.8 < 0.8} />
          <Character look={ME} t={t} pos={[-1.6, 0, 6.3]} rotY={0.3} headYaw={0.3} mood="happy" />
        </>
      );
      break;
    case 4: {
      const appeared = cloudIn > 0.05;
      cam = { pos: mix3(p, [0.2, 5.4, 14.5], [0, 5.6, 13.2]), look: [0, 7.6, 6], fov: 60 };
      actors = (
        <>
          <Character look={MIA} t={t} pos={[0, 0, 6]} headTilt={appeared ? -0.25 : 0} mood={!appeared ? "happy" : t < at(4) + L[4].dur * 0.5 + 1.2 ? "shock" : "sad"} />
          <RainCloud x={0} z={6} t={t} scale={cloudIn} raining={cloudIn > 0.9} />
        </>
      );
      break;
    }
    case 5:
      world = (
        <>
          <Room />
          <Desk x={-5} z={-4.5} />
          <Desk x={4.5} z={-5.5} />
          <Desk x={0} z={-1.5} />
        </>
      );
      sky = { top: "#dfe6ec", bottom: "#eef2f5", fog: "#eef2f5" };
      lights = <HQLights dim />;
      cam = { pos: mix3(p, [2.4, 5.4, 15], [1.6, 5.4, 13.5]), look: [0, 6.4, 0] };
      actors = (
        <>
          <Character look={KID1} t={t} pos={[-5, 0, -2]} rotY={0.6} headYaw={0.35} mood="shock" />
          <Character look={KID2} t={t} pos={[4.5, 0, -3]} rotY={-0.6} headYaw={-0.35} mood="shock" phase={2} />
          <Character look={KID3} t={t} pos={[-2.2, 0, -6]} rotY={0.3} headYaw={0.2} mood="neutral" talk={t > s + 1} phase={3} />
          <Character look={MIA} t={t} pos={[0, 0, 2.5]} headTilt={0.3} mood="sad" />
          <RainCloud x={0} z={2.5} t={t} />
        </>
      );
      break;
    case 6: {
      sky = grey;
      lights = <HQLights dim />;
      world = park;
      const x = interpolate(t, [s, s + 1.6], [-8, 1.2], clamp);
      const seated = t > s + 1.9;
      cam = { pos: mix3(p, [0, 4.6, 19], [0.5, 4.4, 17]), look: [0.5, 5.4, 6] };
      actors = seated ? (
        <>
          <Character {...miaSit} headTilt={0.3} mood="sad" />
          <RainCloud x={1.2} z={5.9} y={7.4} t={t} />
        </>
      ) : (
        <>
          <Character look={MIA} t={t} pos={[x, 0, 7.6]} rotY={x < 1 ? Math.PI / 2 : 0} walk={x < 1.1} headTilt={0.25} mood="sad" />
          <RainCloud x={x} z={7.6} t={t} />
        </>
      );
      break;
    }
    case 7:
      sky = grey;
      lights = <HQLights dim />;
      world = park;
      cam = { pos: mix3(p, [-4.2, 5.2, 17], [-3.8, 5.3, 16]), look: [-0.5, 5.6, 6] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-3.2, 0, 10.5]} rotY={2.55} headTilt={0.1} mood="neutral" />
          <Character {...miaSit} headTilt={0.3} mood="sad" />
          <RainCloud x={1.2} z={5.9} y={7.4} t={t} />
        </>
      );
      break;
    case 8: {
      sky = grey;
      lights = <HQLights dim />;
      world = park;
      const wp = interpolate(t, [s, at(8) + L[8].dur * 0.55], [0, 1], clamp);
      const seated = t > at(8) + L[8].dur * 0.7;
      const grow = interpolate(t, [at(8) + L[8].dur * 0.35, at(8) + L[8].dur * 0.8], [0, 1], ease);
      cam = { pos: mix3(p, [0, 4.8, 18], [0, 4.8, 16]), look: [0, 5.8, 6] };
      actors = (
        <>
          {seated ? (
            <Character look={ME} t={t} pos={[-1.2, -0.1, 5.9]} sit headYaw={0.4} mood="neutral" />
          ) : (
            <Character look={ME} t={t} pos={[-3.2 + wp * 2.0, 0, 10.5 - wp * 2.9]} rotY={wp < 1 ? 2.53 : 0} walk={wp < 1} mood="neutral" />
          )}
          <Character {...miaSit} headTilt={0.25} headYaw={grow > 0.5 ? -0.35 : 0} mood={grow > 0.6 ? "shock" : "sad"} />
          <RainCloud x={1.2 - grow * 1.2} z={5.9} y={7.4 + grow * 0.6} t={t} scale={1 + grow * 0.6} radius={1.6 + grow * 0.6} />
        </>
      );
      break;
    }
    case 9:
    case 10: {
      sky = grey;
      lights = <HQLights dim />;
      world = park;
      const miaTalk = k === 9 && t < end(9) - 0.6;
      const meTalk = k === 10 && t < end(10);
      cam = k === 9 ? { pos: mix3(p, [1.5, 5, 17.5], [1.2, 5.1, 16.5]), look: [0, 6.6, 6] } : { pos: mix3(p, [-1.8, 5, 17.5], [-1.4, 5.1, 16.5]), look: [0, 6.6, 6] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.2, -0.1, 5.9]} sit headYaw={0.45} talk={meTalk} mood={k === 10 ? "happy" : "neutral"} bubble={meTalk ? "Nobody should be sad alone." : undefined} />
          <Character {...miaSit} headYaw={-0.45} talk={miaTalk} mood={k === 9 ? "shock" : t > end(10) - 0.5 ? "happy" : "neutral"} bubble={miaTalk ? "Why are you getting wet?" : undefined} />
          <RainCloud x={0} z={5.9} y={8.9} t={t} scale={1.2} radius={2.3} />
        </>
      );
      break;
    }
    default: {
      sky = warm;
      lights = <HQLights warm />;
      const bow = interpolate(t, [at(12) + L[12].dur * 0.35, at(12) + L[12].dur * 0.75], [0, 1], ease);
      cam = k === 11 ? { pos: mix3(p, [0, 5, 21], [0, 5.4, 18.5]), look: [0, 7.2, 4] } : { pos: mix3(p, [0, 5.6, 18.5], [0, 5.8, 17]), look: [0, 7.6, 5] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1.9, 0, 6]} rotY={0.2} headTilt={-0.2} mood="happy" jump={k === 12 && bow > 0.5} />
          <Character look={MIA} t={t} pos={[1.9, 0, 6]} rotY={-0.2} headTilt={-0.2} mood="happy" jump={k === 12 && bow > 0.5} phase={0.3} />
          <RainCloud x={-1.9} z={6} t={t} dark={false} raining={false} scale={0.8} />
          <RainCloud x={1.9} z={6} t={t} dark={false} raining={false} scale={0.8} />
          <Rainbow x={0} y={8.2} z={6} size={1.55} p={bow} />
        </>
      );
    }
  }

  return (
    <>
      <Background top={sky.top} bottom={sky.bottom} fog={sky.fog} />
      <CameraRig pos={cam.pos} look={cam.look} fov={cam.fov} />
      {lights}
      {world}
      {actors}
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const fade = interpolate(t, [TOTAL - 0.9, TOTAL], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#9fd4ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={gradeStyle}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Scene t={t} />
      </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <Captions t={t} />
      <AbsoluteFill style={{ background: "black", opacity: fade }} />
    </AbsoluteFill>
  );
};
