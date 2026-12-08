import * as THREE from "three";
import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/* ---------- texture helpers ---------- */
const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const rnd = (s: number) => {
  const x = Math.sin(s * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const denim = (dark: string, light: string, seed: number) =>
  canvasTex(128, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, dark);
    grd.addColorStop(0.55, light);
    grd.addColorStop(1, dark);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd(i + seed) > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.13)";
      g.fillRect(rnd(i * 3 + seed) * 128, rnd(i * 7 + seed) * 256, 2, 4);
    }
    g.strokeStyle = "rgba(230,180,90,0.7)";
    g.lineWidth = 2;
    g.strokeRect(8, 4, 112, 248);
    g.beginPath();
    g.moveTo(20, 10);
    g.quadraticCurveTo(30, 60, 70, 50);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.fillRect(20, 150, 88, 40);
  });

type ShirtStyle = "plain" | "stripe" | "plaid" | "star" | "hoodie";
const shirtTex = (color: string, style: ShirtStyle, accent: string) =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    const sh = g.createLinearGradient(0, 0, 0, 256);
    sh.addColorStop(0, "rgba(255,255,255,0.08)");
    sh.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = sh;
    g.fillRect(0, 0, 256, 256);
    if (style === "stripe") {
      g.fillStyle = accent;
      for (let y = 0; y < 256; y += 36) g.fillRect(0, y, 256, 16);
    }
    if (style === "plaid") {
      g.globalAlpha = 0.45;
      g.fillStyle = accent;
      for (let y = 0; y < 256; y += 48) g.fillRect(0, y, 256, 14);
      for (let x = 0; x < 256; x += 48) g.fillRect(x, 0, 14, 256);
      g.globalAlpha = 1;
    }
    if (style === "star") {
      g.fillStyle = accent;
      const star = (cx: number, cy: number, r: number) => {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rr = i % 2 ? r * 0.45 : r;
          g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.fill();
      };
      star(90, 150, 34);
      star(150, 120, 18);
      star(175, 175, 12);
    }
    if (style === "hoodie") {
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(60, 160, 136, 60);
      g.fillStyle = accent;
      g.fillRect(122, 0, 12, 256);
      g.fillStyle = "white";
      g.fillRect(98, 0, 6, 70);
      g.fillRect(152, 0, 6, 70);
    }
  });

type Mood = "happy" | "sad" | "neutral" | "shout" | "shock";
const faceCache = new Map<string, THREE.Texture>();
const faceTex = (mood: Mood, blink: boolean, open: boolean) => {
  const key = `${mood}-${blink}-${open}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const tex = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const ink = "#1a1a1a";
    g.fillStyle = ink;
    g.strokeStyle = ink;
    g.lineCap = "round";
    const big = mood === "shock" || mood === "shout";
    // eyebrows
    g.lineWidth = 7;
    g.beginPath();
    if (mood === "sad") {
      g.moveTo(72, 82); g.lineTo(106, 72); g.moveTo(184, 82); g.lineTo(150, 72);
    } else if (mood === "shout") {
      g.moveTo(72, 70); g.lineTo(106, 84); g.moveTo(184, 70); g.lineTo(150, 84);
    } else if (mood === "shock") {
      g.moveTo(74, 66); g.quadraticCurveTo(90, 56, 106, 64); g.moveTo(150, 64); g.quadraticCurveTo(166, 56, 182, 66);
    } else {
      g.moveTo(76, 80); g.quadraticCurveTo(90, 74, 104, 78); g.moveTo(152, 78); g.quadraticCurveTo(166, 74, 180, 80);
    }
    g.stroke();
    // eyes
    if (blink) {
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(80, 114); g.quadraticCurveTo(92, 122, 104, 114);
      g.moveTo(152, 114); g.quadraticCurveTo(164, 122, 176, 114);
      g.stroke();
    } else {
      const eh = big ? 46 : 36;
      g.beginPath();
      g.ellipse(92, 112, big ? 15 : 13, eh / 2, 0, 0, Math.PI * 2);
      g.ellipse(164, 112, big ? 15 : 13, eh / 2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "white";
      g.beginPath();
      g.arc(96, 103, 5, 0, Math.PI * 2);
      g.arc(168, 103, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
    }
    // cheeks
    if (mood === "happy") {
      g.fillStyle = "rgba(255,120,120,0.28)";
      g.beginPath();
      g.ellipse(66, 150, 16, 9, 0, 0, Math.PI * 2);
      g.ellipse(190, 150, 16, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
    }
    // mouth
    g.lineWidth = 9;
    if (mood === "shout" || mood === "shock" || open) {
      const w = mood === "shout" ? 26 : mood === "shock" ? 14 : 17;
      const h = mood === "shout" ? (open ? 30 : 22) : mood === "shock" ? 17 : 15;
      const y = mood === "sad" ? 182 : 172;
      g.beginPath();
      g.ellipse(128, y, w, h, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#d9534f";
      g.beginPath();
      g.ellipse(128, y + h * 0.45, w * 0.55, h * 0.35, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.beginPath();
      if (mood === "happy") g.arc(128, 146, 36, 0.2 * Math.PI, 0.8 * Math.PI);
      if (mood === "sad") g.arc(128, 204, 30, 1.22 * Math.PI, 1.78 * Math.PI);
      if (mood === "neutral") { g.moveTo(110, 172); g.lineTo(146, 172); }
      g.stroke();
    }
  });
  faceCache.set(key, tex);
  return tex;
};

/* text sprites */
const labelTex = (text: string, kind: "counter" | "bubble", color: string) => {
  const font = kind === "counter" ? "800 64px 'DM Sans', 'Fira Sans'" : "700 58px 'DM Sans', 'Fira Sans'";
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = font;
  const tw = Math.max(m.measureText(text).width, kind === "counter" ? 60 : 40);
  const w = Math.ceil(tw + (kind === "counter" ? 70 : 90));
  const h = kind === "counter" ? 100 : 150;
  const tex = canvasTex(w, h, (g) => {
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (kind === "counter") {
      g.fillStyle = "rgba(10,10,14,0.82)";
      g.strokeStyle = color;
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(5, 5, w - 10, h - 10, 45);
      g.fill();
      g.stroke();
      g.fillStyle = color;
      g.fillText(text, w / 2, h / 2 + 3);
    } else {
      g.fillStyle = "white";
      g.beginPath();
      g.roundRect(4, 4, w - 8, h - 44, 34);
      g.fill();
      g.beginPath();
      g.moveTo(w / 2 - 22, h - 42);
      g.lineTo(w / 2, h - 6);
      g.lineTo(w / 2 + 22, h - 42);
      g.fill();
      g.fillStyle = "#1b1b1b";
      g.fillText(text, w / 2, (h - 40) / 2 + 4);
    }
  });
  return { tex, aspect: w / h };
};

const Label: React.FC<{ text: string; kind: "counter" | "bubble"; color?: string; y: number; height: number; scale?: number }> = ({ text, kind, color = "#ffd54a", y, height, scale = 1 }) => {
  const { tex, aspect } = useMemo(() => labelTex(text, kind, color), [text, kind, color]);
  return (
    <sprite position={[0, y, 0]} scale={[height * aspect * scale, height * scale, 1]} renderOrder={10}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
};

/* ---------- character ---------- */
const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);
const GEO = {
  limb: rounded(1, 2, 1, 0.08),
  torso: rounded(2, 2, 1, 0.08),
  head: rounded(1.25, 1.2, 1.2, 0.32),
  tuft: rounded(1, 1, 1, 0.14),
  shoe: rounded(1.06, 0.42, 1.22, 0.12),
  sole: rounded(1.08, 0.14, 1.26, 0.05),
  hood: rounded(1.6, 0.55, 0.6, 0.22),
};

export type Look = {
  skin: string;
  shirt: string;
  shirtStyle: ShirtStyle;
  accent: string;
  jeans: [string, string];
  hair: string;
  hairStyle: "messy" | "short" | "long" | "bald";
  seed: number;
  shoe?: string;
};

const Hair: React.FC<{ color: string; style: Look["hairStyle"]; seed: number }> = ({ color, style, seed }) => {
  const mats = useMemo(() => {
    const c = new THREE.Color(color);
    const hi = c.clone().multiplyScalar(1.15);
    const lo = c.clone().multiplyScalar(0.88);
    return [c, hi, lo].map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
  }, [color]);
  if (style === "bald") return null;
  // [x, y, z, sx, sy, sz, rx, rz]
  const t: number[][] = [
    [0, 0.47, -0.05, 1.36, 0.42, 1.34, 0, 0],
    [0, 0.05, -0.56, 1.36, 1.0, 0.32, 0, 0],
    [-0.63, 0.12, -0.12, 0.2, 0.75, 1.1, 0, 0],
    [0.63, 0.12, -0.12, 0.2, 0.75, 1.1, 0, 0],
  ];
  if (style === "messy") {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      t.push([Math.cos(a) * 0.4, 0.66 + rnd(seed + i) * 0.06, Math.sin(a) * 0.4 - 0.05, 0.48, 0.24, 0.42, (rnd(seed + i * 3) - 0.5) * 0.35, (rnd(seed + i * 7) - 0.5) * 0.5]);
    }
    for (let i = 0; i < 6; i++) {
      t.push([-0.5 + i * 0.2, 0.5 - rnd(seed + i * 11) * 0.06, 0.56, 0.28, 0.3 + rnd(seed + i) * 0.08, 0.18, 0.35, (rnd(seed * 3 + i) - 0.5) * 0.5]);
    }
    for (let i = 0; i < 5; i++) t.push([-0.5 + i * 0.25, -0.38 - rnd(seed + i * 5) * 0.1, -0.6, 0.3, 0.42, 0.2, -0.15, (rnd(i + seed) - 0.5) * 0.4]);
  }
  if (style === "short") {
    t.push([0, 0.42, 0.5, 1.32, 0.26, 0.24, 0.2, 0]);
    for (let i = 0; i < 5; i++) t.push([-0.45 + i * 0.22, 0.66, -0.1 + rnd(seed + i) * 0.3, 0.42, 0.2, 0.5, 0, (rnd(seed + i * 2) - 0.5) * 0.4]);
  }
  if (style === "long") {
    t.push([0, 0.42, 0.52, 1.3, 0.3, 0.24, 0.2, 0.08]);
    t.push([-0.68, -0.5, -0.05, 0.26, 1.6, 1.0, 0, 0.04]);
    t.push([0.68, -0.5, -0.05, 0.26, 1.6, 1.0, 0, -0.04]);
    t.push([0, -0.55, -0.62, 1.36, 1.7, 0.28, 0, 0]);
  }
  return (
    <group>
      {t.map(([x, y, z, sx, sy, sz, rx, rz], i) => (
        <mesh key={i} geometry={GEO.tuft} material={mats[i < 4 ? 0 : i % 3]} position={[x, y, z]} scale={[sx, sy, sz]} rotation={[rx, 0, rz]} castShadow />
      ))}
    </group>
  );
};

export type CharProps = {
  look: Look;
  pos: [number, number, number];
  rotY?: number;
  t: number;
  walk?: boolean;
  wave?: boolean;
  armsUp?: boolean;
  flail?: boolean;
  armsForward?: boolean;
  jump?: boolean;
  talk?: boolean;
  mood?: Mood;
  counter?: string;
  counterColor?: string;
  counterScale?: number;
  bubble?: string;
  tilt?: number;
  pitch?: number;
  headTilt?: number;
  headYaw?: number;
  phase?: number;
  /** Roblox-style sit: legs straight forward. Put pos y≈-0.1 on a Bench seat. */
  sit?: boolean;
};

export const Character: React.FC<CharProps> = ({
  look, pos, rotY = 0, t, walk, wave, armsUp, flail, armsForward, jump, talk, mood = "happy", counter, counterColor = "#ffd54a",
  counterScale = 1, bubble, tilt = 0, pitch = 0, headTilt = 0, headYaw = 0, phase = 0, sit,
}) => {
  const mats = useMemo(() => {
    const skin = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.6 });
    const shirt = new THREE.MeshStandardMaterial({ map: shirtTex(look.shirt, look.shirtStyle, look.accent), roughness: 0.85 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt).multiplyScalar(0.88), roughness: 0.85 });
    const sleeve = new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.85 });
    const cuff = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt).multiplyScalar(0.75), roughness: 0.85 });
    const jeans = new THREE.MeshStandardMaterial({ map: denim(look.jeans[0], look.jeans[1], look.seed), roughness: 0.9 });
    const shoe = new THREE.MeshStandardMaterial({ color: look.shoe ?? "#f4f4f4", roughness: 0.5 });
    const sole = new THREE.MeshStandardMaterial({ color: "#3a3a3a", roughness: 0.8 });
    return { skin, shirt, side, sleeve, cuff, jeans, shoe, sole };
  }, [look]);

  const tt = t + phase;
  // blinking every ~3.2 s, talking mouth flaps
  const blink = (tt + look.seed * 0.37) % 3.2 < 0.12;
  const open = !!talk && Math.sin(tt * 22) > -0.1;
  const face = faceTex(mood, blink, open);

  const cyc = tt * 8.5;
  const swing = walk ? Math.sin(cyc) * 0.75 : 0;
  const bob = walk ? Math.abs(Math.cos(cyc)) * 0.16 : 0;
  const hop = jump ? Math.abs(Math.sin(tt * 7)) * 1.4 : 0;
  const breathe = Math.sin(tt * 2.1) * 0.025;
  const sway = walk ? Math.sin(cyc) * 0.08 : Math.sin(tt * 1.3) * 0.025;
  const idleArm = Math.sin(tt * 1.7) * 0.05;

  let rArm = walk ? swing * 0.85 : idleArm;
  let lArm = walk ? -swing * 0.85 : -idleArm;
  let rArmZ = 0.03;
  let lArmZ = -0.03;
  if (wave) {
    rArm = -2.6;
    rArmZ = 0.35 + Math.sin(tt * 11) * 0.35;
  }
  if (armsUp || jump) {
    rArm = -2.9 + Math.sin(tt * 12) * 0.2;
    lArm = -2.9 - Math.sin(tt * 12) * 0.2;
    rArmZ = 0.2;
    lArmZ = -0.2;
  }
  if (flail) {
    rArm = -2.2 + Math.sin(tt * 19) * 0.9;
    lArm = -2.2 - Math.sin(tt * 19) * 0.9;
    rArmZ = 0.5;
    lArmZ = -0.5;
  }
  if (armsForward) {
    rArm = -1.45 + Math.sin(tt * 6) * 0.08;
    lArm = -1.45 - Math.sin(tt * 6) * 0.08;
  }
  if (talk && !wave && !armsUp && !flail && !walk) {
    rArm = -0.35 + Math.sin(tt * 5) * 0.25;
    rArmZ = 0.12;
  }
  const legL = sit ? -1.5 : walk ? swing : jump ? -0.25 : 0;
  const legR = sit ? -1.5 : walk ? -swing : jump ? -0.25 : 0;
  const headIdle = Math.sin(tt * 0.9) * 0.08 + (talk ? Math.sin(tt * 4.3) * 0.06 : 0);

  return (
    <group position={[pos[0], pos[1] + bob + hop, pos[2]]} rotation={[pitch, rotY, tilt]}>
      {/* legs with sneakers */}
      {[
        [-0.5, legL],
        [0.5, legR],
      ].map(([x, r]) => (
        <group key={x} position={[x, 2, 0]} rotation={[r, 0, 0]}>
          <mesh geometry={GEO.limb} material={mats.jeans} position={[0, -0.95, 0]} scale={[1, 0.95, 1]} castShadow />
          <mesh geometry={GEO.shoe} material={mats.shoe} position={[0, -1.8, 0.08]} castShadow />
          <mesh geometry={GEO.sole} material={mats.sole} position={[0, -1.95, 0.08]} />
        </group>
      ))}
      {/* upper body sways */}
      <group position={[0, 2, 0]} rotation={[walk ? 0.06 : 0, sway, Math.sin(tt * 1.3) * 0.015]}>
        <mesh geometry={GEO.torso} position={[0, 1 + breathe, 0]} castShadow>
          <primitive object={mats.side} attach="material-0" />
          <primitive object={mats.side} attach="material-1" />
          <primitive object={mats.side} attach="material-2" />
          <primitive object={mats.side} attach="material-3" />
          <primitive object={mats.shirt} attach="material-4" />
          <primitive object={mats.side} attach="material-5" />
        </mesh>
        {look.shirtStyle === "hoodie" && <mesh geometry={GEO.hood} material={mats.side} position={[0, 1.92 + breathe, -0.42]} rotation={[0.35, 0, 0]} castShadow />}
        {/* arms */}
        {[
          [-1, lArm, lArmZ],
          [1, rArm, rArmZ],
        ].map(([side, rx, rz]) => (
          <group key={side} position={[side * 1.5, 1.9 + breathe, 0]} rotation={[rx, 0, rz * side]}>
            <mesh geometry={GEO.limb} material={mats.sleeve} position={[0, -0.85, 0]} scale={[1, 0.66, 1]} castShadow />
            <mesh geometry={GEO.limb} material={mats.cuff} position={[0, -1.5, 0]} scale={[1.02, 0.08, 1.02]} />
            <mesh geometry={GEO.limb} material={mats.skin} position={[0, -1.66, 0]} scale={[0.94, 0.34, 0.94]} castShadow />
          </group>
        ))}
        {/* head */}
        <group position={[0, 2.62 + breathe, 0]} rotation={[headTilt + (talk ? Math.sin(tt * 4.3) * 0.04 : 0), headYaw + headIdle, 0]}>
          <mesh geometry={GEO.head} material={mats.skin} castShadow />
          <mesh position={[0, -0.02, 0.605]}>
            <planeGeometry args={[1.0, 1.0]} />
            <meshBasicMaterial map={face} transparent />
          </mesh>
          <Hair color={look.hair} style={look.hairStyle} seed={look.seed} />
        </group>
      </group>
      {counter !== undefined && <Label text={counter} kind="counter" color={counterColor} y={6.25 - hop * 0} height={0.62} scale={counterScale} />}
      {bubble && <Label text={bubble} kind="bubble" y={7.2} height={0.8} />}
    </group>
  );
};

/* ---------- world ---------- */
const groundTex = () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = "#3cd357";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd(i) > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.035)";
      g.fillRect(rnd(i * 3) * 256, rnd(i * 5) * 256, 6, 6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  return t;
};

export const Ground: React.FC<{ minX?: number }> = ({ minX = -300 }) => {
  const map = useMemo(groundTex, []);
  const w = 300 - minX;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(minX + 300) / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, 600]} />
      <meshStandardMaterial map={map} roughness={0.95} />
    </mesh>
  );
};

export const Road: React.FC<{ z: number }> = ({ z }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, z]} receiveShadow>
      <planeGeometry args={[400, 7]} />
      <meshStandardMaterial color="#7b8089" roughness={0.9} />
    </mesh>
    {[-4.6, 4.6].map((o) => (
      <mesh key={o} position={[0, 0.12, z + o]} receiveShadow castShadow>
        <boxGeometry args={[400, 0.24, 2.2]} />
        <meshStandardMaterial color="#c9ccd2" roughness={0.9} />
      </mesh>
    ))}
    {Array.from({ length: 40 }).map((_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-200 + i * 10, 0.03, z]}>
        <planeGeometry args={[4, 0.25]} />
        <meshBasicMaterial color="#f0e6b0" />
      </mesh>
    ))}
  </group>
);

export const House: React.FC<{ x: number; z: number; w?: number; h?: number; d?: number; wall: string; roof: string; rotY?: number }> = ({ x, z, w = 10, h = 7, d = 9, wall, roof, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={wall} roughness={0.8} />
    </mesh>
    <mesh position={[0, h + 2.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[Math.max(w, d) * 0.82, 4.4, 4]} />
      <meshStandardMaterial color={roof} roughness={0.8} />
    </mesh>
    <mesh position={[0, 2, d / 2 + 0.05]}>
      <boxGeometry args={[2, 4, 0.2]} />
      <meshStandardMaterial color="#ffffff" roughness={0.6} />
    </mesh>
    {[-w * 0.3, w * 0.3].map((wx) => (
      <mesh key={wx} position={[wx, h * 0.6, d / 2 + 0.05]}>
        <boxGeometry args={[1.8, 1.6, 0.15]} />
        <meshStandardMaterial color="#cfefff" emissive="#7fc8ff" emissiveIntensity={0.15} roughness={0.2} />
      </mesh>
    ))}
  </group>
);

export const Tree: React.FC<{ x: number; z: number; s?: number }> = ({ x, z, s = 1 }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 2, 0]} castShadow>
      <cylinderGeometry args={[0.45, 0.55, 4, 10]} />
      <meshStandardMaterial color="#7a4a26" roughness={0.9} />
    </mesh>
    <mesh position={[0, 5.6, 0]} castShadow>
      <sphereGeometry args={[3, 28, 20]} />
      <meshStandardMaterial color="#1fb33c" roughness={0.65} />
    </mesh>
  </group>
);

export const Fence: React.FC<{ x: number; z: number; len: number }> = ({ x, z, len }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 1.4, 0]} castShadow>
      <boxGeometry args={[len, 0.35, 0.25]} />
      <meshStandardMaterial color="#b7895a" />
    </mesh>
    <mesh position={[0, 0.7, 0]} castShadow>
      <boxGeometry args={[len, 0.35, 0.25]} />
      <meshStandardMaterial color="#b7895a" />
    </mesh>
    {Array.from({ length: Math.floor(len / 2.5) + 1 }).map((_, i) => (
      <mesh key={i} position={[-len / 2 + i * 2.5, 0.9, 0]} castShadow>
        <boxGeometry args={[0.35, 1.8, 0.35]} />
        <meshStandardMaterial color="#9a6f45" />
      </mesh>
    ))}
  </group>
);

export const Town: React.FC = () => (
  <group>
    <Ground />
    <Road z={0} />
    <House x={-26} z={-14} wall="#2ec7ef" roof="#7fd36b" />
    <House x={-13} z={-15} wall="#f3e46c" roof="#6fcf65" h={8} />
    <House x={0} z={-14} wall="#f2f2f2" roof="#8fd780" w={12} />
    <House x={14} z={-15} wall="#ff9fc4" roof="#71c96a" />
    <House x={27} z={-14} wall="#2ec7ef" roof="#7fd36b" h={6} />
    <House x={-20} z={22} wall="#f3e46c" roof="#6fcf65" rotY={Math.PI} />
    <House x={8} z={24} wall="#2ec7ef" roof="#7fd36b" rotY={Math.PI} />
    {[-33, -19.5, -6.5, 7, 20.5, 34].map((x, i) => <Tree key={x} x={x} z={-9.5} s={0.85 + (i % 2) * 0.15} />)}
    <Tree x={-9} z={14} />
    <Tree x={18} z={13} s={0.9} />
    <Fence x={-6} z={-8} len={10} />
  </group>
);

export const Lake: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Ground minX={-300} />
    {/* water covers the ground on the right */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, 0.06, 0]}>
      <planeGeometry args={[72, 80]} />
      <meshStandardMaterial color="#2f9be8" roughness={0.15} metalness={0.1} transparent opacity={0.96} />
    </mesh>
    {Array.from({ length: 14 }).map((_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[8 + ((i * 5.3 + t * 0.8) % 40), 0.08, -14 + (i % 7) * 4.5]}>
        <planeGeometry args={[2.2, 0.18]} />
        <meshBasicMaterial color="#bfe8ff" transparent opacity={0.6} />
      </mesh>
    ))}
    <mesh position={[3.9, 0.15, 0]} receiveShadow>
      <boxGeometry args={[0.8, 0.3, 80]} />
      <meshStandardMaterial color="#d9c48f" />
    </mesh>
    <mesh position={[6.5, 0.35, -0.5]} castShadow receiveShadow>
      <boxGeometry args={[5, 0.25, 3]} />
      <meshStandardMaterial color="#a8774a" />
    </mesh>
    <House x={-14} z={-18} wall="#f3e46c" roof="#6fcf65" />
    <House x={30} z={-34} wall="#2ec7ef" roof="#7fd36b" />
    <Tree x={-6} z={-10} />
    <Tree x={-18} z={-6} s={0.9} />
    <Tree x={20} z={-28} s={1.1} />
    <Tree x={42} z={-30} />
  </group>
);

export const Splash: React.FC<{ p: number; x: number; z: number }> = ({ p, x, z }) => {
  if (p <= 0 || p >= 1) return null;
  return (
    <group position={[x, 0.2, z]}>
      {Array.from({ length: 22 }).map((_, i) => {
        const a = rnd(i + 1) * Math.PI * 2;
        const v = 2 + rnd(i + 30) * 3;
        const up = 6 + rnd(i + 60) * 6;
        return (
          <mesh key={i} position={[Math.cos(a) * v * p, up * p - 9 * p * p, Math.sin(a) * v * p]} scale={0.35 * (1 - p * 0.6)}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#e8f7ff" transparent opacity={1 - p} />
          </mesh>
        );
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} scale={1 + p * 4}>
        <ringGeometry args={[0.8, 1, 32]} />
        <meshBasicMaterial color="white" transparent opacity={1 - p} />
      </mesh>
    </group>
  );
};

export const CameraRig: React.FC<{ pos: [number, number, number]; look: [number, number, number]; fov?: number }> = ({ pos, look, fov = 64 }) => {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...pos);
  cam.fov = fov;
  cam.near = 0.1;
  cam.far = 500;
  cam.lookAt(...look);
  cam.updateProjectionMatrix();
  return null;
};

export const Lights: React.FC<{ warm?: boolean; dim?: boolean }> = ({ warm, dim }) => (
  <>
    <hemisphereLight args={[warm ? "#ffe2c4" : "#d6ecff", "#4c8a3f", dim ? 0.9 : 1.5]} />
    <ambientLight intensity={0.35} />
    <directionalLight
      position={warm ? [-25, 14, 18] : [14, 26, 16]}
      intensity={dim ? 1.2 : warm ? 2.4 : 2.6}
      color={warm ? "#ffcf96" : "#ffffff"}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-30}
      shadow-camera-right={30}
      shadow-camera-top={30}
      shadow-camera-bottom={-30}
      shadow-bias={-0.0004}
    />
  </>
);

export const skyTex = (top: string, bottom: string) =>
  canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  });

export const Background: React.FC<{ top: string; bottom: string; fog: string }> = ({ top, bottom, fog }) => {
  const { scene } = useThree();
  const tex = useMemo(() => skyTex(top, bottom), [top, bottom]);
  scene.background = tex;
  scene.fog = new THREE.Fog(fog, 60, 180);
  return null;
};

/* ---------- extra set pieces for new stories ---------- */
const wood = (c = "#8b5a33") => <meshStandardMaterial color={c} roughness={0.7} />;

/** Simple box room (open towards +z so the camera can look in). floor at y=0. */
export const Room: React.FC<{ w?: number; d?: number; h?: number; wall?: string; floor?: string; windowLight?: boolean }> = ({ w = 24, d = 18, h = 9, wall = "#f1ede4", floor = "#b9b4ab", windowLight = true }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, d + 20]} />
      <meshStandardMaterial color={floor} roughness={0.8} />
    </mesh>
    <mesh position={[0, h / 2, -d / 2]} receiveShadow>
      <boxGeometry args={[w, h, 0.4]} />
      <meshStandardMaterial color={wall} roughness={0.9} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[(s * w) / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[0.4, h, d]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
    ))}
    {windowLight && (
      <mesh position={[w * 0.25, h * 0.55, -d / 2 + 0.25]}>
        <boxGeometry args={[5, 3, 0.1]} />
        <meshStandardMaterial color="#cfefff" emissive="#9fd8ff" emissiveIntensity={0.5} />
      </mesh>
    )}
    <mesh position={[-w * 0.2, h * 0.55, -d / 2 + 0.25]}>
      <boxGeometry args={[7, 3.5, 0.15]} />
      <meshStandardMaterial color="#24343a" roughness={0.9} />
    </mesh>
    <pointLight position={[0, h - 1, 0]} intensity={60} distance={40} color="#fff6e8" />
  </group>
);

export const Desk: React.FC<{ x: number; z: number; rotY?: number }> = ({ x, z, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
      <boxGeometry args={[4, 0.3, 2.4]} />
      {wood("#a0693c")}
    </mesh>
    {[[-1.8, -1], [1.8, -1], [-1.8, 1], [1.8, 1]].map(([dx, dz], i) => (
      <mesh key={i} position={[dx, 1.25, dz]} castShadow>
        <boxGeometry args={[0.25, 2.5, 0.25]} />
        <meshStandardMaterial color="#555" />
      </mesh>
    ))}
  </group>
);

export const Bed: React.FC<{ x: number; z: number; rotY?: number; blanket?: string }> = ({ x, z, rotY = 0, blanket = "#e9d9a6" }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
      <boxGeometry args={[4.5, 1.8, 8]} />
      {wood()}
    </mesh>
    <mesh position={[0, 2.0, 0.6]} castShadow>
      <boxGeometry args={[4.3, 0.6, 6.4]} />
      <meshStandardMaterial color={blanket} roughness={0.95} />
    </mesh>
    <mesh position={[0, 2.2, -3.1]} castShadow>
      <boxGeometry args={[3.2, 0.7, 1.4]} />
      <meshStandardMaterial color="#ffffff" roughness={0.95} />
    </mesh>
  </group>
);

export const Bench: React.FC<{ x: number; z: number; rotY?: number }> = ({ x, z, rotY = 0 }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
      <boxGeometry args={[6, 0.3, 1.8]} />
      {wood("#9a6234")}
    </mesh>
    <mesh position={[0, 3.0, -0.8]} castShadow>
      <boxGeometry args={[6, 1.4, 0.25]} />
      {wood("#9a6234")}
    </mesh>
    {[-2.6, 2.6].map((dx) => (
      <mesh key={dx} position={[dx, 0.8, 0]} castShadow>
        <boxGeometry args={[0.3, 1.6, 1.6]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    ))}
  </group>
);

export const StreetLamp: React.FC<{ x: number; z: number; on?: boolean }> = ({ x, z, on }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 4, 0]} castShadow>
      <cylinderGeometry args={[0.15, 0.2, 8, 8]} />
      <meshStandardMaterial color="#2f3136" />
    </mesh>
    <mesh position={[0, 8.2, 0]}>
      <boxGeometry args={[0.9, 0.6, 0.9]} />
      <meshStandardMaterial color="#fff3c4" emissive={on ? "#ffd27a" : "#000"} emissiveIntensity={on ? 2 : 0} />
    </mesh>
    {on && <pointLight position={[0, 7.6, 0]} intensity={80} distance={18} color="#ffd9a0" />}
  </group>
);

/** Falling rain streaks; pass t (seconds). */
export const Rain: React.FC<{ t: number; center?: [number, number] }> = ({ t, center = [0, 5] }) => (
  <group>
    {Array.from({ length: 260 }).map((_, i) => {
      const x = center[0] + (rnd(i + 1) - 0.5) * 40;
      const z = center[1] + (rnd(i + 99) - 0.5) * 30;
      const y = 20 - ((rnd(i + 7) * 20 + t * 24) % 20);
      return (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[0.04, 0.9, 0.04]} />
          <meshBasicMaterial color="#cfe3ff" transparent opacity={0.55} />
        </mesh>
      );
    })}
  </group>
);

/** Night lighting: moonlight + soft fill. Use with <Background top="#0b1430" bottom="#2b3d6b" fog="#1a2547" />. */
export const NightLights: React.FC = () => (
  <>
    <hemisphereLight args={["#6f86c9", "#1d2b1c", 0.7]} />
    <ambientLight intensity={0.2} />
    <directionalLight position={[-12, 22, 10]} intensity={0.9} color="#b9c8ff" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-0.0004} />
  </>
);

/** A simple car (front faces +z). */
export const Car: React.FC<{ x: number; z: number; rotY?: number; color?: string }> = ({ x, z, rotY = 0, color = "#e53935" }) => (
  <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
    <mesh position={[0, 1.4, 0]} castShadow>
      <boxGeometry args={[4.4, 1.6, 8.5]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
    </mesh>
    <mesh position={[0, 2.8, -0.6]} castShadow>
      <boxGeometry args={[4, 1.4, 4.4]} />
      <meshStandardMaterial color="#bfe4ff" roughness={0.1} />
    </mesh>
    {[[-2.1, 2.6], [2.1, 2.6], [-2.1, -2.6], [2.1, -2.6]].map(([dx, dz], i) => (
      <mesh key={i} position={[dx, 0.8, dz]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.8, 0.8, 0.6, 16]} />
        <meshStandardMaterial color="#1b1b1b" />
      </mesh>
    ))}
  </group>
);

/** A small personal rain cloud floating above a character; rain falls inside `radius`. scale 0..1 to grow it. */
export const RainCloud: React.FC<{ x: number; z: number; t: number; scale?: number; y?: number; radius?: number; raining?: boolean; dark?: boolean }> = ({ x, z, t, scale = 1, y = 8.3, radius = 1.6, raining = true, dark = true }) => {
  if (scale <= 0.01) return null;
  const col = dark ? "#8d96a3" : "#f4f6f8";
  const puffs: [number, number, number, number][] = [[0, 0, 0, 1.1], [-1.0, -0.15, 0.1, 0.85], [1.0, -0.1, -0.1, 0.9], [-0.45, 0.45, -0.2, 0.8], [0.5, 0.4, 0.2, 0.75], [0, -0.25, 0.6, 0.8]];
  return (
    <group position={[x, y, z]} scale={scale}>
      {puffs.map(([px, py, pz, r], i) => (
        <mesh key={i} position={[px, py + Math.sin(t * 1.5 + i) * 0.05, pz]} castShadow>
          <sphereGeometry args={[r, 20, 14]} />
          <meshStandardMaterial color={col} roughness={0.9} />
        </mesh>
      ))}
      {raining &&
        Array.from({ length: 40 }).map((_, i) => {
          const a = rnd(i + 3) * Math.PI * 2;
          const r = Math.sqrt(rnd(i + 50)) * radius;
          const fall = (rnd(i + 9) * 9 + t * 14) % 9;
          return (
            <mesh key={`d${i}`} position={[Math.cos(a) * r, -0.6 - fall, Math.sin(a) * r]}>
              <boxGeometry args={[0.05, 0.55, 0.05]} />
              <meshBasicMaterial color="#9fc6ff" transparent opacity={0.75} />
            </mesh>
          );
        })}
    </group>
  );
};

/** Rainbow arc (faces +z). p 0..1 grows it in. */
export const Rainbow: React.FC<{ x: number; y: number; z: number; size?: number; p?: number }> = ({ x, y, z, size = 2, p = 1 }) => {
  if (p <= 0.01) return null;
  const cols = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#0a84ff", "#5e5ce6"];
  return (
    <group position={[x, y, z]} scale={size}>
      {cols.map((c, i) => (
        <mesh key={c} rotation={[0, 0, 0]}>
          <torusGeometry args={[1.2 - i * 0.1, 0.05, 8, 48, Math.PI * p]} />
          <meshBasicMaterial color={c} />
        </mesh>
      ))}
    </group>
  );
};
