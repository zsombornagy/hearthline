import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { levelledTerrain } from '../model/ground';
import { placeOf } from '../model/places';
import { useStore } from '../store/store';
import { Atmosphere, Effects } from './Atmosphere';
import { Cameras } from './Cameras';
import { Controller } from './pointer/Controller';
import { DevHandle } from './DevHandle';
import { Ground } from './Ground';
import { House } from './House';
import { Overlays } from './Overlays';
import { Pacer } from './Pacer';
import { Scenery } from './Scenery';
import { ScreenShow } from './ScreenShow';
import { Stats } from './Stats';

function World() {
  const stats = useStore((s) => s.stats);
  const terrain = useStore((s) => s.project.terrain);
  const walls = useStore((s) => s.project.floors[0].walls);
  const houseLevel = useStore((s) => s.project.houseLevel);
  const place = placeOf(useStore((s) => s.project.surroundings));
  const levelGround = useStore((s) => s.project.levelGround);
  // Everything in the scene measures heights from the house's ground level.
  const level = useMemo(
    () => levelledTerrain(terrain, useStore.getState().project.floors[0], houseLevel, levelGround),
    [terrain, walls, houseLevel, levelGround],
  );
  return (
    <>
      <Cameras terrain={level} />
      <Atmosphere />
      <Ground terrain={level} base={-houseLevel} place={place} />
      <Scenery place={place} terrain={level} base={-houseLevel} />
      <House terrain={level} />
      <Overlays terrain={level} />
      <Controller />
      <Effects />
      <ScreenShow />
      {stats && <Stats />}
      {import.meta.env.DEV && <DevHandle />}
    </>
  );
}

export function Scene() {
  const high = useStore((s) => s.quality === 'high');
  return (
    <Canvas frameloop="demand" shadows={{ type: THREE.PCFShadowMap }} dpr={high ? [1, 1.5] : 1} gl={{ antialias: true, powerPreference: 'default' }}>
      <Pacer />
      <World />
    </Canvas>
  );
}
