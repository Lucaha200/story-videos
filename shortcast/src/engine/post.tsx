// The finishing pass that makes it look premium, run on every frame on the GPU:
//  1. ink: black lines wherever depth or surface direction jumps (comic-book outlines on the whole 3D world)
//  2. lens blur: things far from the focus distance go soft, so the eye goes to the character
//  3. grade: saturation, contrast, warm highlights and cool shadows, no pure black, a soft vignette
// Characters live on layer 1: they write depth (so the world behind them blurs) but get no extra ink (they have their own).
import { useFrame, useThree } from '@react-three/fiber';
import React, { useMemo } from 'react';
import * as THREE from 'three';

export const CHAR_LAYER = 1;
export type PostOpts = { focus: number; aperture?: number; ink?: number; inkPx?: number; sat?: number; contrast?: number; warm?: number; vignette?: number; lift?: string; blurMax?: number };
export const POST: Required<Omit<PostOpts, 'focus'>> = { aperture: 0.05, ink: 1, inkPx: 2.4, sat: 1.12, contrast: 1.08, warm: 0.3, vignette: 0.35, lift: '#1a1040', blurMax: 9 };

const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const common = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tNormal; uniform sampler2D tWDepth;
uniform vec2 res; uniform float near; uniform float far; uniform float focus; uniform float aperture; uniform float blurMax;
uniform float ink; uniform float inkPx; uniform float sat; uniform float contrast; uniform float warm; uniform float vignette; uniform vec3 lift;
float lin(float d){ float z = d * 2. - 1.; return (2. * near * far) / (far + near - z * (far - near)); }
float D(vec2 uv){ return lin(texture2D(tDepth, uv).x); }
float WD(vec2 uv){ return lin(texture2D(tWDepth, uv).x); }
vec3 N(vec2 uv){ return texture2D(tNormal, uv).xyz * 2. - 1.; }
float coc(float z){ float c = abs(z - focus) / max(z, .001) * aperture * res.y * .09; return clamp(c, 0., blurMax); }
`;
// pass A: ink on every depth or surface-direction edge, tone curve, grade
const fragInk = common + `
void main(){
  vec2 px = 1. / res; vec3 col = texture2D(tColor, vUv).rgb;
  float z = WD(vUv), zm = D(vUv);
  float w = inkPx * mix(1., .55, smoothstep(6., 40., z));          // thinner lines far away
  vec2 o = px * w;
  float dl = WD(vUv - vec2(o.x, 0.)), dr = WD(vUv + vec2(o.x, 0.)), du = WD(vUv + vec2(0., o.y)), dd = WD(vUv - vec2(0., o.y));
  float dEdge = max(abs(dl + dr - 2. * z), abs(du + dd - 2. * z)) / max(z, .001);
  float nEdge = max(length(N(vUv - vec2(o.x, 0.)) - N(vUv + vec2(o.x, 0.))), length(N(vUv + vec2(0., o.y)) - N(vUv - vec2(0., o.y))));
  float hasN = step(.01, length(texture2D(tNormal, vUv).xyz)) * step(.01, length(texture2D(tNormal, vUv + vec2(o.x,0.)).xyz)) * step(.01, length(texture2D(tNormal, vUv - vec2(o.x,0.)).xyz));
  float e = max(smoothstep(.02, .06, dEdge), smoothstep(.35, .7, nEdge) * hasN);
  e *= ink * (1. - smoothstep(far * .3, far * .6, z)) * step(z * .985, zm);   // no world lines over a character in front
  col *= 1.05; col = clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14), 0., 1.); col = pow(col, vec3(1./2.2));
  float l = dot(col, vec3(.299, .587, .114));
  col = mix(vec3(l), col, sat);
  col = (col - .5) * contrast + .5;
  col += warm * vec3(.05, .02, -.03) * smoothstep(.35, 1., l) + warm * vec3(-.02, .0, .05) * (1. - smoothstep(.0, .45, l));
  col = max(col, lift * .5 + col * .92);
  col = mix(col, vec3(.09,.06,.08) + col * .12, clamp(e, 0., 1.) * .92);
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;
// pass B: lens blur on the inked image (24-tap disc; sharp nearer samples do not bleed onto what is behind them), vignette
const fragBlur = common + `
void main(){
  vec2 px = 1. / res; float z = D(vUv); float c = coc(z);
  vec3 col = texture2D(tColor, vUv).rgb; float wsum = 1.;
  if (c > .5) {
    for (int i = 0; i < 32; i++) {
      float a = float(i) * 2.39996; float r = sqrt(float(i) + .5) / sqrt(32.);
      vec2 o = vec2(cos(a), sin(a)) * r * c * px;
      float zs = D(vUv + o); float cs = coc(zs);
      float w = (zs < z - .3 && cs < c * .5) ? 0. : 1.;
      col += texture2D(tColor, vUv + o).rgb * w; wsum += w;
    }
    col /= wsum;
  }
  vec2 v = vUv - .5; v.x *= res.x / res.y;
  col *= 1. - vignette * smoothstep(.35, .95, length(v) * 1.15);
  gl_FragColor = vec4(col, 1.);
}`;

export const Post: React.FC<PostOpts> = (p) => {
  const { gl, scene, camera, size } = useThree();
  const pr = gl.getPixelRatio(), W = Math.round(size.width * pr), H = Math.round(size.height * pr);
  const R = useMemo(() => {
    const dt = new THREE.DepthTexture(W, H); dt.type = THREE.UnsignedIntType;
    const main = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthTexture: dt, type: THREE.HalfFloatType });
    main.texture.colorSpace = THREE.LinearSRGBColorSpace;
    const wdt = new THREE.DepthTexture(W, H); wdt.type = THREE.UnsignedIntType;
    const nrm = new THREE.WebGLRenderTarget(W, H, { samples: 0, depthTexture: wdt });
    const nMat = new THREE.MeshNormalMaterial();
    const inked = new THREE.WebGLRenderTarget(W, H, { samples: 0, type: THREE.HalfFloatType });
    const uniforms = { tColor: { value: main.texture }, tDepth: { value: dt }, tNormal: { value: nrm.texture }, tWDepth: { value: wdt }, res: { value: new THREE.Vector2(W, H) },
        near: { value: .1 }, far: { value: 400 }, focus: { value: 8 }, aperture: { value: .1 }, blurMax: { value: 9 }, ink: { value: 1 }, inkPx: { value: 2 },
        sat: { value: 1.2 }, contrast: { value: 1.1 }, warm: { value: .5 }, vignette: { value: .35 }, lift: { value: new THREE.Color('#1a1040') } };
    const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragInk, depthTest: false, depthWrite: false, uniforms });
    const blur = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragBlur, depthTest: false, depthWrite: false, uniforms: { ...uniforms, tColor: { value: inked.texture } } });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); const qs = new THREE.Scene(); qs.add(quad);
    const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { main, nrm, inked, nMat, mat, blur, quad, qs, qc };
  }, [W, H]);
  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera, k = W / 1080, o = { ...POST, ...p };
    const u = R.mat.uniforms;
    u.near.value = cam.near; u.far.value = cam.far; u.focus.value = p.focus; u.aperture.value = o.aperture; u.blurMax.value = o.blurMax * k;
    u.ink.value = o.ink; u.inkPx.value = o.inkPx * k; u.sat.value = o.sat; u.contrast.value = o.contrast; u.warm.value = o.warm; u.vignette.value = o.vignette; u.lift.value.set(o.lift);
    // pass 1: the full scene with depth
    cam.layers.enableAll();
    gl.setRenderTarget(R.main); gl.clear(); gl.render(scene, cam);
    // pass 2: surface directions of the world only (characters off), no background
    const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null; scene.overrideMaterial = R.nMat;
    cam.layers.disable(CHAR_LAYER);
    gl.setRenderTarget(R.nrm); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(scene, cam);
    cam.layers.enableAll(); scene.overrideMaterial = null; scene.background = bg; scene.fog = fog;
    // pass 3: ink and grade; pass 4: lens blur to the screen
    R.quad.material = R.mat; gl.setRenderTarget(R.inked); gl.render(R.qs, R.qc);
    R.quad.material = R.blur; gl.setRenderTarget(null); gl.render(R.qs, R.qc);
  }, 1);
  return null;
};
