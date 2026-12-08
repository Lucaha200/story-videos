import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { L, at, end, fmt, shotStart, TOTAL as SHORT_TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Character, Lake, Lights, Look, Splash, Town } from "./lib/three-parts";

/* story-specific state: the word counters */
const spoken = (t: number, i: number, words: number) => Math.max(0, Math.min(words, Math.floor(((t - at(i)) / L[i].dur) * words + 0.2)));
const myCount = (t: number) => (t >= at(11) + L[11].dur * 0.75 ? 1004 : 12 - spoken(t, 7, 4) - spoken(t, 10, 4));
const leoCount = (t: number) => (t >= at(12) + 0.4 ? 9482 : 10482);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];

const ME: Look = { skin: "#f5cfa0", shirt: "#1f4fd1", shirtStyle: "star", accent: "#e9f0ff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#6b4a2b", hairStyle: "messy", seed: 3 };
const LEO: Look = { skin: "#b97a4c", shirt: "#d91f26", shirtStyle: "hoodie", accent: "#1a1a1a", jeans: ["#22314f", "#58709c"], hair: "#141414", hairStyle: "messy", seed: 11 };
const PLAID: Look = { skin: "#f1c9a0", shirt: "#6a6e75", shirtStyle: "plaid", accent: "#1d1d1d", jeans: ["#1b2538", "#3f577e"], hair: "#121212", hairStyle: "short", seed: 5 };
const PINK: Look = { skin: "#ffe0bd", shirt: "#ff5fa8", shirtStyle: "plain", accent: "#fff", jeans: ["#24365c", "#6a8ac0"], hair: "#4a2c1a", hairStyle: "long", seed: 8 };
const STRIPE: Look = { skin: "#d9a066", shirt: "#e8dcc0", shirtStyle: "stripe", accent: "#2a2a2a", jeans: ["#1f2a40", "#47608c"], hair: "#d6b25a", hairStyle: "messy", seed: 21 };
const OLD: Look = { skin: "#eac4a0", shirt: "#7d7f86", shirtStyle: "plain", accent: "#fff", jeans: ["#2b2b30", "#55555c"], hair: "#dcdcdc", hairStyle: "short", seed: 2 };
const DAD: Look = { skin: "#c68642", shirt: "#2f5d34", shirtStyle: "plain", accent: "#fff", jeans: ["#20283a", "#3d4f70"], hair: "#222", hairStyle: "short", seed: 13 };


const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : SHORT_TOTAL;
  const p = (t - s) / (e - s);
  const me = myCount(t);
  const myC = { counter: fmt(me), counterColor: me > 12 ? "#ffd54a" : "#ff5a5a" };
  const leoC = { counter: fmt(leoCount(t)) };

  const sky = { top: "#3d8ef0", bottom: "#c4e6ff", fog: "#c4e6ff" };
  let world: React.ReactNode = <Town />;
  let lights: React.ReactNode = <Lights />;
  let cam: { pos: V3; look: V3; fov?: number } = { pos: [0, 4, 20], look: [0, 4, 0] };
  let actors: React.ReactNode = null;

  const F0 = at(6) + 0.95; // Leo slips
  const fallP = interpolate(t, [F0, F0 + 0.45], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const inWater = t > F0 + 0.45;
  const leoWater = (
    <Character look={LEO} t={t} pos={[7.8, -4.15 + Math.sin(t * 5) * 0.18, 2.8]} rotY={-0.5} mood="shout" flail {...leoC} />
  );

  switch (k) {
    case 0:
      cam = { pos: mix3(p, [-1, 3.4, 21], [2, 3.8, 16.5]), look: [1, 4.2, 5] };
      actors = (
        <>
          <Character look={STRIPE} t={t} pos={[-9 + t * 3, 0, 5]} rotY={Math.PI / 2} walk counter="3,201" />
          <Character look={PINK} t={t} pos={[-2.5, 0, 8]} rotY={0.45} headYaw={0.35} talk={Math.sin(t * 1.6) > 0} counter="742" phase={1} />
          <Character look={PLAID} t={t} pos={[3, 0, 7]} rotY={-0.45} headYaw={-0.3} talk={Math.sin(t * 1.6) <= 0} mood="happy" counter="18,940" phase={2} />
          <Character look={OLD} t={t} pos={[12 - t * 2.5, 0, 4.4]} rotY={-Math.PI / 2} walk counter="56,003" phase={3} />
        </>
      );
      break;
    case 1:
      cam = { pos: mix3(p, [4.2, 2.8, 12.5], [3.4, 4.6, 10.6]), look: mix3(p, [3, 5.2, 7], [3, 6.1, 7]), fov: 58 };
      actors = (
        <>
          <Character look={PLAID} t={t} pos={[3, 0, 7]} rotY={0.15} mood="neutral" counter="18,940" phase={2} />
          <Character look={PINK} t={t} pos={[-1.5, 0, 6]} rotY={0.4} counter="742" phase={1} />
        </>
      );
      break;
    case 2:
      sky.top = "#8aa0b8";
      sky.bottom = "#d3dae2";
      sky.fog = "#d3dae2";
      lights = <Lights dim />;
      cam = { pos: mix3(p, [0.2, 4.4, 13.5], [-1.2, 5.3, 10.8]), look: [-2, 5.6, 7] };
      actors = (
        <>
          <Character look={OLD} t={t} pos={[-2, 0, 7]} rotY={0.2} mood="sad" headTilt={0.22} counter="0" counterColor="#9a9a9a" />
          <Character look={PINK} t={t} pos={[6 - (t - s) * 2.5, 0, 4.2]} rotY={-Math.PI / 2} walk counter="742" phase={1} />
        </>
      );
      break;
    case 3:
      cam = { pos: mix3(p, [2.4, 4.6, 15.5], [1.8, 5, 13.5]), look: [1.2, 5.7, 7], fov: 58 };
      actors = (
        <>
          <Character look={LEO} t={t} pos={[1.6, 0, 7]} rotY={-0.15} wave talk={(t - s) % 1.6 < 0.7} {...leoC} />
          <Character look={ME} t={t} pos={[-1.8, 0, 7.4]} rotY={0.25} headYaw={0.35} mood="happy" {...myC} />
        </>
      );
      break;
    case 4:
      cam = { pos: mix3(p, [-1.4, 5.2, 13], [-1.6, 5.4, 11.8]), look: [-1.8, 6.1, 7.4], fov: 58 };
      actors = (
        <>
          <Character look={LEO} t={t} pos={[1.6, 0, 7]} rotY={-0.15} {...leoC} />
          <Character look={ME} t={t} pos={[-1.8, 0, 7.4]} rotY={0.1} headTilt={0.18} mood="sad" {...myC} />
        </>
      );
      break;
    case 5: {
      const cx = -12 + (t - s) * 3.2;
      cam = { pos: [cx + 6.5, 4.4, 15], look: [cx + 0.5, 4.2, 7] };
      const leoTalk = t < at(5) + 1.7;
      actors = (
        <>
          <Character look={LEO} t={t} pos={[cx + 1, 0, 6.3]} rotY={Math.PI / 2 - 0.35} walk talk={leoTalk} headYaw={-0.45} bubble={leoTalk ? "…and then the dog jumped!" : undefined} {...leoC} />
          <Character look={ME} t={t} pos={[cx - 1.2, 0, 8.4]} rotY={Math.PI / 2 - 0.35} walk phase={0.4} headYaw={leoTalk ? 0.35 : 0} mood="neutral" bubble={!leoTalk ? "…" : undefined} {...myC} />
        </>
      );
      break;
    }
    case 6:
      world = <Lake t={t} />;
      cam = { pos: mix3(p, [5.5, 4.4, 14], [6, 4, 12.5]), look: [7, 2.4, 1] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 3.4]} rotY={0.6} mood={inWater ? "shock" : "happy"} {...myC} />
          {!inWater ? (
            <Character look={LEO} t={t} pos={[6.5 + fallP * 1.3, 0.47 - fallP * 4.32, -0.5 + fallP * 3.3]} rotY={-0.4} pitch={fallP * 1.0} tilt={-fallP * 0.5} walk={t < F0 - 0.25 && t > s + 0.3} flail={t > F0 - 0.25} mood={t > F0 - 0.25 ? "shout" : "happy"} {...leoC} />
          ) : (
            leoWater
          )}
          <Splash p={(t - (F0 + 0.38)) / 0.9} x={7.8} z={2.8} />
        </>
      );
      break;
    case 7: {
      world = <Lake t={t} />;
      const sh = Math.sin(t * 47) * 0.09;
      cam = { pos: [-0.4 + sh, 5 + Math.cos(t * 39) * 0.07, 11.2], look: [-1.6, 5.9, 3.4], fov: 60 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 3.4]} rotY={0.35} mood="shout" armsUp talk {...myC} />
          {leoWater}
        </>
      );
      break;
    }
    case 8:
      world = <Lake t={t} />;
      cam = { pos: mix3(p, [-2, 6.2, 8], [-2.1, 6.2, 6.8]), look: [-2.2, 6.6, 3.4], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-2.2, 0, 3.4]} rotY={0.1} mood="sad" headTilt={0.2} {...myC} />
          {leoWater}
        </>
      );
      break;
    case 9: {
      world = <Lake t={t} />;
      const up = interpolate(t, [s + 0.2, s + 1.6], [0, 1], ease);
      cam = { pos: mix3(p, [3, 4.6, 14.5], [3.5, 4.4, 13]), look: [4.5, 3, 1] };
      actors = (
        <>
          <Character look={DAD} t={t} pos={[2.4, 0, 0.4]} rotY={Math.PI / 2 - 0.2} armsForward pitch={up < 1 ? -0.12 : 0} counter="31,200" />
          <Character look={PLAID} t={t} pos={[5.4, 0.47, -1]} rotY={Math.PI / 2 + 0.3} armsForward pitch={up < 1 ? -0.12 : 0} counter="18,940" />
          <Character look={LEO} t={t} pos={[7.8 - up * 4.4, -4.15 + up * 4.15, 2.8]} rotY={-1.2 + up * 0.5} armsForward={up < 1} headTilt={up >= 1 ? 0.2 : 0} mood={up < 1 ? "shout" : "sad"} {...leoC} />
          <Character look={ME} t={t} pos={[-1.2, 0, 3.4]} rotY={0.7} mood="shock" {...myC} />
        </>
      );
      break;
    }
    case 10:
      world = <Lake t={t} />;
      cam = { pos: mix3(p, [5, 5.6, 11.5], [4.4, 5.6, 10.5]), look: [-0.4, 5.8, 3.2], fov: 58 };
      actors = (
        <>
          <Character look={ME} t={t} pos={[-1, 0, 3.2]} rotY={0.95} mood="happy" talk={t > at(10) && t < end(10)} armsForward={t > end(10) + 0.3} bubble={t < end(10) + 0.4 ? "You're my best friend." : undefined} {...myC} />
          <Character look={LEO} t={t} pos={[2.6 - interpolate(t, [end(10), end(10) + 0.5], [0, 1.2], clamp), 0, 3.2]} rotY={-1.1} walk={t > end(10) && t < end(10) + 0.5} armsForward={t > end(10) + 0.3} mood={t > end(10) ? "happy" : "shock"} {...leoC} />
        </>
      );
      break;
    case 11: {
      sky.top = "#ff9b7a";
      sky.bottom = "#ffe3a8";
      sky.fog = "#ffe3a8";
      lights = <Lights warm />;
      const reveal = at(11) + L[11].dur * 0.75;
      const pop = interpolate(t, [reveal, reveal + 0.2, reveal + 0.5], [1, 1.5, 1.15], clamp);
      cam = { pos: mix3(p, [0.3, 5.3, 14], [0.1, 5.6, 12]), look: [0, 6.5, 7], fov: 58 };
      actors = <Character look={ME} t={t} pos={[0, 0, 7]} mood={t > reveal ? "happy" : "neutral"} headTilt={t > reveal ? 0 : -0.15} jump={t > reveal + 0.15} counterScale={pop} {...myC} />;
      break;
    }
    default: {
      sky.top = "#ff9b7a";
      sky.bottom = "#ffe3a8";
      sky.fog = "#ffe3a8";
      lights = <Lights warm />;
      cam = { pos: mix3(p, [2, 5, 15.5], [2, 4.8, 21]), look: [2, 5.2, 7] };
      actors = (
        <>
          <Character look={ME} t={t} pos={[0, 0, 7]} rotY={0.3} headYaw={0.3} mood="happy" jump={t < at(12) + 1.2} counterScale={1.15} {...myC} />
          <Character look={LEO} t={t} pos={[4, 0, 7]} rotY={-0.3} headYaw={-0.3} wave mood="happy" {...leoC} />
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
  const red = t > at(7) - 0.1 && t < end(7) + 0.2 ? 0.25 + Math.max(0, Math.sin(t * 14)) * 0.2 : 0;
  const fade = interpolate(t, [SHORT_TOTAL - 0.9, SHORT_TOTAL], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#9fd4ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <ThreeCanvas width={width} height={height} shadows flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Scene t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ boxShadow: `inset 0 0 300px 80px rgba(255,0,0,${red})` }} />
      <Captions t={t} />
      <AbsoluteFill style={{ background: "black", opacity: fade }} />
    </AbsoluteFill>
  );
};
