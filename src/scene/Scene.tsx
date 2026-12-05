import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { levelledTerrain } from '../model/ground';
import { useStore } from '../store/store';
import { Atmosphere, Effects } from './Atmosphere';
import { Cameras } from './Cameras';
import { Controller } from './Controller';
import { Ground } from './Ground';
import { House } from './House';
import { Overlays } from './Overlays';

function World() {
  const terrain = useStore((s) => s.project.terrain);
  const walls = useStore((s) => s.project.floors[0].walls);
  const level = useMemo(() => levelledTerrain(terrain, useStore.getState().project.floors[0]), [terrain, walls]);
  return (
    <>
      <Cameras terrain={level} />
      <Atmosphere />
      <Ground terrain={level} />
      <House terrain={level} />
      <Overlays terrain={level} />
      <Controller />
      <Effects />
    </>
  );
}

export function Scene() {
  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 1.75]} gl={{ preserveDrawingBuffer: true, antialias: true }}>
      <World />
    </Canvas>
  );
}
