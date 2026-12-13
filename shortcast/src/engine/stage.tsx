// The stage: the 3D canvas, light and colour mood, the gliding camera, 2D characters standing in the world,
// and the one-word captions on top.
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import React, { useLayoutEffect, useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { cloudTexture, skyTexture } from './paint';
import { CHAR_LAYER, Post, PostOpts } from './post';
import { CANVAS, drawToon, Look, Pose } from './toon';

export const FPS = 30;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);           // in-out cubic
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export type V3 = [number, number, number];
const lv = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---- moods: the colour of light follows the story (warm while it sets up, deep blue when it turns) ----------
export type Mood = { sky: [string, string, string]; sun: string; sunI: number; hemiSky: string; hemiGround: string; hemiI: number; fog: string; fogNear: number; fogFar: number; sunPos: V3; amb?: number };
export const MOODS: Record<string, Mood> = {
  day:    { sky: ['#3f8ee8', '#8cc4ff', '#ffe2b8'], sun: '#fff0d2', sunI: 3.1, hemiSky: '#8fb8ff', hemiGround: '#d9905a', hemiI: 1.35, fog: '#cfe2ff', fogNear: 40, fogFar: 160, sunPos: [18, 30, 14] },
  golden: { sky: ['#4a6fd6', '#f7a96b', '#ffd59a'], sun: '#ffc27a', sunI: 3.3, hemiSky: '#7f8fe0', hemiGround: '#e0844a', hemiI: 1.25, fog: '#f4c59a', fogNear: 35, fogFar: 150, sunPos: [26, 14, 10] },
  storm:  { sky: ['#2c3a5e', '#5b6b8c', '#9aa6bf'], sun: '#c9d6ff', sunI: 1.8, hemiSky: '#6c7fb5', hemiGround: '#4d4a5a', hemiI: 1.5, fog: '#8090b0', fogNear: 20, fogFar: 110, sunPos: [10, 30, 20] },
  night:  { sky: ['#0b1640', '#1d3a8a', '#3b5fb8'], sun: '#9ab8ff', sunI: 1.6, hemiSky: '#3b5bd6', hemiGround: '#2a2350', hemiI: 1.25, fog: '#1f3170', fogNear: 25, fogFar: 120, sunPos: [-14, 26, 8], amb: 0.25 },
  inside: { sky: ['#3a2418', '#5a3a26', '#7a5236'], sun: '#ffc98a', sunI: 2.6, hemiSky: '#a7b4ff', hemiGround: '#b0703a', hemiI: 1.2, fog: '#4a2f20', fogNear: 18, fogFar: 60, sunPos: [6, 12, 10] },
};
export const mixMood = (a: Mood, b: Mood, t: number): Mood => {
  const c = (x: string, y: string) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString();
  return { sky: [c(a.sky[0], b.sky[0]), c(a.sky[1], b.sky[1]), c(a.sky[2], b.sky[2])], sun: c(a.sun, b.sun), sunI: lerp(a.sunI, b.sunI, t),
    hemiSky: c(a.hemiSky, b.hemiSky), hemiGround: c(a.hemiGround, b.hemiGround), hemiI: lerp(a.hemiI, b.hemiI, t), fog: c(a.fog, b.fog),
    fogNear: lerp(a.fogNear, b.fogNear, t), fogFar: lerp(a.fogFar, b.fogFar, t), sunPos: lv(a.sunPos, b.sunPos, t), amb: lerp(a.amb || 0, b.amb || 0, t) };
};

const Light: React.FC<{ m: Mood; focus: V3 }> = ({ m, focus }) => {
  const { scene } = useThree();
  const sky = skyTexture(m.sky[0], m.sky[1], m.sky[2]);
  useLayoutEffect(() => { scene.background = sky; scene.fog = new THREE.Fog(m.fog, m.fogNear, m.fogFar); }, [scene, sky, m.fog, m.fogNear, m.fogFar]);
  const sun = useMemo(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; const c = l.shadow.camera as THREE.OrthographicCamera; c.layers.enableAll(); c.left = c.bottom = -22; c.right = c.top = 22; c.near = 1; c.far = 120; return l; }, []);
  sun.color.set(m.sun); sun.intensity = m.sunI;
  sun.position.set(focus[0] + m.sunPos[0], focus[1] + m.sunPos[1], focus[2] + m.sunPos[2]); sun.target.position.set(...focus); sun.target.updateMatrixWorld();
  return <>
    <primitive object={sun} /><primitive object={sun.target} />
    <hemisphereLight args={[m.hemiSky, m.hemiGround, m.hemiI]} />
    {m.amb ? <ambientLight intensity={m.amb} color="#8aa0ff" /> : null}
  </>;
};

// ---- camera: keyframes [time s, position, target, fov]; glides ease in and out, and it always drifts a little --
export type CamKey = [number, V3, V3, number?];
/** Frame a shot like a camera operator: look at `at` (a point on the subject, e.g. a head at y 1.7), show `h` metres
 *  of height (2.4 = one person waist up, 3.5 = full body, 6 = a group, 12+ = wide), from `yaw` degrees around (0 = from
 *  +z, 90 = from +x), `pitch` degrees above. The subject sits a little above the centre so captions fit underneath. */
export const shot = (at: V3, h: number, yaw = 0, pitch = 8, fov = 36): { p: V3; tg: V3; fov: number } => {
  const d = h / 2 / Math.tan((fov * Math.PI) / 360), y = (yaw * Math.PI) / 180, pi = (pitch * Math.PI) / 180;
  const tg: V3 = [at[0], at[1] - h * 0.12, at[2]];
  return { p: [tg[0] + d * Math.sin(y) * Math.cos(pi), tg[1] + d * Math.sin(pi), tg[2] + d * Math.cos(y) * Math.cos(pi)], tg, fov };
};
/** a camera key from a framing: key(t, shot(...)) */
export const key = (t: number, s: { p: V3; tg: V3; fov: number }): CamKey => [t, s.p, s.tg, s.fov];
export const camAt = (keys: CamKey[], t: number, glide = 0.8) => {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const k = keys[i], n = keys[i + 1];
  let p = k[1], tg = k[2], fov = k[3] ?? 40;
  if (n) {  // the move to the next key starts `glide` seconds before it is due
    const s = n[0] - glide, u = ease(clamp((t - s) / glide));
    p = lv(k[1], n[1], u); tg = lv(k[2], n[2], u); fov = lerp(k[3] ?? 40, n[3] ?? 40, u);
  }
  return { p, tg, fov };
};
const Cam: React.FC<{ p: V3; tg: V3; fov: number; drift: number }> = ({ p, tg, fov, drift }) => {
  const { camera, size } = useThree();
  const c = camera as THREE.PerspectiveCamera;
  const d: V3 = [Math.sin(drift * 0.31) * 0.06, Math.sin(drift * 0.23) * 0.03, -Math.min(drift, 6) * 0.04];  // slow push-in drift over the shot
  c.position.set(p[0] + d[0], p[1] + d[1], p[2] + d[2]); c.fov = fov; c.aspect = size.width / size.height; c.near = 0.1; c.far = 400;
  c.lookAt(tg[0], tg[1], tg[2]); c.updateProjectionMatrix();
  return null;
};

/** One shot's world: wraps the 3D content with the mood, light and camera. */
export const World: React.FC<{ mood: Mood; cam: { p: V3; tg: V3; fov: number }; t: number; post?: Partial<PostOpts>; t0?: number; children: React.ReactNode }> = ({ mood, cam, t, post, t0, children }) => {
  const focus = Math.hypot(cam.p[0] - cam.tg[0], cam.p[1] - cam.tg[1], cam.p[2] - cam.tg[2]);
  const { width, height } = useVideoConfig();
  return <ThreeCanvas width={width} height={height} shadows={{ type: THREE.PCFSoftShadowMap }} gl={{ antialias: true, preserveDrawingBuffer: true }}
    camera={{ fov: cam.fov, position: cam.p }} style={{ position: 'absolute', inset: 0 }}
    onCreated={({ gl }) => { gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace; }}>
    <Cam p={cam.p} tg={cam.tg} fov={cam.fov} drift={t - (t0 ?? t)} />
    <Light m={mood} focus={cam.tg} />
    {children}
    <Post focus={focus} {...post} />
  </ThreeCanvas>;
};

// ---- a 2D character standing in the 3D world ----------------------------------------------------------------
const depthMats = new WeakMap<THREE.Texture, THREE.MeshDepthMaterial>();
export const Person: React.FC<{ look: Look; pose: Pose; at: V3; h?: number; turn?: number }> = ({ look, pose, at, h = 2.1, turn }) => {
  const { camera } = useThree();
  const { cnv, tex } = useMemo(() => { const c = document.createElement('canvas'); c.width = CANVAS.w; c.height = CANVAS.h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { cnv: c, tex: t }; }, []);
  drawToon(cnv.getContext('2d')!, look, pose); tex.needsUpdate = true;
  let dm = depthMats.get(tex); if (!dm) { dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 }); depthMats.set(tex, dm); }
  const w = h * (CANVAS.w / CANVAS.h);
  const yaw = turn ?? Math.atan2(camera.position.x - at[0], camera.position.z - at[2]);   // always faces the camera, like a cut-out
  return <group position={at} rotation={[0, yaw, 0]}>
    <mesh position={[0, h / 2, 0]} castShadow customDepthMaterial={dm} ref={(m: THREE.Mesh | null) => m?.layers.set(CHAR_LAYER)}>
      <planeGeometry args={[w, h]} />
      <meshToonMaterial map={tex} alphaTest={0.5} side={THREE.DoubleSide} />
    </mesh>
  </group>;
};

// ---- flat cartoon clouds, always facing the camera -----------------------------------------------------------
export const Cloud: React.FC<{ at: V3; s?: number; seed?: number }> = ({ at, s = 8, seed = 1 }) => (
  <sprite position={at} scale={[s, s, 1]} ref={(m: THREE.Sprite | null) => m?.layers.set(CHAR_LAYER)}><spriteMaterial map={cloudTexture(seed)} fog={false} /></sprite>
);

// ---- the caption: one spoken word at a time, big, white, thick ink stroke ------------------------------------
export type Word = { w: string; s: number; e: number; t?: string };
export const Caption: React.FC<{ words: Word[]; y?: number; size?: number }> = ({ words, y = 0.71, size = 100 }) => {
  const f = useCurrentFrame(), t = f / FPS;
  let cur: Word | null = null;
  for (const w of words) { if (t >= w.s - 0.02 && t < w.e + 0.12) cur = w; if (w.s > t) break; }
  if (!cur) return null;
  const k = clamp((t - cur.s) / 0.09);
  const sc = interpolate(k, [0, 1], [0.82, 1]);
  return <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', top: `${y * 100}%`, transform: `translateY(-50%) scale(${sc})`, fontFamily: 'Lilita One, Arial Black, sans-serif',
      fontSize: size, color: '#fff', letterSpacing: 1, WebkitTextStroke: `${size * 0.16}px #16100d`, paintOrder: 'stroke fill',
      textShadow: '0 8px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap' }}>{cur.t || cur.w}</div>
  </AbsoluteFill>;
};

/** soft vignette and a light warm/cool grade over the 3D, like a finished film */
export const Grade: React.FC<{ warm?: number }> = ({ warm = 0 }) => <AbsoluteFill style={{ pointerEvents: 'none',
  background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,10,40,.38) 100%)${warm ? `, linear-gradient(rgba(255,170,90,${0.08 * warm}), rgba(255,140,80,${0.05 * warm}))` : ''}` }} />;
