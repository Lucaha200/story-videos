/* GPU-only quality pass (PC render with --props='{"hq":true}'): ambient occlusion (N8AO), soft bloom,
 * SMAA and image-based lighting. Inside the cloud (SwiftShader) EffectComposer renders black, so the
 * daily cloud render leaves hq off and nothing here runs. */
import * as THREE from "three";
import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { getInputProps } from "remotion";
import { BloomEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect } from "postprocessing";
// @ts-expect-error n8ao ships without types
import { N8AOPostPass } from "n8ao";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const HQ = Boolean((getInputProps() as { hq?: boolean }).hq);

export const Post: React.FC<{ ao?: number; bloom?: number; env?: number }> = ({ ao = 2.2, bloom = 0.35, env = 0.35 }) => {
  const { gl, scene, camera, size } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex;
    scene.environmentIntensity = env;
    return () => {
      scene.environment = null;
      tex.dispose();
      pm.dispose();
    };
  }, [gl, scene, env]);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    c.addPass(new RenderPass(scene, camera));
    const n8 = new N8AOPostPass(scene, camera, size.width, size.height);
    n8.configuration.aoRadius = 2.5;
    n8.configuration.distanceFalloff = 1.2;
    n8.configuration.intensity = ao;
    n8.configuration.halfRes = false;
    n8.setQualityMode("High");
    c.addPass(n8);
    c.addPass(new EffectPass(camera, new BloomEffect({ intensity: bloom, luminanceThreshold: 0.8, luminanceSmoothing: 0.2, mipmapBlur: true }), new SMAAEffect()));
    c.setSize(size.width, size.height);
    return c;
  }, [gl, scene, camera, size, ao, bloom]);
  useFrame(() => composer.render(), 1);
  return null;
};
