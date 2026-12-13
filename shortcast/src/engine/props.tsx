// The set kit: ground, buildings, nature and props, all toon-shaded with ink. Build a story's world from these
// and from Ink + box/cyl/sph/cone/prism for anything new (see references/world.md).
import React from 'react';
import * as THREE from 'three';
import { box, cone, cyl, ico, Ink, plane, prism, sph, toon } from './ink';
import { labelTexture, paint, rng, shade } from './paint';
import { V3 } from './stage';

type P = { at?: V3; rot?: number; s?: number };
const G: React.FC<P & { children: React.ReactNode }> = ({ at = [0, 0, 0], rot = 0, s = 1, children }) => <group position={at} rotation={[0, rot, 0]} scale={s}>{children}</group>;

/** a big ground plane with a painted texture; kind = grass | gravel | cobble | planks | flat | rock */
export const Ground: React.FC<{ kind?: string; color?: string; size?: number; rep?: number; y?: number; at?: V3 }> = ({ kind = 'grass', color = '#6fae3f', size = 300, rep = 60, y = 0, at = [0, 0, 0] }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[at[0], y, at[2]]} receiveShadow geometry={plane(size, size)} material={toon(color, paint(kind, { base: color, rep: [rep, rep] }))} />
);
/** a strip of a different surface (a road, a path, a deck) lying on the ground */
export const Strip: React.FC<P & { w: number; l: number; kind?: string; color?: string; rep?: number }> = ({ at = [0, 0, 0], rot = 0, w, l, kind = 'cobble', color = '#a39a92', rep = 3 }) => (
  <mesh rotation={[-Math.PI / 2, 0, rot]} position={[at[0], at[1] + 0.01, at[2]]} receiveShadow geometry={plane(w, l)} material={toon(color, paint(kind, { base: color, rep: [w / rep, l / rep] }))} />
);

export const House: React.FC<P & { w?: number; h?: number; d?: number; wall?: string; roof?: string; kind?: 'plaster' | 'bricks' | 'planks'; door?: string; seed?: number }> = ({ w = 4, h = 3.2, d = 4, wall = '#f1d9a8', roof = '#c0472f', kind = 'plaster', door = '#7a3f1d', seed = 1, ...p }) => {
  const r = rng(seed);
  const wallM = toon(wall, paint(kind, { base: wall, seed })), roofM = toon(roof, paint('roof', { base: roof, seed }));
  const win = toon('#ffd98a', null, { emissive: '#ffb347', ei: 0.35 });
  const trim = toon(shade(wall, -0.35));
  return <G {...p}>
    <Ink geo={box(w, h, d, 2)} mat={wallM} position={[0, h / 2, 0]} />
    <Ink geo={prism(w + 0.6, h * 0.55, d + 0.5, 2)} mat={roofM} position={[0, h, 0]} />
    <Ink geo={box(0.5, 1.1, 0.5)} mat={toon('#8a4b33', paint('bricks', { base: '#9a5a3f' }))} position={[w * 0.25, h + h * 0.45, d * 0.1]} />
    <Ink geo={box(0.9, 1.7, 0.12)} mat={toon(door, paint('planks', { base: door, seed }))} position={[-w * 0.18, 0.85, d / 2 + 0.03]} />
    {[-1, 1].map((s) => <group key={s}>
      <Ink geo={box(0.8, 0.8, 0.1)} mat={win} position={[w * 0.22 * s + (s < 0 ? -0.2 : 0.3), h * 0.62, d / 2 + 0.03]} />
      <Ink geo={box(1.0, 0.12, 0.2)} mat={trim} position={[w * 0.22 * s + (s < 0 ? -0.2 : 0.3), h * 0.62 - 0.48, d / 2 + 0.08]} />
    </group>)}
    {r() < 0.5 && <Ink geo={box(0.8, 0.8, 0.1)} mat={win} position={[w / 2 + 0.03, h * 0.6, 0]} rotation={[0, Math.PI / 2, 0]} />}
  </G>;
};

export const Tree: React.FC<P & { kind?: 'round' | 'pine' | 'palm'; leaf?: string; seed?: number }> = ({ kind = 'round', leaf = '#4f9a3a', seed = 1, ...p }) => {
  const r = rng(seed), trunk = toon('#7a4a2a', paint('planks', { base: '#7a4a2a', seed }));
  const lm = toon(leaf, paint('grass', { base: leaf, seed, rep: [2, 2] }));
  if (kind === 'pine') return <G {...p}><Ink geo={cyl(0.18, 0.26, 1.4, 8)} mat={trunk} position={[0, 0.7, 0]} />
    {[0, 1, 2].map((i) => <Ink key={i} geo={cone(1.6 - i * 0.4, 1.9, 9)} mat={lm} position={[0, 1.9 + i * 1.05, 0]} rotation={[0, r() * 3, 0]} />)}</G>;
  if (kind === 'palm') return <G {...p}><Ink geo={cyl(0.16, 0.26, 5, 8)} mat={trunk} position={[0.3, 2.5, 0]} rotation={[0, 0, -0.12]} />
    {[0, 1, 2, 3, 4, 5].map((i) => <Ink key={i} geo={box(2.6, 0.08, 0.7)} mat={lm} position={[0.6 + Math.cos(i) * 1.1, 4.9, Math.sin(i) * 1.1]} rotation={[0, -i, -0.45]} />)}</G>;
  return <G {...p}><Ink geo={cyl(0.2, 0.3, 1.8, 8)} mat={trunk} position={[0, 0.9, 0]} />
    {[[0, 2.6, 0, 1.35], [0.7, 2.2, 0.3, 0.9], [-0.7, 2.3, -0.2, 0.95], [0.1, 3.3, 0.1, 0.9]].map(([x, y, z, s], i) =>
      <Ink key={i} geo={ico(s * (0.9 + r() * 0.2), 1)} mat={lm} position={[x, y, z]} edges={false} />)}</G>;
};

export const Rock: React.FC<P & { color?: string; seed?: number }> = ({ color = '#9c8f86', seed = 1, ...p }) => <G {...p}>
  <Ink geo={ico(0.6, 0)} mat={toon(color, paint('rock', { base: color, seed }))} position={[0, 0.3, 0]} rotation={[seed, seed * 2, 0]} scale={[1.3, 0.8, 1]} />
</G>;

export const Barrel: React.FC<P & { color?: string; label?: boolean; open?: boolean }> = ({ color = '#a8662f', open, ...p }) => {
  const wood = toon(color, paint('planks', { base: color, seed: 4, rep: [2, 1] })), hoop = toon('#4a4a52');
  return <G {...p}>
    <Ink geo={cyl(0.42, 0.42, 1.0, 14)} mat={wood} position={[0, 0.5, 0]} />
    <Ink geo={cyl(0.5, 0.5, 0.36, 14)} mat={wood} position={[0, 0.5, 0]} />
    {[0.12, 0.88].map((y) => <Ink key={y} geo={cyl(0.47, 0.47, 0.07, 14)} mat={hoop} position={[0, y, 0]} edges={false} />)}
    {open && <mesh position={[0, 1.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.38, 20]} /><primitive object={toon('#e2dd9a', paint('kraut', { base: '#e2dd9a', seed: 9, rep: [1.2, 1.2] }))} attach="material" /></mesh>}
  </G>;
};
export const Crate: React.FC<P & { color?: string; size?: number }> = ({ color = '#c08a4a', size = 0.9, ...p }) => <G {...p}>
  <Ink geo={box(size, size, size, 0.9)} mat={toon(color, paint('planks', { base: color, seed: 2 }))} position={[0, size / 2, 0]} />
</G>;
export const Fence: React.FC<P & { n?: number; color?: string }> = ({ n = 5, color = '#c99a5b', ...p }) => {
  const m = toon(color, paint('planks', { base: color, seed: 5 }));
  return <G {...p}>{Array.from({ length: n }, (_, i) => <Ink key={i} geo={box(0.16, 1.1, 0.16)} mat={m} position={[i * 1.1, 0.55, 0]} />)}
    {[0.4, 0.85].map((y) => <Ink key={y} geo={box((n - 1) * 1.1 + 0.3, 0.12, 0.08)} mat={m} position={[(n - 1) * 0.55, y, 0.08]} />)}</G>;
};
export const Lamp: React.FC<P & { lit?: number }> = ({ lit = 0.6, ...p }) => <G {...p}>
  <Ink geo={cyl(0.06, 0.09, 3, 8)} mat={toon('#2b2d36')} position={[0, 1.5, 0]} />
  <Ink geo={box(0.36, 0.46, 0.36)} mat={toon('#ffe3a3', null, { emissive: '#ffb347', ei: lit })} position={[0, 3.2, 0]} />
  {lit > 0.3 && <pointLight position={[0, 3.2, 0]} intensity={lit * 6} distance={7} color="#ffbf6b" />}
</G>;
export const Table: React.FC<P & { w?: number; d?: number; color?: string; cloth?: string }> = ({ w = 3, d = 1.4, color = '#8a5530', cloth, ...p }) => {
  const m = toon(color, paint('planks', { base: color, seed: 3 }));
  return <G {...p}>
    <Ink geo={box(w, 0.12, d)} mat={cloth ? toon(cloth, paint('cloth', { base: cloth })) : m} position={[0, 1.0, 0]} />
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <Ink key={i} geo={box(0.12, 1.0, 0.12)} mat={m} position={[x * (w / 2 - 0.15), 0.5, z * (d / 2 - 0.15)]} />)}
  </G>;
};
export const Plate: React.FC<P & { food?: string }> = ({ food = '#e2dd9a', ...p }) => <G {...p}>
  <Ink geo={cyl(0.26, 0.2, 0.05, 18)} mat={toon('#ffffff')} position={[0, 0.03, 0]} edges={false} hull={0.6} />
  <Ink geo={sph(0.15, 10)} mat={toon(food, paint('kraut', { base: food, seed: 11 }))} position={[0, 0.07, 0]} scale={[1.2, 0.45, 1.2]} edges={false} hull={0.6} />
</G>;
export const Mountain: React.FC<P & { color?: string; h?: number; seed?: number }> = ({ color = '#c46a3c', h = 14, seed = 1, ...p }) => <G {...p}>
  <Ink geo={cone(h * 0.9, h, 6)} mat={toon(color, paint('rock', { base: color, seed, rep: [3, 3] }))} position={[0, h / 2, 0]} rotation={[0, seed, 0]} edges={false} />
</G>;

/** open sea: a painted water plane that rolls with time */
export const Sea: React.FC<{ t: number; color?: string; y?: number }> = ({ t, color = '#2f7fd1', y = 0 }) => {
  const tex = paint('water', { base: color, rep: [40, 40] }); tex.offset.set(t * 0.01, t * 0.006);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow geometry={plane(400, 400)} material={toon(color, tex)} />;
};

/** a wooden sailing ship's deck: deck top at y = 0, x from -3 to 3, bow toward -z, a raised stern deck from z = 6.
 *  Keep the camera inside |x| < 2.6 and z < 5.5 for deck shots. Rocks gently with the sea (put Sea at y = -2.4). */
export const ShipDeck: React.FC<{ t: number; at?: V3; rock?: number; sails?: boolean }> = ({ t, at = [0, 0, 0], rock = 1, sails = true }) => {
  const deck = toon('#b08a62', paint('planks', { base: '#b08a62', seed: 21 })), hull = toon('#6b3f22', paint('planks', { base: '#6b3f22', seed: 22 }));
  const rail = toon('#8a5330', paint('planks', { base: '#8a5330', seed: 23 })), mast = toon('#9a6a3a', paint('planks', { base: '#9a6a3a', seed: 24 }));
  const sail = toon('#f5ecd6', paint('cloth', { base: '#f5ecd6' }), { side: THREE.DoubleSide });
  const rope = toon('#3b2a1e');
  const ang = Math.sin(t * 0.9) * 0.012 * rock, pit = Math.sin(t * 0.6 + 1) * 0.008 * rock;
  const L = 30, Z = 2;   // deck length, centre z (deck runs z -13 to 17); mast at z -4
  return <group position={[at[0], at[1] + Math.sin(t * 0.9) * 0.04 * rock, at[2]]} rotation={[pit, 0, ang]}>
    <Ink geo={box(6, 0.3, L, 1.6)} mat={deck} position={[0, -0.15, Z]} />
    <Ink geo={box(6.6, 3, L + 0.6, 2)} mat={hull} position={[0, -1.65, Z]} />
    <Ink geo={prism(6.6, 5, 3, 2)} mat={hull} position={[0, -1.65, Z - L / 2 - 1.8]} rotation={[-Math.PI / 2, 0, 0]} />
    {[-1, 1].map((s) => <group key={s}>
      <Ink geo={box(0.24, 0.16, L)} mat={rail} position={[s * 3.12, 1.05, Z]} />
      <Ink geo={box(0.2, 0.5, L)} mat={hull} position={[s * 3.14, 0.25, Z]} />
      {Array.from({ length: 16 }, (_, i) => <Ink key={i} geo={box(0.14, 0.6, 0.14)} mat={rail} position={[s * 3.12, 0.7, Z - L / 2 + 0.5 + i * 1.93]} />)}
    </group>)}
    <Ink geo={cyl(0.22, 0.3, 18, 12)} mat={mast} position={[0, 9, -4]} />
    <Ink geo={cyl(0.1, 0.1, 6.5, 8)} mat={mast} position={[0, 13.5, -4]} rotation={[0, 0, Math.PI / 2]} />
    <Ink geo={cyl(0.12, 0.12, 7.5, 8)} mat={mast} position={[0, 7, -4]} rotation={[0, 0, Math.PI / 2]} />
    {sails && <Ink geo={box(6.2, 6, 0.05)} mat={sail} position={[0, 10.2, -3.85 + Math.sin(t * 1.3) * 0.05]} />}
    <Ink geo={cyl(0.18, 0.24, 14, 10)} mat={mast} position={[0, 7, 15]} />
    {sails && <Ink geo={box(5, 4.6, 0.05)} mat={sail} position={[0, 8.6, 15.15]} />}
    <Ink geo={cyl(0.1, 0.1, 5.5, 8)} mat={mast} position={[0, 11, 15]} rotation={[0, 0, Math.PI / 2]} />
    {[-1, 1].map((s) => [0, 1, 2].map((i) => <mesh key={`${s}${i}`} position={[s * 1.6, 7.0, -4 + (i - 1) * 0.9]} rotation={[0, 0, s * 0.215]} material={rope}>
      <cylinderGeometry args={[0.025, 0.025, 14.4, 4]} /></mesh>))}
    {[-9, -6, 6, 9, 12].map((z) => [-1, 1].map((sd) => <Cannon key={`${z}${sd}`} at={[sd * 2.45, 0, z]} rot={sd * Math.PI / 2} />))}
    <RopeCoil at={[2.3, 0, 4.6]} /><RopeCoil at={[-2.4, 0, -6.5]} s={0.8} />
    <Ink geo={cyl(0.28, 0.22, 0.42, 12)} mat={toon('#8a6038', paint('planks', { base: '#8a6038', seed: 25 }))} position={[2.5, 0.21, 0.4]} />
  </group>;
};

/** a ship cabin: plank walls, a beamed ceiling, a stern window full of sea light */
export const Cabin: React.FC<{ w?: number; d?: number; h?: number }> = ({ w = 10, d = 8, h = 3.4 }) => {
  const wall = toon('#9a6234', paint('planks', { base: '#9a6234', seed: 31 })), floor = toon('#b67a44', paint('planks', { base: '#b67a44', seed: 32, rep: [1, 1] }));
  const beam = toon('#5e3a1f', paint('planks', { base: '#5e3a1f', seed: 33 }));
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow geometry={plane(w, d)} material={toon('#b67a44', paint('planks', { base: '#b67a44', seed: 32, rep: [w / 3, d / 3] }))} />
    <Ink geo={box(w, h, 0.3, 2)} mat={wall} position={[0, h / 2, -d / 2]} />
    <Ink geo={box(0.3, h, d, 2)} mat={wall} position={[-w / 2, h / 2, 0]} />
    <Ink geo={box(0.3, h, d, 2)} mat={wall} position={[w / 2, h / 2, 0]} />
    {[-3, -1, 1, 3].map((x) => <Ink key={x} geo={box(0.35, 0.3, d)} mat={beam} position={[x * w / 8, h - 0.15, 0]} />)}
    {[-1.6, 0, 1.6].map((x) => <group key={x}>
      <Ink geo={box(1.2, 1.1, 0.1)} mat={toon('#bfe6ff', null, { emissive: '#9fd4ff', ei: 0.8 })} position={[x, h * 0.6, -d / 2 + 0.17]} />
      <Ink geo={box(1.36, 0.1, 0.2)} mat={beam} position={[x, h * 0.6 - 0.6, -d / 2 + 0.2]} /></group>)}
    <pointLight position={[0, h * 0.6, -d / 2 + 1]} intensity={8} distance={9} color="#cfe8ff" />
    {floor && null}
  </group>;
};

/** a painted sign or label (a flat board with words), e.g. on a barrel or over a door */
export const Sign: React.FC<P & { text: string; w?: number; h?: number; bg?: string; tilt?: number }> = ({ text, w = 0.7, h = 0.35, bg, tilt = 0, ...p }) => <G {...p}>
  <mesh rotation={[tilt, 0, 0]} geometry={plane(w, h)} material={toon('#ffffff', labelTexture(text, bg))} />
</G>;

/** a ship's cabin: plank walls, beams, stern windows of sea light, and a door gap in the right wall (z from d0 to d1) */
export const CabinRoom: React.FC<{ w?: number; d?: number; h?: number; night?: boolean }> = ({ w = 9, d = 8, h = 3.3, night }) => {
  const wall = toon('#a0683a', paint('planks', { base: '#a0683a', seed: 31 })), beam = toon('#5e3a1f', paint('planks', { base: '#5e3a1f', seed: 33 }));
  const floorM = toon('#b67a44', paint('planks', { base: '#b67a44', seed: 32, rep: [w / 3, d / 3] }));
  const glass = toon(night ? '#3a5bb8' : '#bfe6ff', null, { emissive: night ? '#2a48a8' : '#9fd4ff', ei: night ? 0.5 : 0.9 });
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow geometry={plane(w + 8, d + 4)} material={floorM} position={[4, 0, 0]} />
    <Ink geo={box(0.3, h + 0.6, d + 4, 1.6)} mat={wall} position={[w / 2 + 3.2, (h + 0.6) / 2, 0]} />
    <Ink geo={box(3.2, 0.3, d + 4, 1.6)} mat={beam} position={[w / 2 + 1.6, h + 0.1, 0]} />
    <Lantern at={[w / 2 + 1.6, h - 0.5, 1.2]} lit={0.7} />
    <Ink geo={box(w, h, 0.3, 1.6)} mat={wall} position={[0, h / 2, -d / 2]} />
    <Ink geo={box(0.3, h, d, 1.6)} mat={wall} position={[-w / 2, h / 2, 0]} />
    <Ink geo={box(0.3, h, d * 0.45, 1.6)} mat={wall} position={[w / 2, h / 2, -d * 0.275]} />
    <Ink geo={box(0.3, h, d * 0.25, 1.6)} mat={wall} position={[w / 2, h / 2, d * 0.375]} />
    <Ink geo={box(0.3, h * 0.3, d * 0.3, 1.6)} mat={wall} position={[w / 2, h * 0.85, d * 0.1]} />
    {[-3, -1, 1, 3].map((x) => <Ink key={x} geo={box(0.32, 0.3, d)} mat={beam} position={[x * w / 8, h - 0.15, 0]} />)}
    {[-2.2, 0, 2.2].map((x) => <group key={x}>
      <Ink geo={box(1.3, 1.1, 0.1)} mat={glass} position={[x, h * 0.58, -d / 2 + 0.17]} />
      <Ink geo={box(0.08, 1.1, 0.14)} mat={beam} position={[x, h * 0.58, -d / 2 + 0.2]} />
      <Ink geo={box(1.3, 0.08, 0.14)} mat={beam} position={[x, h * 0.58, -d / 2 + 0.2]} />
      <Ink geo={box(1.5, 0.12, 0.28)} mat={beam} position={[x, h * 0.58 - 0.6, -d / 2 + 0.25]} /></group>)}
    <pointLight position={[0, h * 0.6, -d / 2 + 1.2]} intensity={night ? 3 : 9} distance={10} color={night ? '#7d9cff' : '#d6ecff'} />
  </group>;
};

/** a hanging lantern with warm light */
export const Lantern: React.FC<P & { lit?: number }> = ({ lit = 1, ...p }) => <G {...p}>
  <Ink geo={cyl(0.02, 0.02, 0.8, 4)} mat={toon('#2b2d36')} position={[0, 0.4, 0]} />
  <Ink geo={box(0.3, 0.4, 0.3)} mat={toon('#ffe3a3', null, { emissive: '#ffb347', ei: 1.4 * lit })} position={[0, -0.15, 0]} />
  <Ink geo={cone(0.24, 0.16, 4)} mat={toon('#2b2d36')} position={[0, 0.12, 0]} rotation={[0, Math.PI / 4, 0]} />
  <pointLight position={[0, -0.2, 0]} intensity={10 * lit} distance={9} decay={1.6} color="#ffb766" castShadow={false} />
</G>;

/** a deck cannon on its wooden carriage, barrel along +z before rotation */
export const Cannon: React.FC<P> = (p) => <G {...p}>
  <Ink geo={box(0.8, 0.4, 1.1)} mat={toon('#7a4a28', paint('planks', { base: '#7a4a28', seed: 41 }))} position={[0, 0.3, 0]} />
  {[-1, 1].map((x) => [-1, 1].map((z) => <Ink key={`${x}${z}`} geo={cyl(0.18, 0.18, 0.1, 12)} mat={toon('#4a3020')} position={[x * 0.42, 0.18, z * 0.35]} rotation={[0, 0, Math.PI / 2]} />))}
  <Ink geo={cyl(0.16, 0.22, 1.6, 14)} mat={toon('#2c2f36')} position={[0, 0.62, 0.35]} rotation={[Math.PI / 2, 0, 0]} />
</G>;
/** a coil of rope lying on the deck */
export const RopeCoil: React.FC<P> = (p) => <G {...p}>
  {[0, 1, 2].map((i) => <mesh key={i} position={[0, 0.07 + i * 0.09, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow material={toon('#c9a46a', paint('cloth', { base: '#c9a46a', seed: 42 + i }))}>
    <torusGeometry args={[0.42 - i * 0.06, 0.06, 8, 24]} /></mesh>)}
</G>;
