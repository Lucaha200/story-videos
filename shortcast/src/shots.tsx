// "He made every pipe in London twice as big as it needed to be." One function per shot; every move sits on a spoken word.
import React from 'react';
import * as THREE from 'three';
import { House, Lamp, Sign, Strip, Table, Tree, Ground } from './engine/props';
import { CamKey, camAt, Cloud, key, mixMood, Mood, MOODS, Person, shot, World } from './engine/stage';
import { Look } from './engine/toon';
import { blink, cue, kf, kfArm, pe, pop, ps, talking } from './engine/time';
import { box, cyl, Ink, sph, toon, cone } from './engine/ink';
import { paint } from './engine/paint';
import { Bench, Boat, Cart, Plant, RoomWall, Skyline, Smoke, StreetClutter, Walkers, Works } from './sets';
import { Barrel, Crate, Lantern } from './engine/props';

// ---- the cast ---------------------------------------------------------------------------------------------------
const BAZ: Look = { hat: 'top', hatColor: '#1d1b24', coat: 'jacket', coatColor: '#2d2f3d', trim: '#c9a64a', hair: 'side', hairColor: '#4a2f1c', beard: 'moustache', pants: '#3a3a48' };
const LORD: Look = { hat: 'top', hatColor: '#3a1d1d', coat: 'vest', coatColor: '#7a2230', trim: '#e7c35a', hair: 'none', beard: 'full', hairColor: '#cfc8bd', width: 1.15, cheeks: true, pants: '#2b2b33' };
const P1: Look = { hat: 'bowler', hatColor: '#3b2b20', coat: 'jacket', coatColor: '#5a6b3a', hair: 'side', hairColor: '#6b4226', pants: '#4a3b2b' };
const P2: Look = { hat: 'none', coat: 'apron', coatColor: '#c9b48a', trim: '#8a3b3b', hair: 'bun', hairColor: '#8a4a24', pants: '#6a3b3b' };
const P3: Look = { hat: 'cap', hatColor: '#4a4a5a', coat: 'vest', coatColor: '#7a5a3a', hair: 'tuft', hairColor: '#2b1b10', beard: 'stubble', pants: '#3b3b4a' };
const P4: Look = { hat: 'none', coat: 'plain', coatColor: '#3f6fa8', hair: 'long', hairColor: '#d9a441', pants: '#2b3b5a', cheeks: true };
const W1: Look = { hat: 'helmet', hatColor: '#c98a2a', coat: 'vest', coatColor: '#a8562f', hair: 'tuft', beard: 'stubble', pants: '#3b3b4a' };
const W2: Look = { hat: 'cap', hatColor: '#2b2b3a', coat: 'stripes', coatColor: '#4a6a8a', hair: 'side', hairColor: '#7a4a24', pants: '#4a3b2b' };
const CROWD = [P1, P2, P3, P4, W2, P2, P1, P4];

// ---- moods ------------------------------------------------------------------------------------------------------
const STINK: Mood = { ...MOODS.golden, sky: ['#5c6b2e', '#9fa55a', '#d6c98a'], sun: '#e8e09a', hemiSky: '#a8b070', hemiGround: '#7a6a3a', fog: '#b4ad6a', fogNear: 18, fogFar: 90 };
const SEWER: Mood = { ...MOODS.inside, sky: ['#1a140f', '#2a2018', '#3a2c20'], fog: '#2a1f16', fogNear: 6, fogFar: 40, sun: '#ffcf8a', sunI: 1.6, hemiI: 1.0 };

// ---- set pieces made for this story ------------------------------------------------------------------------------
const brick = (c = '#9a5a3f', rep: [number, number] = [6, 2]) => toon(c, paint('bricks', { base: c, rep }), { side: THREE.DoubleSide });
/** a brick pipe lying along z, open at both ends (r = radius), mouth at z = 0 going back to -len */
const Pipe: React.FC<{ at?: [number, number, number]; r: number; len?: number; s?: number; rot?: number; inside?: boolean }> = ({ at = [0, 0, 0], r, len = 12, s = 1, rot = 0, inside }) =>
  <group position={at} rotation={[0, rot, 0]} scale={s}>
    <mesh position={[0, r, -len / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow castShadow material={brick('#9a5a3f', [Math.max(2, r * 4), len / 2])}>
      <cylinderGeometry args={[r, r, len, 28, 1, true]} /></mesh>
    <mesh position={[0, r, 0]} material={toon('#6e3c28', paint('bricks', { base: '#6e3c28' }))} castShadow>
      <torusGeometry args={[r, Math.max(0.08, r * 0.09), 10, 32]} /></mesh>
    <mesh position={[0, r, -len + 0.05]} material={toon('#120c08')}><circleGeometry args={[r, 28]} /></mesh>
  </group>;
/** a cheerful brown swirl */
const Poop: React.FC<{ at: [number, number, number]; s?: number }> = ({ at, s = 1 }) => {
  const m = toon('#7a4a24', paint('flat', { base: '#7a4a24', seed: 4 }));
  if (s <= 0) return null;
  return <group position={at} scale={s}>
    <Ink geo={sph(0.5, 16)} mat={m} position={[0, 0.25, 0]} scale={[1, 0.55, 1]} hull={1} />
    <Ink geo={sph(0.37, 16)} mat={m} position={[0, 0.58, 0]} scale={[1, 0.6, 1]} hull={1} />
    <Ink geo={sph(0.24, 16)} mat={m} position={[0, 0.84, 0]} scale={[1, 0.7, 1]} hull={1} />
    <Ink geo={cone(0.13, 0.28, 12)} mat={m} position={[0.03, 1.07, 0]} rotation={[0, 0, -0.35]} hull={1} />
    {[-1, 1].map((k) => <group key={k}><mesh position={[k * 0.13, 0.62, 0.33]} material={toon('#ffffff')}><sphereGeometry args={[0.09, 12, 10]} /></mesh>
      <mesh position={[k * 0.13, 0.62, 0.41]} material={toon('#111111')}><sphereGeometry args={[0.045, 10, 8]} /></mesh></group>)}
  </group>;
};
/** a white toilet, front toward +z */
const Toilet: React.FC<{ at: [number, number, number]; s?: number; rot?: number; lid?: number }> = ({ at, s = 1, rot = 0, lid = 0 }) => {
  const w = toon('#f4f2ec'), dk = toon('#d8d4ca');
  if (s <= 0) return null;
  return <group position={at} scale={s} rotation={[0, rot, 0]}>
    <Ink geo={cyl(0.28, 0.2, 0.45, 18)} mat={w} position={[0, 0.22, 0.12]} hull={1} />
    <Ink geo={cyl(0.36, 0.3, 0.22, 20)} mat={w} position={[0, 0.52, 0.12]} hull={1} />
    <mesh position={[0, 0.635, 0.12]} rotation={[-Math.PI / 2, 0, 0]} material={toon('#5aa0d8')}><circleGeometry args={[0.3, 20]} /></mesh>
    <mesh position={[0, 0.66, 0.12]} rotation={[-Math.PI / 2, 0, 0]} material={toon('#ffffff')}><torusGeometry args={[0.3, 0.05, 8, 24]} /></mesh>
    <Ink geo={box(0.6, 0.55, 0.22)} mat={w} position={[0, 0.85, -0.25]} hull={1} />
    <Ink geo={box(0.66, 0.06, 0.26)} mat={dk} position={[0, 1.14, -0.25]} hull={1} />
    <group position={[0, 0.66, -0.12]} rotation={[-lid, 0, 0]}><Ink geo={cyl(0.37, 0.37, 0.04, 20)} mat={dk} position={[0, 0, 0.26]} hull={1} /></group>
  </group>;
};
/** a tall block of flats with lit windows */
const Tower: React.FC<{ at: [number, number, number]; h: number; w?: number; c?: string; grow?: number }> = ({ at, h, w = 5, c = '#c9c2b4', grow = 1 }) => {
  if (grow <= 0) return null;
  const rows = Math.floor(h / 1.6), cols = Math.floor(w / 1.4);
  const win = toon('#ffe08a', null, { emissive: '#ffb347', ei: 0.9 });
  return <group position={at} scale={[1, grow, 1]}>
    <Ink geo={box(w, h, w, 2)} mat={toon(c, paint('plaster', { base: c, seed: Math.round(h) }))} position={[0, h / 2, 0]} hull={1} />
    {Array.from({ length: rows * cols }, (_, i) => { const r = Math.floor(i / cols), k = i % cols; return (i * 7) % 3 === 0 ? null :
      <mesh key={i} position={[-w / 2 + 0.7 + k * ((w - 1.4) / Math.max(1, cols - 1)), 1 + r * 1.6, w / 2 + 0.02]} material={win}><planeGeometry args={[0.6, 0.8]} /></mesh>; })}
  </group>;
};
/** green stink fumes drifting up */
const Fumes: React.FC<{ t: number; n?: number; spread?: number; y0?: number; amt?: number; z0?: number }> = ({ t, n = 8, spread = 6, y0 = 0.5, amt = 1, z0 = -6 }) => {
  const m = toon('#a8c84a', null, { transparent: true, opacity: 0.45 * amt, emissive: '#6a8a1a', ei: 0.3 });
  return <>{Array.from({ length: n }, (_, i) => { const ph = (t * 0.35 + i * 0.37) % 1; const x = Math.sin(i * 12.9) * spread, z = z0 - Math.abs(Math.cos(i * 7.3)) * spread;
    return <mesh key={i} position={[x + Math.sin(t * 1.5 + i) * 0.3, y0 + ph * 4, z]} scale={0.12 + ph * 0.4} material={m}><sphereGeometry args={[0.5, 10, 8]} /></mesh>; })}</>;
};
const Street: React.FC<{ t: number; seed?: number; lit?: number }> = ({ t, seed = 0, lit = 0.3 }) => <>
  <Ground kind="cobble" color="#8f857a" rep={80} />
  <Strip at={[0, 0, 0]} w={5} l={80} kind="cobble" color="#a39a92" />
  {[-1, 1].map((sd) => [0, 1, 2, 3, 4].map((i) => <House key={`${sd}${i}`} at={[sd * 6.2, 0, 6 - i * 5.2]} rot={-sd * Math.PI / 2} w={4.8} h={4.2 + ((i + seed) % 3) * 0.9} d={4.2}
    wall={['#d9c19a', '#c98f6a', '#e3d6b8', '#b8a48a'][(i + seed + (sd > 0 ? 2 : 0)) % 4]} roof={['#5a4a4a', '#7a4a3a', '#4a4a5a'][(i + seed) % 3]} kind={i % 2 ? 'bricks' : 'plaster'} seed={i + seed * 5 + (sd > 0 ? 11 : 0)} />))}
  <StreetClutter lit={lit} />
  <Skyline z={-30} />
  <Smoke t={t} at={[-5, 6.5, -4]} /><Smoke t={t + 1.3} at={[6.5, 7.2, -9]} /><Smoke t={t + 2.1} at={[-6, 7, -14]} />
</>;
const sky = () => <><Cloud at={[-24, 26, -80]} s={24} seed={1} /><Cloud at={[26, 30, -95]} s={28} seed={2} /><Cloud at={[2, 36, -120]} s={30} seed={3} /></>;
const W: React.FC<{ t: number; keys: CamKey[]; mood?: Mood; glide?: number; post?: any; children: React.ReactNode }> = ({ t, keys, mood = MOODS.day, glide = 0.8, post, children }) =>
  <World t={t} t0={keys[0][0]} mood={mood} cam={camAt(keys, t, glide)} post={post}>{children}</World>;

// 01 "He made every pipe in London twice as big as it needed to be."
export const Hook: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(1), tw = cue(1, 'twice');
  const grow = kf(t, [[s, 1], [tw - 0.05, 2]], 0.35);
  return <W t={t} keys={[key(s, shot([-0.3, 1.7, 1.4], 4.6, 14, 6)), key(tw - 0.1, shot([-0.5, 2.4, 1.0], 7.0, 10, 8))]} glide={0.5}>
    <Ground kind="grass" color="#6fae3f" /><Strip at={[0, 0, 0]} w={9} l={60} kind="gravel" color="#b3a58f" />
    {sky()}<Works t={t} /><Skyline z={-34} /><Smoke t={t} at={[-8, 8, -36]} /><Smoke t={t + 1} at={[9, 9, -40]} />
    <Walkers t={t} n={3} x={[2.5, 5]} z={[-3, -9]} />
    <Pipe at={[-1.6, 0, -0.8]} r={1.0 * grow} len={14} />
    <Person look={BAZ} pose={{ expr: t > tw ? 'smug' : 'calm', armF: kfArm(t, [[s, [20, 10]], [tw, [120, -5]]]), hold: 'cane', blink: blink(t, 1), squash: t > tw && t < tw + 0.25 ? 0.25 : 0 }} at={[0.8, 0, 1.5]} />
    {t > tw && <Sign text="x2" at={[1.0, 3.3, 1.4]} w={0.9} h={0.6} s={pop(t, tw)} bg="#ffd23f" />}
  </W>;
};

// 02 "You see, in eighteen fifty eight, London smelled so bad, they called it the Great Stink."
export const Stink: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(2), sm = cue(2, 'smelled'), st = cue(2, 'stink');
  const m = mixMood(MOODS.golden, STINK, Math.min(1, Math.max(0, (t - sm) / 0.8)));
  return <W t={t} mood={m} keys={[key(s, shot([0, 2.5, -2], 10, 0, 14)), key(sm, shot([0, 1.7, 0.6], 4.2, -6, 6)), key(st - 0.15, shot([0.2, 2.1, 0.4], 5.2, 8, 10))]} glide={0.7}>
    <Street t={t} /><Walkers t={t} n={4} z={[-4, -14]} /><Fumes t={t} n={16} amt={Math.min(1, Math.max(0, (t - sm) / 0.6))} />
    {[P1, P2, P3].map((l, i) => <Person key={i} look={l} pose={{ expr: t > sm ? 'disgust' : 'calm', green: t > sm + 0.2 ? 0.55 : 0, armF: kfArm(t, [[s, [10, 10]], [sm + i * 0.1, [95, 120]]]), blink: blink(t, i), face: i === 1 ? -1 : 1, lean: t > sm ? 8 : 0 }}
      at={[-1.3 + i * 1.3, 0, 0.2 - (i % 2) * 0.7]} />)}
    {t > st && <Sign text="THE GREAT STINK 1858" at={[0.2, 2.75, 0.9]} w={2.4} h={0.5} s={pop(t, st)} bg="#e7d39a" />}
  </W>;
};

// 03 "The river was basically one giant toilet. And people were dying of cholera."
export const River: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(3), to = cue(3, 'toilet'), ch = cue(3, 'cholera'), pe_ = cue(3, 'people');
  const m = t > pe_ - 0.1 ? mixMood(STINK, MOODS.storm, Math.min(1, (t - pe_ + 0.1) / 0.6)) : STINK;
  const water = paint('water', { base: '#6b5a2e', rep: [30, 30] }); water.offset.set(t * 0.01, 0);
  return <W t={t} mood={m} keys={[key(s, shot([0, 1.6, 2], 7, 0, 10)), key(to - 0.1, shot([0, 2.6, -6], 11, 0, 8)), key(pe_ - 0.1, shot([0.3, 1.7, 5.6], 3.4, 10, 6))]} glide={0.6}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, -95]} geometry={new THREE.PlaneGeometry(400, 200)} material={toon('#6b5a2e', water)} />
    <Ground kind="cobble" color="#9a8f84" at={[0, 0, 105]} size={200} />
    <Ink geo={box(60, 0.8, 0.4)} mat={toon('#8a7a6a', paint('bricks', { base: '#8a7a6a', rep: [30, 1] }))} position={[0, -0.2, 5.1]} />
    <Fumes t={t} n={10} spread={8} y0={-0.4} z0={-6} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -80]} material={toon('#9a8f84', paint('cobble', { base: '#9a8f84', rep: [60, 8] }))}><planeGeometry args={[300, 30]} /></mesh>
    <Ink geo={box(300, 1, 0.5)} mat={toon('#8a7a6a', paint('bricks', { base: '#8a7a6a', rep: [100, 1] }))} position={[0, -0.3, -65]} />
    <Skyline z={-74} />
    <Boat t={t} at={[-9, -0.6, -22]} rot={0.3} /><Boat t={t + 1} at={[11, -0.6, -40]} rot={-0.2} s={1.3} /><Boat t={t + 2} at={[-20, -0.6, -48]} s={1.2} />
    {[-6, -2, 2, 6].map((x) => <Lamp key={x} at={[x * 1.5, 0, 6.5]} lit={0.2} />)}
    {t > to - 0.3 && <Toilet at={[0, -0.7, -10]} s={pop(t, to - 0.2) * 4} />}
    {[P4, P3].map((l, i) => <Person key={i} look={l} pose={{ expr: t > pe_ ? 'sick' : 'disgust', green: t > pe_ ? 0.9 : 0.3, sweat: t > ch ? 1 : 0, blink: blink(t, i + 3), face: i ? -1 : 1, armF: [30, 90], lean: t > ch ? 12 : 0 }} at={[-0.7 + i * 1.5, 0, 6.2 - i * 0.5]} />)}
  </W>;
};

// 04 "So an engineer called Joseph Bazalgette had to build a brand new sewer system."
export const Office: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(4), jb = cue(4, 'joseph'), sy = cue(4, 'sewer');
  return <W t={t} mood={MOODS.inside} keys={[key(s, shot([0, 1.6, -0.6], 4.4, 0, 10)), key(jb - 0.1, shot([0, 1.8, -0.8], 2.6, -12, 4)), key(sy - 0.2, shot([0, 1.2, 0], 3.4, 0, 40))]} glide={0.6} post={{ aperture: 0.04 }}>
    <Ground kind="planks" color="#9a6a3a" rep={30} />
    <RoomWall z={-3} /><Plant at={[-2.4, 0, -2.2]} /><Plant at={[2.5, 0, -2.3]} s={0.8} /><Lantern at={[0.9, 1.06, 0.3]} s={0.6} />
    <Ink geo={box(0.6, 0.35, 0.4)} mat={toon('#7a4a2a')} position={[-0.9, 1.24, 0.2]} />
    <Table at={[0, 0, 0]} w={2.6} d={1.3} />
    <Sign text="SEWER PLAN" at={[0, 1.08, 0.1]} w={1.4} h={0.8} tilt={-Math.PI / 2} bg="#e9dfc2" />
    <Person look={BAZ} pose={{ expr: t > jb ? 'happy' : 'calm', armF: kfArm(t, [[s, [60, 40]], [jb, [150, -10]], [sy, [70, 40]]]), hold: 'paper', blink: blink(t, 1), look: 0.3 }} at={[0, 0, -0.9]} />
    {t > jb && <Sign text="JOSEPH BAZALGETTE" at={[0, 3.0, -0.6]} w={2.3} h={0.45} s={pop(t, jb)} bg="#ffd23f" />}
  </W>;
};

// 05 "He took the most crowded part of the city, and the most poop one person could make."
export const Crowd: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(5), cr = cue(5, 'crowded'), po = cue(5, 'poop');
  return <W t={t} keys={[key(s, shot([0, 2.2, -2], 9, 0, 14)), key(po - 0.15, shot([0.6, 1.5, 1.8], 3.4, 12, 6))]} glide={0.6}>
    <Street t={t} seed={3} />{sky()}<Walkers t={t} n={5} z={[-7, -16]} />
    {CROWD.map((l, i) => { const at = cr - 0.2 + i * 0.05; return t > at ? <Person key={i} look={l} pose={{ expr: t > po + 0.2 ? 'shock' : 'calm', blink: blink(t, i), face: i % 2 ? 1 : -1, squash: Math.max(0, 0.3 - (t - at) * 1.5) }}
      at={[-2 + (i % 4) * 1.3, 0, -1.5 - Math.floor(i / 4) * 1.6]} h={2.0} /> : null; })}
    {t > po - 0.1 && <Poop at={[0.4, 0, 1.6]} s={pop(t, po - 0.1) * 1.1} />}
  </W>;
};

// 06 "He worked out the pipe size. Then he doubled it."
export const Double: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(6), th = cue(6, 'then'), db = cue(6, 'doubled');
  const r = kf(t, [[s, 0.6], [db - 0.05, 1.2]], 0.3);
  return <W t={t} keys={[key(s, shot([-0.2, 1.6, 0.5], 4.6, 0, 6)), key(th, shot([-0.3, 1.9, 0.3], 5.8, 0, 8))]} glide={0.5}>
    <Ground kind="grass" color="#6fae3f" /><Strip at={[0, 0, 0]} w={9} l={60} kind="gravel" color="#b3a58f" />{sky()}<Works t={t} /><Skyline z={-34} />
    <Person look={W1} pose={{ expr: 'shock', blink: blink(t, 6), armF: [20, 60], hold: 'none' }} at={[-3.0, 0, -1.2]} h={2.0} />
    <Pipe at={[-1.0, 0, -0.8]} r={r} len={10} />
    <Person look={BAZ} pose={{ expr: t > db ? 'smug' : 'calm', hold: 'paper', armF: kfArm(t, [[s, [70, 40]], [db, [140, 0]]]), blink: blink(t, 1), face: -1, jump: t > db && t < db + 0.4 ? Math.sin((t - db) / 0.4 * Math.PI) * 0.5 : 0 }} at={[0.7, 0, 1.1]} />
    {t > db && <Sign text="DOUBLE!" at={[-1.0, 3.1, 0]} w={1.3} h={0.5} s={pop(t, db)} bg="#ffd23f" />}
  </W>;
};

// 07 (voice b) "Double? For poop? What a waste of money!"
export const Critic: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(7), wa = cue(7, 'waste');
  return <W t={t} mood={MOODS.inside} keys={[key(s, shot([0.2, 1.85, 0], 2.5, 10, 4)), key(wa - 0.1, shot([0.2, 1.75, 0], 2.0, -6, 2))]} glide={0.4} post={{ aperture: 0.05 }}>
    <Ground kind="planks" color="#7a4a2a" rep={30} />
    <RoomWall z={-2.5} color="#8a2f3a" />
    <Person look={LORD} pose={{ expr: t > wa ? 'angry' : 'shock', talk: talking(t, [7]), armF: kfArm(t, [[s, [40, 30]], [wa, [130, 20]]], 0.2), armB: [30, 60], blink: blink(t, 4), squash: t < s + 0.2 ? 0.3 : 0 }} at={[0.2, 0, 0]} />
  </W>;
};

// 08 "He did it anyway. Hundreds of miles of tunnels, under the whole city."
export const Tunnels: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(8), hu = cue(8, 'hundreds'), un = cue(8, 'under');
  return <W t={t} mood={t < un - 0.3 ? SEWER : MOODS.golden} keys={[key(s, shot([0, 1.6, 1.0], 3.6, 0, 4, 44)), key(hu - 0.1, shot([0, 1.6, -6], 3.4, 0, 2, 50)), key(un - 0.2, shot([0, -0.5, 0], 24, 0, 28, 40))]} glide={0.9}>
    {t < un - 0.3 ? <>
      <Pipe at={[0, -0.6, 8]} r={2.6} len={60} inside />
      {[-6, -18, -30].map((z) => <pointLight key={z} position={[0, 3, z]} intensity={10} distance={14} color="#ffbf6b" />)}
      {[-3, -9, -15, -21, -27].map((z, i) => <Lantern key={z} at={[i % 2 ? 1.9 : -1.9, 1.6, z]} s={0.7} />)}
      <Barrel at={[-1.6, -0.2, -5]} s={0.8} /><Crate at={[1.7, -0.15, -7]} size={0.6} /><Barrel at={[1.6, -0.2, -13]} s={0.8} />
      <Person look={W1} pose={{ expr: 'happy', armF: kfArm(t, [[s, [150, 0]], [s + 0.5, [110, 20]], [s + 1, [150, 0]], [s + 1.5, [110, 20]]]), blink: blink(t, 8), face: -1 }} at={[-1.4, -0.35, -15]} />
      <Person look={W1} pose={{ expr: 'happy', walk: (t - s) * 2.2, step: 1, blink: blink(t, 6) }} at={[-0.9, -0.45, -9 + (t - s) * 0.9]} />
      <Person look={W2} pose={{ expr: 'calm', hold: 'cane', walk: (t - s) * 2.2 + 1, step: 1, blink: blink(t, 7) }} at={[0.9, -0.45, -10.5 + (t - s) * 0.9]} />
      <Person look={BAZ} pose={{ expr: 'smug', blink: blink(t, 1), hold: 'paper', armF: [70, 40] }} at={[0, -0.6, 0.2]} />
    </> : <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={new THREE.PlaneGeometry(200, 200)} material={toon('#7a5a3a', paint('gravel', { base: '#7a5a3a', rep: [40, 40] }), { transparent: true, opacity: 0.55 })} />
      {Array.from({ length: 22 }, (_, i) => { const a = i * 2.399, rr = 3 + (i % 8) * 1.6;
        return <House key={i} at={[Math.cos(a) * rr, 0, Math.sin(a) * rr - 2]} w={1.6} h={1.4 + (i % 3) * 0.5} d={1.6} seed={i} wall={['#d9c19a', '#c98f6a', '#e3d6b8'][i % 3]} roof="#5a4a4a" />; })}
      {[0, 1, 2].map((i) => <Pipe key={i} at={[-16, -2.5, 6 - i * 7]} r={0.8} len={32} rot={Math.PI / 2} inside />)}
    </>}
  </W>;
};

// 09 "Then London exploded. Millions more people. Giant tower blocks."
export const Boom: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(9), ex = cue(9, 'exploded'), mi = cue(9, 'millions'), gi = cue(9, 'giant');
  return <W t={t} mood={MOODS.night} keys={[key(s, shot([0, 2, 0], 8, 0, 10)), key(mi - 0.1, shot([0, 1.5, 0], 5, 10, 6)), key(gi - 0.1, shot([0, 8, -6], 30, -10, 4, 42))]} glide={0.6}>
    <Street t={t} seed={1} />
    {[[-7, -10, 22], [7, -14, 28], [0, -24, 34], [-12, -24, 26], [12, -26, 30], [-4, -36, 38]].map(([x, z, h], i) =>
      <Tower key={i} at={[x, 0, z]} h={h} w={5 + (i % 2)} c={['#c9c2b4', '#a8a8b8', '#b8a898'][i % 3]} grow={Math.min(1, pop(t, gi - 0.2 + i * 0.08))} />)}
    {t > mi - 0.2 && CROWD.concat(CROWD).map((l, i) => { const at = mi - 0.2 + i * 0.04; return t > at ? <Person key={i} look={l} pose={{ expr: i % 3 ? 'happy' : 'shock', blink: blink(t, i), walk: t * 2 + i, step: 0.6, face: i % 2 ? 1 : -1, squash: Math.max(0, 0.3 - (t - at) * 1.5) }}
      at={[((i * 37) % 9) * 0.5 - 2.0, 0, 1.2 - ((i * 13) % 8) * 0.5]} h={2.0} /> : null; })}
    {t > ex && t < mi && <Sign text="POP. x2" at={[0, 4.2, 0]} w={1.6} h={0.6} s={pop(t, ex)} bg="#ff6b4a" />}
  </W>;
};

// 10 "With the normal pipes, the sewers would have overflowed in the nineteen sixties."
export const Flood: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(10), ov = cue(10, 'overflowed'), ni = cue(10, 'nineteen');
  const lvl = kf(t, [[s, 0.02], [s + 0.6, 0.35], [ov - 0.1, 1.0]], 0.8);
  const water = paint('water', { base: '#6b5a2e', rep: [20, 20] }); water.offset.set(t * 0.03, t * 0.02);
  return <W t={t} mood={mixMood(MOODS.storm, MOODS.night, 0.4)} keys={[key(s, shot([0.6, 1.2, 0.6], 5, 0, 18)), key(ov - 0.1, shot([0, 1.7, 1.2], 3.6, 6, 14))]} glide={0.5}>
    <Street t={t} seed={2} />
    <Pipe at={[2.2, 0, -1]} r={0.5} len={6} rot={-0.6} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, lvl, 0]} geometry={new THREE.PlaneGeometry(60, 60)} material={toon('#7a5a26', water)} />
    {[P2, P1].map((l, i) => <Person key={i} look={l} pose={{ expr: t > ov ? 'scared' : 'shock', sweat: 1, armF: [150, 20], armB: [150, 20], blink: blink(t, i), jump: t > ov ? Math.abs(Math.sin(t * 6 + i)) * 0.3 : 0 }} at={[-0.7 + i * 1.3, 0, 1.4 - i * 0.6]} />)}
    {[[-2, -3], [2.5, -6], [-1, -9]].map(([x, z], i) => <Barrel key={i} at={[x + Math.sin(t + i) * 0.2, lvl - 0.6 + Math.sin(t * 2 + i) * 0.05, z]} s={0.8} />)}
    {t > ni && <Sign text="1960s" at={[0, 3.3, 1]} w={1.2} h={0.5} s={pop(t, ni)} bg="#ff6b4a" />}
  </W>;
};

// 11 "Instead, London still flushes into his tunnels today."
export const Today: React.FC<{ t: number }> = ({ t }) => {
  const s = ps(11), lo = cue(11, 'london'), fl = cue(11, 'flushes'), tu = cue(11, 'tunnels');
  return <W t={t} mood={MOODS.golden} keys={[key(s, shot([0, 1.4, 0.6], 3.2, 0, 8)), key(fl - 0.1, shot([0, 1.1, 0.8], 2.6, 15, 10)), key(tu - 0.1, shot([2.2, 1.75, -0.4], 2.6, -10, 4))]} glide={0.6}>
    <Ground kind="grass" color="#6fae3f" />{sky()}
    <Tree at={[-4, 0, -3]} seed={2} /><Tree at={[4.5, 0, -4]} seed={3} />
    <Tower at={[-9, 0, -16]} h={20} /><Tower at={[8, 0, -18]} h={26} c="#a8a8b8" /><Tower at={[-16, 0, -26]} h={30} c="#b8a898" /><Tower at={[18, 0, -28]} h={24} />
    <Skyline z={-40} dome={false} /><Bench at={[-2.6, 0, -1.5]} /><Bench at={[3.4, 0, -2.5]} rot={-0.4} />
    <Tree at={[-6, 0, -6]} seed={7} /><Tree at={[6.5, 0, -7]} seed={8} /><Tree at={[-1.5, 0, -10]} seed={9} />
    <Walkers t={t} n={4} x={[-4, 4]} z={[-4, -9]} />
    <Toilet at={[0.6, 0, 0.8]} s={1} lid={fl < t ? 1.4 : 0} />
    <Person look={P4} pose={{ expr: t > fl ? 'happy' : 'calm', armF: kfArm(t, [[s, [10, 10]], [fl - 0.1, [60, 0]]]), blink: blink(t, 3), face: 1 }} at={[-0.4, 0, 0.9]} />
    {t > lo && <Person look={BAZ} pose={{ expr: 'wink', blink: 0, hold: 'cane', armF: [110, -10] }} at={[2.2, 0, -0.4]} />}
  </W>;
};

/** the shot list: [shot, start second]. A shot runs until the next one starts. */
export const SHOTS: [React.FC<{ t: number }>, number][] = [
  [Hook, 0], [Stink, ps(2) - 0.05], [River, ps(3) - 0.05], [Office, ps(4) - 0.05], [Crowd, ps(5) - 0.05], [Double, ps(6) - 0.05],
  [Critic, ps(7) - 0.05], [Tunnels, ps(8) - 0.05], [Boom, ps(9) - 0.05], [Flood, ps(10) - 0.05], [Today, ps(11) - 0.05],
];
export const LAST = pe(11);
