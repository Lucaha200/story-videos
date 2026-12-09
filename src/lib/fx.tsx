/* Fun & excitement overlays (DOM, drawn above the 3D canvas, below the captions).
 * All driven by t (seconds) – no CSS animations. */
import React from "react";
import { Easing, interpolate, random } from "remotion";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Meme-style impact text ("NOPE", "BRUH", "WAIT WHAT?!") that slams in, wobbles and pops out.
 *  Place it in the lower-middle so it never covers the captions at the top. */
export const ImpactText: React.FC<{
  t: number;
  at: number;
  text: string;
  dur?: number;
  color?: string;
  y?: number;
  rotate?: number;
  size?: number;
}> = ({ t, at, text, dur = 1.1, color = "#ffe14d", y = 1180, rotate = -6, size }) => {
  if (t < at || t > at + dur) return null;
  const fs = size ?? Math.min(150, Math.floor(940 / (text.length * 0.8)));
  const k = t - at;
  const slam = interpolate(k, [0, 0.09, 0.18], [2.4, 0.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const out = interpolate(k, [dur - 0.15, dur], [1, 0], clamp);
  const wob = Math.sin(k * 30) * Math.max(0, 1 - k * 4) * 4;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", opacity: out }}>
      <span
        style={{
          fontFamily: "'Archivo Black', 'DM Sans', sans-serif",
          fontWeight: 900,
          fontSize: fs,
          lineHeight: 1,
          color,
          WebkitTextStroke: "16px #000",
          paintOrder: "stroke fill",
          textShadow: "0 12px 0 #000",
          scale: String(slam),
          rotate: `${rotate + wob}deg`,
          display: "inline-block",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </span>
    </div>
  );
};

/** Anime speed lines for chases, sprints and big reveals. strength 0..1 (fade it in/out with interpolate). */
export const SpeedLines: React.FC<{ t: number; strength: number }> = ({ t, strength }) => {
  if (strength <= 0.01) return null;
  const frame = Math.floor(t * 30);
  return (
    <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: strength }}>
      {Array.from({ length: 46 }).map((_, i) => {
        const a = (i / 46) * Math.PI * 2 + random(`sl${i}-${frame % 6}`) * 0.12;
        const r0 = 520 + random(`r${i}-${frame % 4}`) * 260;
        const r1 = 1500;
        const cx = 540;
        const cy = 960;
        const w = 4 + random(`w${i}`) * 10;
        return (
          <line key={i} x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1}
            stroke="white" strokeWidth={w} strokeOpacity={0.75} strokeLinecap="round" />
        );
      })}
    </svg>
  );
};

/** Full-screen colour flash (white for a "click"/reveal, red for danger, yellow for a joke beat). */
export const ColorFlash: React.FC<{ t: number; at: number; color?: string; peak?: number; dur?: number }> = ({ t, at, color = "#ffffff", peak = 0.8, dur = 0.25 }) => {
  const o = interpolate(t, [at, at + 0.04, at + dur], [0, peak, 0], clamp);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", inset: 0, background: color, opacity: o }} />;
};

/** Freeze-frame label for a comedic beat: "Me:" / "Max, 2 seconds later:" – sits under the captions. */
export const FreezeLabel: React.FC<{ t: number; from: number; to: number; text: string }> = ({ t, from, to, text }) => {
  if (t < from || t > to) return null;
  const pop = interpolate(t, [from, from + 0.12], [0.6, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  return (
    <div style={{ position: "absolute", left: 60, top: 600, scale: String(pop), transformOrigin: "0 50%" }}>
      <span style={{ background: "#000", color: "#fff", fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: 58, padding: "10px 26px", borderRadius: 14 }}>
        {text}
      </span>
    </div>
  );
};

/** Desaturate + slightly zoom the whole picture while frozen (wrap the 3D canvas style with this). */
export const freezeStyle = (frozen: boolean): React.CSSProperties =>
  frozen ? { filter: "saturate(0.15) contrast(1.15)", scale: "1.04" } : {};

/** Camera shake offset for impacts: add to the camera position. amount ~0.1–0.25. */
export const shake = (t: number, at: number, amount = 0.18, dur = 0.35): [number, number] => {
  const k = t - at;
  if (k < 0 || k > dur) return [0, 0];
  const f = 1 - k / dur;
  return [Math.sin(t * 61) * amount * f, Math.cos(t * 53) * amount * f];
};
