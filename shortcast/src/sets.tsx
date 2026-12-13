// Set dressing for the London stories: landmarks, a skyline, street clutter, rooms and people in the background,
// so no shot looks empty. Built from the engine's Ink + toon + paint like every other prop.
import React from 'react';
import * as THREE from 'three';
import { box, cone, cyl, ico, Ink, prism, sph, toon } from './engine/ink';
import { paint } from './engine/paint';
import { Barrel, Crate, Fence, House, Lamp, Sign, Tree } from './engine/props';
import { Person, V3 } from './engine/stage';
import { Look } from './engine/toon';
import { blink } from './engine/time';

type P = { at?: V3; rot?: number; s?: number };
const G: React.FC<P & { children: React.ReactNode }> = ({ at = [0, 0, 0], rot = 0, s = 1, children }) => <group position={at} rotation={[0, rot, 0]} scale={s}>{children}</group>;
const stone = (c = '#d8c9a3', seed = 1) => toon(c, paint('bricks', { base: c, seed, rep: [2, 4] }));

/** the clock tower: 3 x 3 m base, ~24 m tall */
export const BigBen: React.FC<P> = (p) => {
  const st = stone('#d9c48f', 3), roof = toon('#3a4a5a', paint('roof', { base: '#3a4a5a' })), gold = toon('#e9c24a', null, { emissive: '#c99a2a', ei: 0.3 });
  return <G {...p}>
    <Ink geo={box(3, 16, 3, 2)} mat={st} position={[0, 8, 0]} hull={1} />
    <Ink geo={box(3.5, 4, 3.5, 2)} mat={st} position={[0, 18, 0]} hull={1} />
    {[0, 1, 2, 3].map((i) => <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
      <mesh position={[0, 18, 1.77]} material={toon('#fff6dc', null, { emissive: '#ffe9a8', ei: 0.4 })}><circleGeometry args={[1.25, 32]} /></mesh>
      <mesh position={[0, 18, 1.78]} material={gold}><torusGeometry args={[1.25, 0.12, 8, 32]} /></mesh>
      <mesh position={[0, 18.35, 1.8]} material={toon('#1d1512')}><boxGeometry args={[0.1, 0.8, 0.02]} /></mesh>
      <mesh position={[0.25, 18, 1.8]} rotation={[0, 0, -1.2]} material={toon('#1d1512')}><boxGeometry args={[0.08, 0.6, 0.02]} /></mesh>
    </group>)}
    <Ink geo={box(3.1, 2.4, 3.1)} mat={st} position={[0, 21.2, 0]} hull={1} />
    <Ink geo={cone(2.4, 6, 4)} mat={roof} position={[0, 25.4, 0]} rotation={[0, Math.PI / 4, 0]} hull={1} />
    <Ink geo={cyl(0.08, 0.08, 1.6, 6)} mat={gold} position={[0, 29.2, 0]} />
  </G>;
};
/** a big domed cathedral */
export const Dome: React.FC<P> = (p) => {
  const st = stone('#e3dccb', 5), roof = toon('#7f9a9a', paint('flat', { base: '#7f9a9a' }));
  return <G {...p}>
    <Ink geo={box(16, 8, 10, 3)} mat={st} position={[0, 4, 0]} hull={1} />
    <Ink geo={cyl(4.2, 4.2, 4, 20)} mat={st} position={[0, 10, 0]} hull={1} />
    {Array.from({ length: 12 }, (_, i) => <Ink key={i} geo={cyl(0.18, 0.18, 3.6, 6)} mat={toon('#f4efe2')} position={[Math.cos(i / 2) * 4.35, 10, Math.sin(i / 2) * 4.35]} />)}
    <mesh position={[0, 12, 0]} material={roof}><sphereGeometry args={[4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    <Ink geo={cyl(0.6, 0.8, 2.2, 10)} mat={st} position={[0, 17, 0]} />
    <Ink geo={sph(0.5, 10)} mat={toon('#e9c24a')} position={[0, 18.5, 0]} />
    {[-1, 1].map((k) => <group key={k}><Ink geo={box(2.4, 12, 2.4, 2)} mat={st} position={[k * 7, 6, 4.2]} hull={1} /><Ink geo={cone(1.4, 3, 8)} mat={roof} position={[k * 7, 13.5, 4.2]} /></group>)}
  </G>;
};
/** a far row of terraced houses with chimneys, smoke and two landmarks: drop it 25-60 m behind a scene */
export const Skyline: React.FC<{ z?: number; t?: number; night?: boolean; ben?: boolean; dome?: boolean; x0?: number }> = ({ z = -40, night, ben = true, dome = true, x0 = 0 }) => {
  const walls = ['#c9a27a', '#a8775a', '#d8c4a0', '#9a6a52', '#bfae95'], roofs = ['#4a3f45', '#5a4a3f', '#3f4555'];
  return <group position={[x0, 0, z]}>
    {Array.from({ length: 26 }, (_, i) => { const x = -65 + i * 5.2, h = 5 + ((i * 7) % 5) * 1.4, zz = ((i * 3) % 4) * 2.5;
      return <House key={i} at={[x, 0, zz]} w={5} h={h} d={4} wall={walls[i % 5]} roof={roofs[i % 3]} kind={i % 2 ? 'bricks' : 'plaster'} seed={i + 40} />; })}
    {Array.from({ length: 20 }, (_, i) => { const x = -60 + i * 6.5, h = 7 + ((i * 5) % 4) * 1.6;
      return <House key={`b${i}`} at={[x, 0, -9 - (i % 3) * 3]} w={6} h={h} d={4} wall={walls[(i + 2) % 5]} roof={roofs[(i + 1) % 3]} kind="bricks" seed={i + 80} />; })}
    {ben && <BigBen at={[16, 0, -14]} />}
    {dome && <Dome at={[-22, 0, -22]} />}
    {night && <pointLight position={[0, 12, 6]} intensity={30} distance={60} color="#ffc070" />}
  </group>;
};
/** chimney smoke puffs rising */
export const Smoke: React.FC<{ t: number; at: V3; n?: number; c?: string }> = ({ t, at, n = 5, c = '#cfc8c0' }) => {
  const m = toon(c, null, { transparent: true, opacity: 0.6 });
  return <group position={at}>{Array.from({ length: n }, (_, i) => { const ph = (t * 0.25 + i / n) % 1;
    return <mesh key={i} position={[ph * 2 + Math.sin(i) * 0.3, ph * 5, 0]} scale={0.4 + ph * 1.2} material={m}><icosahedronGeometry args={[0.6, 1]} /></mesh>; })}</group>;
};
/** a wooden hand cart with sacks */
export const Cart: React.FC<P> = (p) => {
  const w = toon('#9a6a3a', paint('planks', { base: '#9a6a3a', seed: 8 })), dk = toon('#4a3020');
  return <G {...p}>
    <Ink geo={box(1.6, 0.12, 1.0)} mat={w} position={[0, 0.7, 0]} hull={1} />
    {[-1, 1].map((k) => <Ink key={k} geo={box(1.6, 0.35, 0.08)} mat={w} position={[0, 0.9, k * 0.5]} />)}
    {[-1, 1].map((k) => <mesh key={k} position={[0.1, 0.45, k * 0.6]} material={dk}><torusGeometry args={[0.42, 0.06, 8, 18]} /></mesh>)}
    <Ink geo={cyl(0.04, 0.04, 1.6, 6)} mat={dk} position={[-1.3, 0.75, 0.3]} rotation={[0, 0, Math.PI / 2 - 0.2]} />
    <Ink geo={cyl(0.04, 0.04, 1.6, 6)} mat={dk} position={[-1.3, 0.75, -0.3]} rotation={[0, 0, Math.PI / 2 - 0.2]} />
    {[[-0.4, 0.2], [0.3, -0.15], [0.1, 0.25]].map(([x, z], i) => <Ink key={i} geo={ico(0.32, 1)} mat={toon('#d8c49a', paint('cloth', { base: '#d8c49a' }))} position={[x, 1.0, z]} scale={[1, 0.8, 0.8]} hull={1} />)}
  </G>;
};
/** a stack of bricks */
export const Bricks: React.FC<P> = (p) => {
  const m = toon('#b0583a', paint('flat', { base: '#b0583a' }));
  return <G {...p}>{Array.from({ length: 14 }, (_, i) => { const r = Math.floor(i / 5), k = i % 5;
    return k + r > 5 ? null : <Ink key={i} geo={box(0.4, 0.18, 0.2)} mat={m} position={[(k - 2) * 0.42 + r * 0.21, 0.09 + r * 0.19, 0]} hull={0.6} />; })}</G>;
};
/** a park bench */
export const Bench: React.FC<P> = (p) => {
  const w = toon('#8a5a32', paint('planks', { base: '#8a5a32', seed: 9 })), ir = toon('#2b2d36');
  return <G {...p}>
    {[0, 1, 2].map((i) => <Ink key={i} geo={box(1.8, 0.06, 0.14)} mat={w} position={[0, 0.48, -0.2 + i * 0.17]} />)}
    {[0, 1].map((i) => <Ink key={i} geo={box(1.8, 0.14, 0.05)} mat={w} position={[0, 0.7 + i * 0.2, -0.28]} />)}
    {[-1, 1].map((k) => <Ink key={k} geo={box(0.06, 0.5, 0.5)} mat={ir} position={[k * 0.8, 0.25, 0]} />)}
  </G>;
};
/** a little rowing boat / barge on the river */
export const Boat: React.FC<P & { t?: number }> = ({ t = 0, ...p }) => {
  const h = toon('#6b3f22', paint('planks', { base: '#6b3f22', seed: 12 }));
  return <G {...p}><group position={[0, Math.sin(t * 1.5) * 0.08, 0]} rotation={[0, 0, Math.sin(t * 1.2) * 0.04]}>
    <Ink geo={box(4, 0.7, 1.6, 1)} mat={h} position={[0, 0.35, 0]} hull={1} />
    <Ink geo={prism(1.6, 1.2, 0.7)} mat={h} position={[2.3, 0.35, 0]} rotation={[0, 0, -Math.PI / 2]} />
    <Ink geo={cyl(0.08, 0.1, 3.5, 6)} mat={toon('#9a6a3a')} position={[-0.3, 2.2, 0]} />
    <Ink geo={box(0.05, 2.2, 1.8)} mat={toon('#c94a3a', paint('cloth', { base: '#c94a3a' }), { side: THREE.DoubleSide })} position={[0.3, 2.4, 0]} rotation={[0, Math.PI / 2, 0]} />
  </group></G>;
};
/** street clutter along both pavements of a street running along z (x = +-side) */
export const StreetClutter: React.FC<{ side?: number; z0?: number; z1?: number; lit?: number }> = ({ side = 2.9, z0 = 4, z1 = -20, lit = 0.3 }) => {
  const items: React.ReactNode[] = [];
  for (let z = z0, i = 0; z > z1; z -= 3.1, i++) {
    const sd = i % 2 ? 1 : -1, x = sd * side, k = i % 6;
    if (k === 0) items.push(<Barrel key={i} at={[x, 0, z]} />);
    if (k === 1) items.push(<Crate key={i} at={[x, 0, z]} size={0.7} />);
    if (k === 2) items.push(<Lamp key={i} at={[x, 0, z]} lit={lit} />);
    if (k === 3) items.push(<Cart key={i} at={[x, 0, z]} rot={sd * 0.4} s={0.9} />);
    if (k === 4) items.push(<group key={i}><Barrel at={[x, 0, z]} /><Crate at={[x, 0, z - 0.8]} size={0.6} /></group>);
    if (k === 5) items.push(<Sign key={i} text={['PIES', 'TEA', 'COAL', 'INN'][i % 4]} at={[x * 1.1, 2.6, z]} w={0.9} h={0.4} bg="#e9dfc2" rot={-sd * Math.PI / 2} />);
  }
  return <>{items}</>;
};
/** people going about their day in the background */
const BG_LOOKS: Look[] = [
  { hat: 'bowler', hatColor: '#2b2420', coat: 'jacket', coatColor: '#4a3a5a', hair: 'side', pants: '#3a3030' },
  { hat: 'none', coat: 'apron', coatColor: '#d8cfb8', trim: '#5a3b6a', hair: 'bun', hairColor: '#3b2414', pants: '#5a3b6a' },
  { hat: 'cap', hatColor: '#5a4a3a', coat: 'vest', coatColor: '#6a5a3a', hair: 'tuft', pants: '#3b3b4a' },
  { hat: 'top', hatColor: '#26262f', coat: 'jacket', coatColor: '#2a3a5a', hair: 'side', beard: 'moustache', pants: '#26262f' },
  { hat: 'none', coat: 'plain', coatColor: '#8a3b3b', hair: 'long', hairColor: '#8a4a24', pants: '#4a2b2b' },
];
export const Walkers: React.FC<{ t: number; n?: number; x?: [number, number]; z?: [number, number]; speed?: number; h?: number }> = ({ t, n = 6, x = [-2.4, 2.4], z = [-6, -16], speed = 0.9, h = 2.0 }) =>
  <>{Array.from({ length: n }, (_, i) => {
    const dir = i % 2 ? 1 : -1, span = Math.abs(z[1] - z[0]);
    const zz = z[0] - (((i * 0.37 + t * speed * 0.08 * dir) % 1 + 1) % 1) * span;
    const xx = x[0] + ((i * 0.61) % 1) * (x[1] - x[0]);
    return <Person key={i} look={BG_LOOKS[i % BG_LOOKS.length]} pose={{ expr: i % 3 ? 'calm' : 'happy', walk: t * 2.2 + i, step: 1, blink: blink(t, i + 9), face: dir as 1 | -1 }} at={[xx, 0, zz]} h={h} />;
  })}</>;
/** a room's back wall with windows, pictures and shelves */
export const RoomWall: React.FC<{ z?: number; color?: string; night?: boolean }> = ({ z = -3, color = '#6a8a6a', night }) => {
  const frame = toon('#5a3a22', paint('planks', { base: '#5a3a22' })), glass = toon(night ? '#2a48a8' : '#bfe6ff', null, { emissive: night ? '#1a2a78' : '#9fd4ff', ei: 0.8 });
  return <group position={[0, 0, z]}>
    <mesh position={[0, 4, 0]} material={toon(color, paint('plaster', { base: color }))} receiveShadow><planeGeometry args={[40, 8]} /></mesh>
    <mesh position={[0, 0.5, 0.02]} material={toon('#5a3a22', paint('planks', { base: '#5a3a22' }))}><planeGeometry args={[40, 1]} /></mesh>
    {[-3.2, 3.2].map((x) => <group key={x}>
      <Ink geo={box(1.6, 2.2, 0.05)} mat={glass} position={[x, 2.4, 0.05]} />
      <Ink geo={box(1.8, 0.12, 0.2)} mat={frame} position={[x, 1.25, 0.1]} />
      <Ink geo={box(0.08, 2.2, 0.08)} mat={frame} position={[x, 2.4, 0.1]} />
      <Ink geo={box(1.6, 0.08, 0.08)} mat={frame} position={[x, 2.4, 0.1]} />
    </group>)}
    <Ink geo={box(1.1, 0.8, 0.06)} mat={frame} position={[-1.4, 2.7, 0.05]} />
    <mesh position={[-1.4, 2.7, 0.09]} material={toon('#c9a66a', paint('flat', { base: '#c9a66a' }))}><planeGeometry args={[0.9, 0.6]} /></mesh>
    <Ink geo={box(1.6, 0.08, 0.35)} mat={frame} position={[1.4, 2.4, 0.18]} />
    {[0, 1, 2, 3, 4].map((i) => <Ink key={i} geo={box(0.14, 0.4 + (i % 3) * 0.06, 0.28)} mat={toon(['#8a2f3a', '#2f4a8a', '#3a6a3a', '#a8762a', '#5a3a6a'][i])} position={[0.85 + i * 0.22, 2.64 + (i % 3) * 0.03, 0.18]} />)}
    <Ink geo={box(1.6, 0.08, 0.35)} mat={frame} position={[1.4, 1.8, 0.18]} />
    {[0, 1, 2].map((i) => <Ink key={i} geo={cyl(0.12, 0.12, 0.3, 10)} mat={toon('#e9dfc2')} position={[0.9 + i * 0.35, 1.99, 0.18]} rotation={[0, 0, Math.PI / 2]} />)}
  </group>;
};
export const Plant: React.FC<P> = (p) => <G {...p}>
  <Ink geo={cyl(0.25, 0.18, 0.45, 12)} mat={toon('#b8623a')} position={[0, 0.22, 0]} hull={1} />
  <Ink geo={ico(0.42, 1)} mat={toon('#4f9a3a', paint('grass', { base: '#4f9a3a' }))} position={[0, 0.75, 0]} hull={1} />
</G>;
/** a construction site: fence, bricks, barrels, a winch */
export const Works: React.FC<{ t: number }> = ({ t }) => <>
  <Fence at={[-6, 0, -4]} n={6} /><Fence at={[2, 0, -4.5]} n={5} />
  <Bricks at={[2.4, 0, -1.6]} /><Bricks at={[2.9, 0, -2.2]} rot={0.4} />
  <Barrel at={[-3.4, 0, 1]} /><Crate at={[-3.0, 0, 2.0]} size={0.7} /><Cart at={[3.6, 0, 0.4]} rot={-0.6} />
  <Ink geo={box(0.2, 4, 0.2)} mat={toon('#8a5a32')} position={[-4.5, 2, -2]} />
  <Ink geo={box(3, 0.2, 0.2)} mat={toon('#8a5a32')} position={[-3.3, 3.9, -2]} />
  <mesh position={[-2.0, 2.9 + Math.sin(t) * 0.1, -2]} material={toon('#3b2a1e')}><cylinderGeometry args={[0.02, 0.02, 2, 4]} /></mesh>
  <Ink geo={box(0.6, 0.4, 0.6)} mat={toon('#b0583a', paint('flat', { base: '#b0583a' }))} position={[-2.0, 1.8 + Math.sin(t) * 0.1, -2]} />
  <Tree at={[-8, 0, -8]} seed={4} /><Tree at={[7, 0, -9]} seed={5} /><Tree at={[10, 0, -6]} seed={6} />
</>;
