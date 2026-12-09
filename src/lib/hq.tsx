/* Higher-quality set pieces (HQ look, approved direction 2026-12-08). */
import * as THREE from "three";
import React, { useMemo } from "react";
import { asphalt, bricks, grass, rep, shingles, siding, tiles } from "./textures";

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Colour grade + vignette as a DOM overlay (EffectComposer renders black inside Remotion's ThreeCanvas). */
export const gradeStyle: React.CSSProperties = { filter: "saturate(1.14) contrast(1.06) brightness(1.02)" };
export const Vignette2D: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.32) 100%)", pointerEvents: "none" }} />
);

let blobTex: THREE.Texture | null = null;
const getBlob = () => {
  if (blobTex) return blobTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,0.55)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
};
/** Soft contact shadow on the ground under a character (fakes ambient occlusion). */
export const ContactShadow: React.FC<{ x: number; z: number; size?: number; y?: number }> = ({ x, z, size = 3.6, y = 0.04 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]} renderOrder={1}>
    <planeGeometry args={[size, size]} />
    <meshBasicMaterial map={getBlob()} transparent depthWrite={false} />
  </mesh>
);

const mat = (color: string, rough = 0.8) => <meshStandardMaterial color={color} roughness={rough} />;

/** Gable-roof house with overhang, trims, window frames, door step and chimney. Front faces +z. */
export const HouseHQ: React.FC<{ x: number; z: number; w?: number; h?: number; d?: number; wall: string; roof: string; trim?: string; rotY?: number; seed?: number }> = ({
  x, z, w = 10, h = 7, d = 9, wall, roof, trim = "#ffffff", rotY = 0, seed = 1,
}) => {
  const pitch = 0.55;
  const half = w / 2 + 0.6;
  const slope = half / Math.cos(pitch);
  const rh = Math.tan(pitch) * half;
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, Math.tan(pitch) * (w / 2));
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  }, [w, d]);
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      {/* foundation */}
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.4, 0.5, d + 0.4]} />
        <meshStandardMaterial map={rep(bricks(), w / 2.5, 0.25)} color="#c9c2b6" roughness={0.9} />
      </mesh>
      <mesh position={[0, h / 2 + 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={rep(siding(), w / 3, h / 2.6)} color={wall} roughness={0.85} />
      </mesh>
      {/* gable fill */}
      <mesh geometry={gable} position={[0, h + 0.5, -d / 2]} castShadow>
        <meshStandardMaterial map={rep(siding(), 1 / 3, 1 / 2.6)} color={wall} roughness={0.85} />
      </mesh>
      {/* roof planes */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[(sd * half) / 2, h + 0.5 + rh / 2 - 0.05, 0]} rotation={[0, 0, -sd * pitch]} castShadow receiveShadow>
          <boxGeometry args={[slope, 0.35, d + 1.4]} />
          <meshStandardMaterial map={rep(shingles(), slope / 2.2, (d + 1.4) / 2.2)} color={roof} roughness={0.75} />
        </mesh>
      ))}
      {/* corner trims */}
      {[-1, 1].map((sd) => (
        <mesh key={`c${sd}`} position={[(sd * w) / 2, h / 2 + 0.5, d / 2]} castShadow>
          <boxGeometry args={[0.35, h, 0.35]} />
          {mat(trim, 0.6)}
        </mesh>
      ))}
      {/* windows */}
      {[-w * 0.3, w * 0.3].map((wx, i) => (
        <group key={wx} position={[wx, h * 0.62 + 0.5, d / 2 + 0.06]}>
          <mesh>
            <boxGeometry args={[2.2, 2.0, 0.15]} />
            {mat(trim, 0.5)}
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[1.8, 1.6, 0.1]} />
            <meshStandardMaterial color="#9fd3f5" roughness={0.08} metalness={0.3} emissive="#6fb8ea" emissiveIntensity={0.08 + rnd(seed + i) * 0.05} />
          </mesh>
          <mesh position={[0, 0, 0.12]}>
            <boxGeometry args={[0.12, 1.6, 0.06]} />
            {mat(trim, 0.5)}
          </mesh>
          <mesh position={[0, 0, 0.12]}>
            <boxGeometry args={[1.8, 0.12, 0.06]} />
            {mat(trim, 0.5)}
          </mesh>
          <mesh position={[0, -1.1, 0.2]} castShadow>
            <boxGeometry args={[2.5, 0.2, 0.5]} />
            {mat(trim, 0.6)}
          </mesh>
          {/* flower box */}
          <mesh position={[0, -1.35, 0.35]} castShadow>
            <boxGeometry args={[2.2, 0.45, 0.5]} />
            {mat("#8b5a33")}
          </mesh>
          {Array.from({ length: 5 }).map((_, k) => (
            <mesh key={k} position={[-0.8 + k * 0.4, -1.0, 0.4]} castShadow>
              <sphereGeometry args={[0.2, 10, 8]} />
              {mat(["#ff6b8b", "#ffd166", "#ff8fab", "#f7a1ff", "#ffb703"][(k + seed) % 5], 0.7)}
            </mesh>
          ))}
        </group>
      ))}
      {/* door */}
      <group position={[0, 0.5, d / 2 + 0.06]}>
        <mesh position={[0, 2.1, 0]}>
          <boxGeometry args={[2.4, 4.3, 0.15]} />
          {mat(trim, 0.6)}
        </mesh>
        <mesh position={[0, 2, 0.08]}>
          <boxGeometry args={[1.9, 3.9, 0.12]} />
          {mat(["#c0392b", "#2c3e50", "#16a085", "#8e44ad"][seed % 4], 0.5)}
        </mesh>
        <mesh position={[0.6, 2, 0.2]}>
          <sphereGeometry args={[0.12, 10, 8]} />
          <meshStandardMaterial color="#f1c40f" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.25, 0.8]} receiveShadow castShadow>
          <boxGeometry args={[3, 0.3, 1.4]} />
          {mat("#d5d0c6")}
        </mesh>
      </group>
      {/* chimney */}
      <mesh position={[w * 0.25, h + 0.5 + rh * 0.75, -d * 0.2]} castShadow>
        <boxGeometry args={[1.1, 2.6, 1.1]} />
        <meshStandardMaterial map={rep(bricks(), 0.5, 1.3)} color="#b5603a" roughness={0.9} />
      </mesh>
    </group>
  );
};

/** Fluffier tree: trunk + a cluster of spheres with colour variation. */
export const TreeHQ: React.FC<{ x: number; z: number; s?: number; seed?: number }> = ({ x, z, s = 1, seed = 1 }) => {
  const blobs = useMemo(
    () =>
      Array.from({ length: 6 }).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 + rnd(seed + i);
        return [Math.cos(a) * 1.5, 5.4 + rnd(seed * 3 + i) * 1.4, Math.sin(a) * 1.5, 1.6 + rnd(seed + i * 7) * 0.7, i] as const;
      }),
    [seed],
  );
  const greens = ["#1faa3a", "#25bf44", "#1b9a35", "#2ccf4f"];
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 2, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.6, 4.4, 12]} />
        {mat("#7a4a26", 0.95)}
      </mesh>
      <mesh position={[0, 6.4, 0]} castShadow>
        <sphereGeometry args={[2.4, 24, 18]} />
        {mat("#22b540", 0.7)}
      </mesh>
      {blobs.map(([bx, by, bz, r, i]) => (
        <mesh key={i} position={[bx, by, bz]} castShadow>
          <sphereGeometry args={[r, 20, 14]} />
          {mat(greens[(i + seed) % 4], 0.7)}
        </mesh>
      ))}
    </group>
  );
};

/** Grass tufts scattered on the ground in a rectangle (cheap cones). */
export const GrassTufts: React.FC<{ x0: number; x1: number; z0: number; z1: number; n?: number; seed?: number }> = ({ x0, x1, z0, z1, n = 400, seed = 1 }) => {
  const ref = React.useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.ConeGeometry(0.045, 0.26, 4), []);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2fc24d", roughness: 0.9 }), []);
  React.useLayoutEffect(() => {
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      d.position.set(x0 + rnd(i + seed) * (x1 - x0), 0.12, z0 + rnd(i * 3 + seed) * (z1 - z0));
      d.rotation.set((rnd(i * 5) - 0.5) * 0.5, rnd(i * 7) * 3, (rnd(i * 11) - 0.5) * 0.5);
      const sc = 0.7 + rnd(i * 13) * 0.8;
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      ref.current!.setMatrixAt(i, d.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [n, seed, x0, x1, z0, z1]);
  return <instancedMesh ref={ref} args={[geo, m, n]} castShadow receiveShadow />;
};

/** Distant soft clouds + sun glow, placed far behind the scene. */
export const SkyDeco: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <mesh position={[30, 55, -140]}>
      <sphereGeometry args={[7, 24, 16]} />
      <meshBasicMaterial color="#fff7d6" />
    </mesh>
    {[
      [-60, 40, -150, 1.4],
      [10, 48, -170, 1.0],
      [70, 36, -160, 1.2],
      [-20, 30, -130, 0.8],
    ].map(([cx, cy, cz, sc], i) => (
      <group key={i} position={[cx + t * 0.6, cy, cz]} scale={sc}>
        {[[0, 0, 0, 7], [-8, -2, 0, 5.5], [8, -1.5, 0, 6], [-3, 3, 0, 5], [4, 2.5, 0, 5]].map(([px, py, pz, r], j) => (
          <mesh key={j} position={[px, py, pz]}>
            <sphereGeometry args={[r, 16, 12]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.92} />
          </mesh>
        ))}
      </group>
    ))}
  </group>
);

/** Curbed sidewalk + street with lane markings and a lamp post here and there. */
export const StreetHQ: React.FC<{ z: number }> = ({ z }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, z]} receiveShadow>
      <planeGeometry args={[400, 7]} />
      <meshStandardMaterial map={rep(asphalt(), 400 / 9, 7 / 9)} color="#7b8088" roughness={0.95} />
    </mesh>
    {[-4.8, 4.8].map((o) => (
      <group key={o}>
        <mesh position={[0, 0.16, z + o]} receiveShadow castShadow>
          <boxGeometry args={[400, 0.32, 2.6]} />
          <meshStandardMaterial map={rep(tiles(), 400 / 2.6, 1)} color="#d8dadd" roughness={0.9} />
        </mesh>
      </group>
    ))}
    {Array.from({ length: 40 }).map((_, i) => (
      <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-200 + i * 10, 0.03, z]}>
        <planeGeometry args={[4, 0.25]} />
        <meshBasicMaterial color="#f3e7b3" />
      </mesh>
    ))}
  </group>
);

/** HQ lights: warm key sun, cool fill and a back/rim light that separates characters from the background. */
export const HQLights: React.FC<{ warm?: boolean; dim?: boolean }> = ({ warm, dim }) => (
  <>
    <hemisphereLight args={[warm ? "#ffe2c4" : "#cfe8ff", "#4f8a3c", dim ? 0.8 : 1.1]} />
    <ambientLight intensity={0.25} />
    <directionalLight
      position={warm ? [-25, 14, 18] : [18, 22, 14]}
      intensity={dim ? 1.4 : warm ? 2.8 : 3.2}
      color={warm ? "#ffc98f" : "#fff1d8"}
      castShadow
      shadow-mapSize-width={4096}
      shadow-mapSize-height={4096}
      shadow-camera-left={-35}
      shadow-camera-right={35}
      shadow-camera-top={35}
      shadow-camera-bottom={-35}
      shadow-bias={-0.0003}
      shadow-normalBias={0.02}
    />
    <directionalLight position={[-14, 8, 10]} intensity={0.6} color="#bcd7ff" />
    <directionalLight position={[0, 10, -20]} intensity={dim ? 0.8 : 1.4} color="#ffffff" />
  </>
);

/** HQ town: street with curbs, gable houses with details, fluffy trees, grass, distant clouds + sun.
 *  Same layout as Town (road along x at z=0, houses at z≈-14/-15, characters stand at z≈5–8). */
export const TownHQ: React.FC<{ t?: number; sky?: boolean }> = ({ t = 0, sky = true }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[600, 600]} />
      <meshStandardMaterial map={rep(grass(), 50, 50)} color="#44d860" roughness={0.95} />
    </mesh>
    {sky && <SkyDeco t={t} />}
    <StreetHQ z={0} />
    <HouseHQ x={-27} z={-14} wall="#f2f2f2" roof="#4f9d48" seed={4} />
    <HouseHQ x={-14} z={-14} wall="#2ec7ef" roof="#4f9d48" seed={1} />
    <HouseHQ x={0} z={-15} wall="#f3e46c" roof="#c0392b" seed={2} w={11} h={8} />
    <HouseHQ x={14} z={-14} wall="#ffb3c7" roof="#4f9d48" seed={3} />
    <HouseHQ x={27} z={-14} wall="#2ec7ef" roof="#c0392b" seed={5} />
    <HouseHQ x={-18} z={24} wall="#f3e46c" roof="#4f9d48" seed={6} rotY={Math.PI} />
    <HouseHQ x={10} z={25} wall="#ffb3c7" roof="#c0392b" seed={7} rotY={Math.PI} />
    <TreeHQ x={-20.5} z={-9.5} seed={1} s={0.9} />
    <TreeHQ x={-7} z={-9} seed={2} />
    <TreeHQ x={7} z={-9.5} seed={5} s={0.9} />
    <TreeHQ x={20.5} z={-9.5} seed={8} />
    <TreeHQ x={-11} z={14} seed={7} />
    <TreeHQ x={18} z={13} seed={9} s={0.9} />
    <GrassTufts x0={-16} x1={16} z0={5.8} z1={16} n={800} />
    <GrassTufts x0={-24} x1={24} z0={-12} z1={-5.8} n={500} seed={9} />
  </group>
);

/** Evening light: warm low sun from the side; k (0..1) dims it as the sun goes down. Sky e.g. top "#3b2a6b", bottom "#ff9a5a". */
export const DuskLights: React.FC<{ k?: number }> = ({ k = 1 }) => (
  <>
    <hemisphereLight args={["#ffb08a", "#3a2f55", 0.9 * k + 0.3]} />
    <ambientLight intensity={0.2} />
    <directionalLight position={[-30, 9, 14]} intensity={2.2 * k + 0.4} color="#ff9a5a" castShadow shadow-mapSize-width={4096} shadow-mapSize-height={4096}
      shadow-camera-left={-35} shadow-camera-right={35} shadow-camera-top={35} shadow-camera-bottom={-35} shadow-bias={-0.0003} shadow-normalBias={0.02} />
    <directionalLight position={[0, 10, -20]} intensity={0.9} color="#c9b6ff" />
  </>
);

/** Real night: dark blue moonlight; light comes mainly from StreetLamp (on) and windows. Sky e.g. top "#060a1c", bottom "#1d2b52". */
export const DarkNight: React.FC = () => (
  <>
    <hemisphereLight args={["#5a6fb0", "#141a10", 0.35]} />
    <ambientLight intensity={0.12} />
    <directionalLight position={[-12, 22, 10]} intensity={0.5} color="#9fb4ff" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
      shadow-camera-left={-35} shadow-camera-right={35} shadow-camera-top={35} shadow-camera-bottom={-35} shadow-bias={-0.0004} />
  </>
);
