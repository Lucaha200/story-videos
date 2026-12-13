// Word timing and animation helpers. Every action lands on a spoken word: cue(part, 'word') is the second it is said.
import TL from '../timeline.json';
import { clamp, ease, easeOut } from './stage';

type W = { w: string; t?: string; s: number; e: number };
type Part = { n: number; start: number; dur: number; words: W[] };
const parts = (TL as any).parts as Part[];
const part = (n: number) => { const p = parts.find((x) => x.n === n); if (!p) throw new Error(`no part ${n} in timeline.json`); return p; };

/** absolute time (s) of a spoken word: part number, the word as written (any case), which occurrence */
export const cue = (n: number, w: string, k = 0): number => {
  const hits = part(n).words.filter((x) => x.w === w.toLowerCase().replace(/[^a-z0-9']/g, ''));
  if (!hits[k]) throw new Error(`cue not found: part ${n} "${w}" #${k}`);
  return hits[k].s;
};
export const cueEnd = (n: number, w: string, k = 0) => { const hits = part(n).words.filter((x) => x.w === w.toLowerCase()); if (!hits[k]) throw new Error(`cue not found: part ${n} "${w}"`); return hits[k].e; };
export const ps = (n: number) => part(n).start;
export const pe = (n: number) => part(n).start + part(n).dur;
export const END = (TL as any).end as number;
export const ESTIMATED = !!(TL as any).estimated;
export const allWords = (): W[] => parts.flatMap((p) => p.words);
export const partWords = (n: number) => part(n).words;

/** caption chunks: one word at a time, a tiny word (a, of, in, the...) rides with the next one */
export const captionWords = () => {
  const out: { w: string; t: string; s: number; e: number }[] = [];
  for (const p of parts) {
    const ws = p.words; let i = 0;
    while (i < ws.length) {
      const a = ws[i]; const txt = a.t || a.w;
      if (txt.replace(/\W/g, '').length <= 2 && i + 1 < ws.length && !/[.,!]$/.test(txt)) { const b = ws[i + 1]; out.push({ w: a.w, t: `${txt} ${b.t || b.w}`, s: a.s, e: b.e }); i += 2; }
      else { out.push({ w: a.w, t: txt, s: a.s, e: a.e }); i += 1; }
    }
  }
  for (let i = 0; i < out.length - 1; i++) out[i].e = Math.min(Math.max(out[i].e, out[i + 1].s - 0.02), out[i + 1].s - 0.01);
  return out;
};

/** keyframed number: kf(t, [[t0, v0], [t1, v1], ...]) eased between keys; holds before the first and after the last */
export const kf = (t: number, keys: [number, number][], dur = 0.35, fn = ease) => {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [tt, vv] = keys[i]; const u = fn(clamp((t - tt) / dur)); v = v + (vv - v) * u; }
  return v;
};
/** the same for arm angles [shoulder, elbow] */
export const kfArm = (t: number, keys: [number, [number, number]][], dur = 0.3): [number, number] =>
  [kf(t, keys.map(([a, b]) => [a, b[0]]), dur), kf(t, keys.map(([a, b]) => [a, b[1]]), dur)];
/** a mouth that moves while this character speaks: pass the parts they speak */
export const talking = (t: number, ns: number[]) => {
  for (const n of ns) for (const w of part(n).words) if (t >= w.s && t <= w.e) { const k = (t - w.s) / Math.max(0.08, w.e - w.s); return 0.35 + 0.65 * Math.abs(Math.sin(k * Math.PI * Math.max(1, Math.round((w.e - w.s) / 0.12)))); }
  return 0;
};
/** blinks every few seconds (seeded per character) */
export const blink = (t: number, seed = 0) => { const p = 3.1 + (seed % 5) * 0.37; const x = (t + seed * 0.7) % p; return x < 0.11 ? 1 : 0; };
/** a pop-in scale for a prop appearing on a word */
export const pop = (t: number, at: number, d = 0.25) => { const u = clamp((t - at) / d); return u <= 0 ? 0 : easeOut(u) * (1 + 0.18 * Math.sin(u * Math.PI)); };
export const since = (t: number, at: number) => Math.max(0, t - at);
