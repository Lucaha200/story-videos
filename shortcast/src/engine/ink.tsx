// Toon materials and comic-book ink: every solid in the world gets a black outline (an inverted hull that keeps
// the same width in pixels at any distance) and its hard edges drawn as ink lines.
import { useThree } from '@react-three/fiber';
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = '#1d1512';
export const LOOK = { ink: 3.2, edge: 2.2 };   // outline and edge widths in px at 1080 wide (scaled with the render)

// 4-step ramp: deep shadow, shadow, light, highlight. Shadows take their colour from the sky light (cool).
let ramp: THREE.DataTexture | null = null;
const toonRamp = () => {
  if (ramp) return ramp;
  const d = new Uint8Array([70, 70, 70, 255, 140, 140, 140, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  return ramp;
};

const mats = new Map<string, THREE.Material>();
export const toon = (color: string, map?: THREE.Texture | null, opts: { emissive?: string; ei?: number; side?: THREE.Side; transparent?: boolean; opacity?: number } = {}) => {
  const key = `${color}|${map?.uuid}|${JSON.stringify(opts)}`; const hit = mats.get(key); if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ color, map: map || null, roughness: 0.82, metalness: 0, side: opts.side ?? THREE.FrontSide,
    emissive: opts.emissive || '#000000', emissiveIntensity: opts.ei ?? 0, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 });
  mats.set(key, m); return m;
};

// ---- outline hull ----------------------------------------------------------------------------------------------
const hullMat = new Map<string, THREE.ShaderMaterial>();
export const useRes = () => {
  const { size, gl } = useThree(); const pr = gl.getPixelRatio();
  return { w: size.width * pr, h: size.height * pr, k: (size.width * pr) / 1080 };
};
const getHullMat = (px: number, w: number, h: number, color = INK) => {
  const key = `${px}|${w}|${h}|${color}`; const hit = hullMat.get(key); if (hit) return hit;
  const m = new THREE.ShaderMaterial({
    uniforms: { px: { value: px }, res: { value: new THREE.Vector2(w, h) }, col: { value: new THREE.Color(color) } },
    vertexShader: `attribute vec3 sn; uniform float px; uniform vec2 res;
      void main(){ vec4 c = projectionMatrix * modelViewMatrix * vec4(position,1.);
        vec3 n = normalize(normalMatrix * sn); vec4 cn = projectionMatrix * vec4(n,0.);
        vec2 d = cn.xy; float l = length(d); if (l > 1e-5) d /= l;
        c.xy += d * px * 2. / res * c.w; c.z += 0.0004 * c.w; gl_Position = c; }`,
    fragmentShader: `uniform vec3 col; void main(){ gl_FragColor = vec4(col,1.); }`,
    side: THREE.BackSide,
  });
  hullMat.set(key, m); return m;
};
const hullGeo = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const toHull = (g: THREE.BufferGeometry) => {
  const hit = hullGeo.get(g); if (hit) return hit;
  // smooth normals over welded corners so the hull never splits open at a box corner
  const pos = new THREE.BufferGeometry(); pos.setAttribute('position', g.getAttribute('position').clone()); if (g.index) pos.setIndex(g.index.clone());
  const w = mergeVertices(pos, 1e-4); w.computeVertexNormals();
  const out = g.clone(); // keep the original vertex order: rebuild sn per original vertex from welded normals
  const P = g.getAttribute('position'), WP = w.getAttribute('position'), WN = w.getAttribute('normal');
  const map = new Map<string, number>(); for (let i = 0; i < WP.count; i++) map.set(`${WP.getX(i).toFixed(4)},${WP.getY(i).toFixed(4)},${WP.getZ(i).toFixed(4)}`, i);
  const sn = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const j = map.get(`${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`) ?? 0; sn[i * 3] = WN.getX(j); sn[i * 3 + 1] = WN.getY(j); sn[i * 3 + 2] = WN.getZ(j); }
  out.setAttribute('sn', new THREE.BufferAttribute(sn, 3)); hullGeo.set(g, out); return out;
};

// ---- edges ----------------------------------------------------------------------------------------------------
const edgeGeo = new WeakMap<THREE.BufferGeometry, LineSegmentsGeometry>();
const lineMats = new Map<string, LineMaterial>();
const getLineMat = (px: number, w: number, h: number) => {
  const key = `${px}|${w}|${h}`; const hit = lineMats.get(key); if (hit) return hit;
  const m = new LineMaterial({ color: INK, linewidth: px, worldUnits: false }); m.resolution.set(w, h); lineMats.set(key, m); return m;
};

type MeshP = { geo: THREE.BufferGeometry; mat: THREE.Material; position?: [number, number, number]; rotation?: [number, number, number];
  scale?: number | [number, number, number]; hull?: number | false; edges?: number | false; cast?: boolean; receive?: boolean; angle?: number };
/** One solid: toon material, outline and ink edges. hull/edges = width multiplier (false = none). */
export const Ink: React.FC<MeshP> = ({ geo, mat, position, rotation, scale, hull = false, edges = false, cast = true, receive = true, angle = 35 }) => {
  const r = useRes();
  const hg = useMemo(() => (hull ? toHull(geo) : null), [geo, hull]);
  const eg = useMemo(() => {
    if (!edges) return null; let e = edgeGeo.get(geo);
    if (!e) { e = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, angle)); edgeGeo.set(geo, e); }
    return e;
  }, [geo, edges, angle]);
  const line = useMemo(() => (eg ? new LineSegments2(eg, getLineMat(LOOK.edge * (edges || 1) * r.k, r.w, r.h)) : null), [eg, r.w, r.h, edges]);
  const sc = typeof scale === 'number' ? [scale, scale, scale] as [number, number, number] : scale;
  return <group position={position} rotation={rotation} scale={sc}>
    <mesh geometry={geo} material={mat} castShadow={cast} receiveShadow={receive} />
    {hg && <mesh geometry={hg} material={getHullMat(LOOK.ink * (hull || 1) * r.k, r.w, r.h)} />}
    {line && <primitive object={line} />}
  </group>;
};

// ---- shared geometries ---------------------------------------------------------------------------------------
const G = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, f: () => THREE.BufferGeometry) => { let g = G.get(key); if (!g) { g = f(); G.set(key, g); } return g; };
export const box = (w: number, h: number, d: number, uv = 1) => geo(`box${w},${h},${d},${uv}`, () => {
  const g = new THREE.BoxGeometry(w, h, d); // world-scaled UVs so textures keep their size on any box
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ax > 0.5 ? [p.getZ(i), p.getY(i)] : ay > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    t.setXY(i, u / uv, v / uv);
  }
  return g;
});
export const cyl = (rt: number, rb: number, h: number, seg = 14) => geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const sph = (r: number, seg = 14) => geo(`sph${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)));
export const cone = (r: number, h: number, seg = 10) => geo(`cone${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
export const ico = (r: number, d = 0) => geo(`ico${r},${d}`, () => new THREE.IcosahedronGeometry(r, d));
/** a gable roof: triangle prism, w wide (x), h high, d deep (z) */
export const prism = (w: number, h: number, d: number, uv = 1) => geo(`prism${w},${h},${d}`, () => {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  const p = g.getAttribute('position'), t = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) t.setXY(i, (p.getX(i) + p.getZ(i)) / uv, p.getY(i) / uv);
  return g;
});
export const plane = (w: number, h: number) => geo(`plane${w},${h}`, () => new THREE.PlaneGeometry(w, h));
