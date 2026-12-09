import timing from "../timing.json";

export const L = timing.lines;
export const TOTAL = timing.total;
export const EVENTS: Record<string, number> = timing.events;
/** start time (s) of narration line i */
export const at = (i: number) => L[i].start;
/** end time (s) of narration line i */
export const end = (i: number) => L[i].start + L[i].dur;
export const fmt = (n: number) => n.toLocaleString("en-US");
/** index of the shot active at time t, one shot per narration line */
export const shotStart = (i: number) => (i === 0 ? 0 : at(i) - 0.12);

const MOUTH: string = (timing as { mouth?: string }).mouth ?? "";
const ROUND: string = (timing as { round?: string }).round ?? "";
/** lip sync from the narration audio: level 0 closed … 3 wide, round = O/U sound. Empty timing → null (fallback flapping). */
export const mouthAt = (t: number): { level: number; round: boolean } | null => {
  if (!MOUTH) return null;
  const f = Math.max(0, Math.floor(t * 30));
  return { level: Number(MOUTH[f] ?? 0), round: ROUND[f] === "1" };
};
