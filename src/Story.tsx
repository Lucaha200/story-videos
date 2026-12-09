import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, end, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { Background, CameraRig, Character, Look } from "./lib/three-parts";
import { HQLights, TownHQ, Vignette2D, gradeStyle } from "./lib/hq";
import { HQ, Post } from "./lib/post";
import { ColorFlash, ImpactText, shake } from "./lib/fx";

/* TEST: stuck faces – 20 s, shows face styles, moods and lip sync. */
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type V3 = [number, number, number];
const mix3 = (p: number, a: V3, b: V3): V3 => {
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, p)));
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};
const ev = (i: number) => EVENTS[`sfx${i}`];

const ME: Look = { skin: "#c68642", shirt: "#3b82f6", shirtStyle: "hoodie", accent: "#ffffff", jeans: ["#1c2f55", "#4d6fa8"], hair: "#2b1a10", hairStyle: "short", seed: 21, acc: ["headphones"], accColor: "#111111", face: "smirk" };
const MIA: Look = { skin: "#f1c27d", shirt: "#f472b6", shirtStyle: "plain", accent: "#ffffff", jeans: ["#2b2b30", "#55555c"], hair: "#e0a040", hairStyle: "long", seed: 55, face: "cute" };
const DAD: Look = { skin: "#f1c27d", shirt: "#16a34a", shirtStyle: "plaid", accent: "#facc15", jeans: ["#3a3a40", "#6a6a72"], hair: "#5b3a22", hairStyle: "short", seed: 62, acc: ["glasses"], face: "freckles" };

const SKY = { top: "#4fa8ff", bottom: "#cfe9ff", fog: "#d8ecff" };
const MP: V3 = [0, 0, 4];
const MIAP: V3 = [-3, 0, 3];
const DADP: V3 = [3, 0, 2];

const Scene: React.FC<{ t: number }> = ({ t }) => {
  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s = shotStart(k);
  const e = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s) / (e - s);
  const punch = interpolate(t - s, [0, 0.3], [0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const face = (c: V3, d = 4.6, x = 0.4): { pos: V3; look: V3; fov: number } => ({ pos: mix3(p, [c[0] + x, 5.6, c[2] + d + 0.8], [c[0] + x * 0.6, 5.6, c[2] + d]), look: [c[0], 5.5, c[2]], fov: 50 });

  let cam = face(MP);
  let sh: [number, number] = [0, 0];
  const dadLaughing = t > at(4);
  const miaAngry = t > at(1) + 1.2;
  const speaker = k === 2 ? "mia" : k === 3 || k === 5 ? "dad" : "me";

  if (k === 1) cam = { pos: mix3(p, [-1, 5.4, 13], [-1.5, 5.4, 11]), look: [-1.5, 4.6, 3], fov: 56 };
  if (k === 2) { cam = face(MIAP, 4.2, -0.3); sh = shake(t, ev(1), 0.12, 0.3); }
  if (k === 3) cam = { pos: mix3(p, [5, 5.6, 9], [4.4, 5.6, 7.6]), look: [3, 5.3, 2], fov: 52 };
  if (k === 4) { cam = { pos: mix3(p, [0, 5.4, 14], [0, 5.6, 12]), look: [0, 4.6, 3], fov: 58 }; sh = shake(t, ev(2), 0.2, 0.4); }
  if (k === 5) cam = face(DADP, 4.4, 0.5);
  if (k >= 6) cam = face(MP, 4.8, -0.4);

  const c = cam.pos;
  return (
    <>
      <Background top={SKY.top} bottom={SKY.bottom} fog={SKY.fog} />
      <CameraRig pos={[c[0] + Math.sin(t * 1.3) * 0.04 + sh[0], c[1] + Math.sin(t * 1.7) * 0.04 + sh[1], c[2]]} look={cam.look} fov={cam.fov * punch} />
      <HQLights warm />
      <TownHQ t={t} sky />
      <Character look={ME} t={t} pos={MP} rotY={k === 1 ? -0.5 : k === 3 || k === 4 ? 0.35 : 0}
        mood={k === 0 ? "smug" : k === 4 ? "shock" : k === 6 ? "happy" : "neutral"} talk={speaker === "me"}
        gaze={k === 1 ? -1 : k === 3 ? 1 : undefined} startle={k === 4 ? interpolate(t, [at(4), at(4) + 0.4], [0, 1], clamp) : 0} />
      <Character look={MIA} t={t} pos={MIAP} rotY={0.3} mood={miaAngry ? "angry" : "happy"} talk={speaker === "mia"}
        armsUp={k === 2 ? interpolate(t, [at(2), at(2) + 0.3], [0, 1], clamp) : 0} gaze={k >= 3 && k <= 5 ? 1 : undefined} />
      <Character look={DAD} t={t} pos={DADP} rotY={-0.35} mood={dadLaughing ? "laugh" : "happy"} talk={speaker === "dad"}
        jump={dadLaughing && k <= 5} gaze={k === 1 || k === 2 ? -1 : undefined} />
    </>
  );
};

export const Story: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const outro = interpolate(t, [end(6) + 0.1, end(6) + 0.4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#cfe9ff" }}>
      <Audio src={staticFile("audio.wav")} />
      <AbsoluteFill style={gradeStyle}>
        <ThreeCanvas width={width} height={height} shadows="soft" flat gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Scene t={t} />
          {HQ && <Post />}
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette2D />
      <ColorFlash t={t} at={ev(2)} color="#ff3b3b" peak={0.35} />
      <ImpactText t={t} at={ev(1)} text="NOT ANGRY!!" color="#ff4d4d" />
      <ImpactText t={t} at={ev(2)} text="UH OH" />
      <ImpactText t={t} at={ev(3)} text="HAHAHA" color="#facc15" />
      <Captions t={t} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 300, textAlign: "center", opacity: outro }}>
        <span style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 800, fontSize: 84, color: "#ffe14d", WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>
          Which face? 👇
        </span>
      </div>
    </AbsoluteFill>
  );
};
