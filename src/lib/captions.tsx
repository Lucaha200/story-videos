import React from "react";
import timing from "../timing.json";
import { L } from "./timing";

const EMPH = new Set(timing.emphasis.map((w: string) => w.toLowerCase()));

/** Captions like the reference: 2–3 words at a time, white with black outline, key words in CAPS. */
export const Captions: React.FC<{ t: number }> = ({ t }) => {
  const line = L.find((l) => t >= l.start - 0.05 && t <= l.start + l.dur + 0.25);
  if (!line) return null;
  const words = line.text.split(" ");
  const chunks: string[][] = [];
  let cur: string[] = [];
  words.forEach((w) => {
    cur.push(w);
    if (cur.length >= 3 || /[.,!?…]$/.test(w)) {
      chunks.push(cur);
      cur = [];
    }
  });
  if (cur.length) chunks.push(cur);
  const weights = chunks.map((c) => c.join(" ").length + 3);
  const tot = weights.reduce((a, b) => a + b, 0);
  let acc = line.start;
  let show = chunks[chunks.length - 1];
  for (let i = 0; i < chunks.length; i++) {
    const d = (weights[i] / tot) * line.dur;
    if (t < acc + d) {
      show = chunks[i];
      break;
    }
    acc += d;
  }
  const txt = show.map((w) => (EMPH.has(w.toLowerCase().replace(/[^a-z']/g, "")) ? w.toUpperCase() : w)).join(" ");
  return (
    <div style={{ position: "absolute", left: 120, right: 120, top: 380, textAlign: "center" }}>
      <span
        style={{
          fontFamily: "'DM Sans', 'Fira Sans', sans-serif", fontWeight: 700, fontSize: 82, lineHeight: 1.08, color: "white",
          WebkitTextStroke: "9px #000", paintOrder: "stroke fill", letterSpacing: -1,
        }}
      >
        {txt}
      </span>
    </div>
  );
};
