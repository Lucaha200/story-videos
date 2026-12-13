/* 2D stick-figure story, drawn in SVG (no 3D). Test: "every time you lie, your pants get longer". */
import React from "react";
import { AbsoluteFill, Easing, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { EVENTS, L, at, mouthAt, shotStart, TOTAL } from "./lib/timing";
import { Captions } from "./lib/captions";
import { ColorFlash, ImpactText, shake } from "./lib/fx";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ev = (i: number) => EVENTS[`sfx${i}`];
const INK = "#1b1b1b";
const GROUND = 1560;

/* hand-drawn "boil": every 4 frames the lines wiggle a little */
const useBoil = () => Math.floor(useCurrentFrame() / 4);
const j = (key: string, b: number, amt = 3) => (random(`${key}-${b}`) - 0.5) * amt;

type Mood = "happy" | "smug" | "neutral" | "shock" | "angry" | "sad";
type FigProps = {
  x: number; feet: number; legLen?: number; pants?: string; pantsLeg?: boolean; mood?: Mood; mouth?: number;
  arms?: "down" | "up" | "hips" | "point" | "wave" | "flail"; t: number; id: string; hair?: "spiky" | "long" | "net" | "bun" | "none";
  shirt?: string; glasses?: boolean; tie?: boolean; dress?: string; face?: 1 | -1; scale?: number; blinkSeed?: number;
};

const Fig: React.FC<FigProps> = ({ x, feet, legLen = 150, pants = "#2f6fd6", mood = "neutral", mouth = 0, arms = "down", t, id,
  hair = "none", shirt = "#ffffff", glasses, tie, dress, face = 1, scale = 1, blinkSeed = 0 }) => {
  const b = useBoil();
  const s = scale;
  const hip = feet - legLen * s;
  const neck = hip - 175 * s;
  const hr = 64 * s;
  const hy = neck - hr + 4 * s;
  const sw = 9 * Math.max(0.6, s);
  const W = (k: string) => j(id + k, b, 3 * s);
  // arms
  const sh = neck + 28 * s;
  const armPts: Record<string, [number, number, number, number]> = {
    down: [-55, 120, 55, 120],
    up: [-70, -120, 70, -120],
    hips: [-70, 60, 70, 60],
    point: [-55, 120, 130, -20],
    wave: [-55, 120, 90, -110 + Math.sin(t * 14) * 30],
    flail: [-90 + Math.sin(t * 18) * 30, -60 + Math.cos(t * 16) * 50, 90 + Math.cos(t * 17) * 30, -60 + Math.sin(t * 15) * 50],
  };
  const [lx, ly, rx, ry] = armPts[arms];
  const blink = ((t + blinkSeed) % 3.3) < 0.12;
  const ex = 22 * s, ey = hy - 8 * s;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" stroke={INK} strokeWidth={sw} fill="none">
      {/* legs + pants (pants always reach the feet, so they grow with the legs) */}
      {dress ? (
        <>
          <line x1={x - 18 * s} y1={hip + 40 * s} x2={x - 30 * s + W("l1")} y2={feet} />
          <line x1={x + 18 * s} y1={hip + 40 * s} x2={x + 30 * s + W("l2")} y2={feet} />
          <path d={`M ${x - 14 * s} ${neck + 40 * s} L ${x - 75 * s} ${hip + 60 * s} L ${x + 75 * s} ${hip + 60 * s} L ${x + 14 * s} ${neck + 40 * s} Z`} fill={dress} />
        </>
      ) : (
        <>
          <path d={`M ${x - 42 * s} ${hip - 4 * s} L ${x - 50 * s + W("p1")} ${feet} L ${x - 8 * s} ${feet} L ${x} ${hip + 40 * s} L ${x + 8 * s} ${feet} L ${x + 50 * s + W("p2")} ${feet} L ${x + 42 * s} ${hip - 4 * s} Z`} fill={pants} />
          <line x1={x - 52 * s} y1={feet} x2={x - 80 * s} y2={feet} strokeWidth={sw * 1.4} />
          <line x1={x + 52 * s} y1={feet} x2={x + 80 * s} y2={feet} strokeWidth={sw * 1.4} />
        </>
      )}
      {/* body */}
      <path d={`M ${x - 40 * s} ${neck + 20 * s} Q ${x - 48 * s} ${hip - 60 * s} ${x - 42 * s} ${hip} L ${x + 42 * s} ${hip} Q ${x + 48 * s} ${hip - 60 * s} ${x + 40 * s} ${neck + 20 * s} Z`} fill={shirt} />
      {tie && <path d={`M ${x} ${neck + 20 * s} L ${x - 12 * s} ${neck + 90 * s} L ${x} ${neck + 110 * s} L ${x + 12 * s} ${neck + 90 * s} Z`} fill="#d33" strokeWidth={sw * 0.6} />}
      <line x1={x - 30 * s} y1={sh} x2={x + lx * s + W("a1")} y2={sh + ly * s} />
      <line x1={x + 30 * s} y1={sh} x2={x + rx * s * face + W("a2")} y2={sh + ry * s} />
      {/* head */}
      {hair === "long" && <path d={`M ${x - hr - 6 * s} ${hy + 70 * s} Q ${x - hr - 20 * s} ${hy - hr} ${x} ${hy - hr - 12 * s} Q ${x + hr + 20 * s} ${hy - hr} ${x + hr + 6 * s} ${hy + 70 * s} Z`} fill="#7a4a24" />}
      {hair === "bun" && <circle cx={x} cy={hy - hr - 18 * s} r={26 * s} fill="#9aa3ad" />}
      <circle cx={x + W("h")} cy={hy} r={hr} fill="#fffdf8" />
      {hair === "spiky" && <path d={`M ${x - 52 * s} ${hy - 36 * s} L ${x - 40 * s} ${hy - 92 * s} L ${x - 18 * s} ${hy - 58 * s} L ${x} ${hy - 104 * s} L ${x + 16 * s} ${hy - 60 * s} L ${x + 40 * s} ${hy - 94 * s} L ${x + 52 * s} ${hy - 38 * s}`} fill="#3b2a1a" />}
      {hair === "net" && <path d={`M ${x - 62 * s} ${hy - 14 * s} Q ${x} ${hy - 110 * s} ${x + 62 * s} ${hy - 14 * s} Z`} fill="#ffffff" strokeDasharray={`${6 * s} ${8 * s}`} />}
      {hair === "bun" && <path d={`M ${x - 60 * s} ${hy - 20 * s} Q ${x} ${hy - 96 * s} ${x + 60 * s} ${hy - 20 * s}`} fill="#9aa3ad" />}
      {/* face */}
      <g transform={`translate(${face * 6 * s} 0)`}>
        {blink ? (
          <>
            <line x1={x - ex - 9 * s} y1={ey} x2={x - ex + 9 * s} y2={ey} />
            <line x1={x + ex - 9 * s} y1={ey} x2={x + ex + 9 * s} y2={ey} />
          </>
        ) : mood === "shock" ? (
          <>
            <circle cx={x - ex} cy={ey} r={13 * s} fill="#fff" strokeWidth={sw * 0.6} /><circle cx={x - ex} cy={ey} r={4 * s} fill={INK} />
            <circle cx={x + ex} cy={ey} r={13 * s} fill="#fff" strokeWidth={sw * 0.6} /><circle cx={x + ex} cy={ey} r={4 * s} fill={INK} />
          </>
        ) : (
          <>
            <circle cx={x - ex} cy={ey} r={6 * s} fill={INK} />
            <circle cx={x + ex} cy={ey} r={6 * s} fill={INK} />
          </>
        )}
        {mood === "angry" && <path d={`M ${x - ex - 14 * s} ${ey - 26 * s} L ${x - ex + 10 * s} ${ey - 16 * s} M ${x + ex + 14 * s} ${ey - 26 * s} L ${x + ex - 10 * s} ${ey - 16 * s}`} strokeWidth={sw * 0.7} />}
        {mood === "smug" && <path d={`M ${x - ex - 12 * s} ${ey - 18 * s} L ${x - ex + 10 * s} ${ey - 18 * s} M ${x + ex - 12 * s} ${ey - 28 * s} Q ${x + ex} ${ey - 36 * s} ${x + ex + 12 * s} ${ey - 26 * s}`} strokeWidth={sw * 0.7} />}
        {glasses && <><circle cx={x - ex} cy={ey} r={17 * s} strokeWidth={sw * 0.5} /><circle cx={x + ex} cy={ey} r={17 * s} strokeWidth={sw * 0.5} /><line x1={x - ex + 17 * s} y1={ey} x2={x + ex - 17 * s} y2={ey} strokeWidth={sw * 0.5} /></>}
        {/* mouth: lip sync level 1–3 opens it, else the mood's shape */}
        {mouth > 0 ? (
          <ellipse cx={x} cy={hy + 28 * s} rx={(8 + mouth * 5) * s} ry={(4 + mouth * 6) * s} fill="#5a1a1a" strokeWidth={sw * 0.6} />
        ) : mood === "happy" ? (
          <path d={`M ${x - 24 * s} ${hy + 20 * s} Q ${x} ${hy + 46 * s} ${x + 24 * s} ${hy + 20 * s}`} />
        ) : mood === "smug" ? (
          <path d={`M ${x - 20 * s} ${hy + 30 * s} Q ${x + 8 * s} ${hy + 38 * s} ${x + 26 * s} ${hy + 18 * s}`} />
        ) : mood === "shock" ? (
          <ellipse cx={x} cy={hy + 32 * s} rx={10 * s} ry={14 * s} fill="#5a1a1a" strokeWidth={sw * 0.6} />
        ) : mood === "sad" || mood === "angry" ? (
          <path d={`M ${x - 22 * s} ${hy + 36 * s} Q ${x} ${hy + 18 * s} ${x + 22 * s} ${hy + 36 * s}`} />
        ) : (
          <line x1={x - 18 * s} y1={hy + 28 * s} x2={x + 18 * s} y2={hy + 28 * s} />
        )}
      </g>
    </g>
  );
};

/* ---------- scenery ---------- */
const Ground: React.FC<{ color?: string }> = ({ color = "#e9e2d2" }) => (
  <>
    <rect x={-20000} y={GROUND} width={40000} height={6000} fill={color} />
    <line x1={-20000} y1={GROUND} x2={20000} y2={GROUND} stroke={INK} strokeWidth={9} />
  </>
);
const House: React.FC<{ x: number; w?: number; h?: number; color: string }> = ({ x, w = 420, h = 380, color }) => (
  <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <rect x={x} y={GROUND - h} width={w} height={h} fill={color} />
    <path d={`M ${x - 30} ${GROUND - h} L ${x + w / 2} ${GROUND - h - 200} L ${x + w + 30} ${GROUND - h} Z`} fill="#d9534f" />
    <rect x={x + w / 2 - 50} y={GROUND - 170} width={100} height={170} fill="#8a5a33" />
    <rect x={x + 40} y={GROUND - h + 70} width={90} height={90} fill="#bfe3ff" />
    <rect x={x + w - 130} y={GROUND - h + 70} width={90} height={90} fill="#bfe3ff" />
  </g>
);
const Kitchen: React.FC = () => (
  <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <rect x={-400} y={200} width={1900} height={GROUND - 200} fill="#fff1c9" />
    <rect x={80} y={GROUND - 520} width={200} height={520} fill="#f4f4f4" />
    <line x1={250} y1={GROUND - 400} x2={250} y2={GROUND - 300} />
    <rect x={560} y={GROUND - 200} width={360} height={30} fill="#c98b52" />
    <line x1={600} y1={GROUND - 170} x2={600} y2={GROUND} /><line x1={880} y1={GROUND - 170} x2={880} y2={GROUND} />
    <rect x={640} y={500} width={260} height={220} fill="#bfe3ff" />
  </g>
);
const Cafeteria: React.FC = () => (
  <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <rect x={-400} y={200} width={1900} height={GROUND - 200} fill="#dff3e4" />
    <rect x={-100} y={GROUND - 330} width={640} height={330} fill="#bdbdbd" />
    {[0, 1, 2].map((i) => <circle key={i} cx={60 + i * 120} cy={GROUND - 360} r={36} fill="#c98b52" />)}
    <text x={40} y={620} fontSize={90} fontFamily="'DM Sans', sans-serif" fontWeight={800} fill={INK} stroke="none">LUNCH</text>
  </g>
);
const Classroom: React.FC = () => (
  <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <rect x={-1200} y={-3000} width={3500} height={GROUND + 3000} fill="#fdeedd" />
    <rect x={-60} y={560} width={620} height={360} fill="#2f5d3a" />
    <text x={0} y={680} fontSize={64} fontFamily="'DM Sans', sans-serif" fill="#fff" stroke="none">HOMEWORK</text>
    <text x={0} y={780} fontSize={64} fontFamily="'DM Sans', sans-serif" fill="#fff" stroke="none">DUE TODAY!</text>
    <rect x={180} y={-3000} width={60} height={3000 - 2400} fill="#bbb" />
  </g>
);

/* the school from outside with a roof Max's pants break through */
const School: React.FC<{ broke: number; b: number }> = ({ broke, b }) => (
  <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <rect x={20} y={GROUND - 900} width={1040} height={900} fill="#f2c27a" />
    <path d={`M -30 ${GROUND - 900} L 540 ${GROUND - 1250} L 1110 ${GROUND - 900} Z`} fill="#b5473a" />
    {[0, 1, 2, 3].map((i) => <rect key={i} x={90 + i * 240} y={GROUND - 700} width={140} height={140} fill="#bfe3ff" />)}
    <rect x={460} y={GROUND - 240} width={160} height={240} fill="#8a5a33" />
    <text x={330} y={GROUND - 790} fontSize={80} fontFamily="'DM Sans', sans-serif" fontWeight={800} fill={INK} stroke="none">SCHOOL</text>
    {broke > 0 && Array.from({ length: 14 }).map((_, i) => {
      const a = -Math.PI / 2 + (random(`d${i}`) - 0.5) * 2.2;
      const d = broke * (200 + random(`dd${i}`) * 500);
      return <rect key={i} x={540 + Math.cos(a) * d + j(`r${i}`, b, 4)} y={GROUND - 1250 + Math.sin(a) * d + broke * broke * 600} width={50} height={30} fill="#b5473a" transform={`rotate(${broke * 400 * (random(`rr${i}`) - 0.5)} ${540 + Math.cos(a) * d} ${GROUND - 1250 + Math.sin(a) * d})`} />;
    })}
  </g>
);

/* ---------- story ---------- */
// how long Max's pants are: each lie adds length with a springy pop
const grow = (t: number, at0: number, amount: number) => {
  const k = interpolate(t, [at0, at0 + 0.35], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
  return amount * k;
};

export const Stick: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const b = Math.floor(frame / 4);

  let k = 0;
  for (let i = 0; i < L.length; i++) if (t >= shotStart(i)) k = i;
  const s0 = shotStart(k);
  const e0 = k + 1 < L.length ? shotStart(k + 1) : TOTAL;
  const p = (t - s0) / (e0 - s0);

  const maxLeg = 150 + grow(t, ev(1), 200) + grow(t, ev(2), 300) + grow(t, ev(4), 200) + grow(t, ev(5), 2400);
  const m = mouthAt(t);
  const lvl = m ? m.level : 0;
  const frac = (i: number) => (t - at(i)) / L[i].dur;
  const askerTalks = (i: number) => k === i && frac(i) < 0.68;
  const maxTalks = (k >= 2 && k <= 4 && frac(k) >= 0.68) || k === 6;
  const maxMood: Mood = k === 1 || (maxTalks && k < 5) ? "smug" : k === 5 ? "shock" : k === 6 ? "sad" : "happy";

  // camera: what part of the world to show (centre + zoom)
  let cx = 540, cy = 960, zoom = 1;
  let scene: React.ReactNode = null;
  let maxX = 700;
  const maxHead = GROUND - (maxLeg + 175 + 128);
  const fitMax = (otherX: number | null, pad = 420) => {
    const top = Math.min(maxHead - 60, GROUND - 700);
    const h = GROUND - top + pad;
    zoom = Math.min(1.1, 1350 / h);
    cy = (top + GROUND) / 2 + 40;
    cx = otherX === null ? maxX : (otherX + maxX) / 2;
  };

  if (k === 0) {
    // a random guy demonstrates the rule
    const bobLeg = 150 + grow(t, ev(0), 260);
    scene = (
      <>
        <rect x={-400} y={-2000} width={1900} height={GROUND + 2000} fill="#cfe9ff" />
        <House x={-260} color="#f7d26b" /><House x={700} color="#9fd3a8" />
        <Ground />
        <Fig id="bob" t={t} x={540} feet={GROUND} legLen={bobLeg} pants="#8e44ad" mood={t > ev(0) ? "shock" : "smug"} arms={t > ev(0) ? "flail" : "hips"} hair="spiky" shirt="#ffe08a" />
      </>
    );
    zoom = 1.05 - p * 0.08; cy = GROUND - 420 - (bobLeg - 150) / 2;
  } else if (k === 1) {
    maxX = 540;
    scene = (
      <>
        <rect x={-400} y={-2000} width={1900} height={GROUND + 2000} fill="#cfe9ff" />
        <House x={-260} color="#f7d26b" /><Ground />
        <Fig id="max" t={t} x={maxX} feet={GROUND} legLen={maxLeg} mood="smug" arms="hips" hair="spiky" shirt="#ff8a5b" blinkSeed={1} />
      </>
    );
    zoom = 1.6 + p * 0.15; cy = GROUND - 380;
  } else if (k === 2) {
    scene = (
      <>
        <Kitchen /><Ground color="#d9c7a7" />
        <Fig id="mom" t={t} x={260} feet={GROUND} dress="#e86fa8" hair="long" mood={t > ev(1) ? "angry" : "neutral"} mouth={askerTalks(2) ? lvl : 0} arms={t > ev(1) ? "hips" : "point"} face={1} />
        <Fig id="max" t={t} x={maxX} feet={GROUND} legLen={maxLeg} mood={maxMood} mouth={maxTalks ? lvl : 0} arms={t > ev(1) ? "flail" : "down"} hair="spiky" shirt="#ff8a5b" face={-1} blinkSeed={1} />
      </>
    );
    fitMax(260);
  } else if (k === 3) {
    maxX = 760;
    scene = (
      <>
        <Cafeteria /><Ground color="#cfd8cf" />
        <Fig id="lady" t={t} x={260} feet={GROUND - 0} shirt="#ffffff" pants="#6b8e9e" hair="net" mood={t > ev(2) ? "angry" : "neutral"} mouth={askerTalks(3) ? lvl : 0} arms="hips" />
        <Fig id="max" t={t} x={maxX} feet={GROUND} legLen={maxLeg} mood={maxMood} mouth={maxTalks ? lvl : 0} arms={t > ev(2) ? "flail" : "down"} hair="spiky" shirt="#ff8a5b" face={-1} blinkSeed={1} />
        {t < ev(2) + 0.2 && <circle cx={maxX + 60} cy={GROUND - maxLeg - 70} r={26} fill="#c98b52" stroke={INK} strokeWidth={7} />}
      </>
    );
    fitMax(260);
  } else if (k === 4) {
    maxX = 760;
    scene = (
      <>
        <Classroom /><Ground color="#d8c2a8" />
        <Fig id="teach" t={t} x={260} feet={GROUND} shirt="#cfe0ff" pants="#444" hair="bun" glasses tie mood={t > ev(4) ? "shock" : "neutral"} mouth={askerTalks(4) ? lvl : 0} arms={t > ev(4) ? "up" : "point"} />
        <Fig id="max" t={t} x={maxX} feet={GROUND} legLen={maxLeg} mood={maxMood} mouth={maxTalks ? lvl : 0} arms={t > ev(4) ? "flail" : "down"} hair="spiky" shirt="#ff8a5b" face={-1} blinkSeed={1} />
      </>
    );
    fitMax(260);
  } else {
    // outside: the school, Max's pants through the roof, Max on top
    maxX = 540;
    const broke = interpolate(t, [ev(5), ev(5) + 1.2], [0, 1], clamp);
    scene = (
      <>
        <rect x={-6000} y={-8000} width={13000} height={GROUND + 8000} fill="#cfe9ff" />
        <Ground color="#bfe3a6" />
        <Fig id="max" t={t} x={maxX} feet={GROUND - 30} legLen={maxLeg} mood={maxMood} mouth={k === 6 ? lvl : 0} arms={k === 5 ? "flail" : "wave"} hair="spiky" shirt="#ff8a5b" blinkSeed={1} />
        <School broke={broke} b={b} />
        {/* the pants poke out of the roof */}
        {broke > 0 && <path d={`M ${maxX - 60} ${GROUND - 1250} L ${maxX + 60} ${GROUND - 1250}`} stroke={INK} strokeWidth={12} />}
      </>
    );
    if (k === 5) {
      // whip pan up from the school to the top
      const up = interpolate(p, [0.15, 0.8], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
      zoom = 0.6 - up * 0.25; cx = 540; cy = interpolate(up, [0, 1], [GROUND - 800, maxHead + 700]);
    } else {
      zoom = interpolate(p, [0, 0.4], [0.35, 0.95], { ...clamp, easing: Easing.inOut(Easing.cubic) });
      cx = 540; cy = interpolate(p, [0, 0.4], [GROUND - 1800, maxHead + 520], clamp);
    }
  }

  const sh = k === 5 ? shake(t, ev(5), 30, 0.6) : k >= 2 && k <= 4 ? shake(t, [ev(1), ev(2), ev(4)][k - 2], 14, 0.3) : [0, 0];
  const camT = `translate(${540 + sh[0]} ${960 + sh[1]}) scale(${zoom}) translate(${-cx} ${-cy})`;

  return (
    <AbsoluteFill style={{ background: "#fbf7ef" }}>
      <Audio src={staticFile("audio.wav")} />
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <g transform={camT}>{scene}</g>
      </svg>
      <ColorFlash t={t} at={ev(5)} color="#ffffff" peak={0.7} />
      <ImpactText t={t} at={ev(1)} text="+1 LIE" color="#ff4d4d" y={1300} />
      <ImpactText t={t} at={ev(2)} text="+1 LIE" color="#ff4d4d" y={1300} />
      <ImpactText t={t} at={ev(4)} text="BOING!" color="#ffd54a" y={1300} />
      <ImpactText t={t} at={ev(5)} text="CRASH" color="#ff4d4d" y={1250} />
      <Captions t={t} />
    </AbsoluteFill>
  );
};
