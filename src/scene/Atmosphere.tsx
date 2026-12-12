import { Environment, Lightformer, Sky } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { itemDef } from '../catalog/catalog';
import { getManifest } from '../materials/materials';
import { rotate } from '../model/geometry';
import { placeOf } from '../model/places';
import { floorElevation } from '../model/types';
import { useStore } from '../store/store';

export function sunFor(hour: number) {
  const day = ((hour - 6) / 13) * Math.PI;
  const altitude = Math.sin(day);
  const direction = new THREE.Vector3(Math.cos(day) * 0.9, Math.max(altitude, -0.3), 0.35 + 0.3 * altitude).normalize();
  const daylight = THREE.MathUtils.smoothstep(altitude, -0.12, 0.35);
  const color = new THREE.Color('#ff9d5c').lerp(new THREE.Color('#fff4e5'), THREE.MathUtils.smoothstep(altitude, 0, 0.5));
  return { direction, daylight, color };
}

/**
 * Memoised: the scene around it re-renders on every change to the house, and
 * each re-render made the environment map draw its six faces and blur them again.
 */
export const Atmosphere = memo(function Atmosphere() {
  const hour = useStore((s) => s.project.timeOfDay);
  const [hazeFrom, hazeTo] = placeOf(useStore((s) => s.project.surroundings)).haze ?? [90, 320];
  const plan = useStore((s) => s.view === 'plan');
  const { direction, daylight, color } = sunFor(hour);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.environmentIntensity = 0.12 + 0.55 * daylight;
  }, [scene, daylight]);
  const hdri = getManifest().hdri;
  const sunPosition = useMemo(() => direction.clone().multiplyScalar(60), [direction.x, direction.y, direction.z]);
  return (
    <>
      <color attach="background" args={[new THREE.Color('#0b1222').lerp(new THREE.Color('#a9c4dc'), daylight)]} />
      <fog attach="fog" args={[new THREE.Color('#0b1222').lerp(new THREE.Color('#c3d3df'), daylight), hazeFrom, hazeTo]} />
      {!plan && daylight > 0.05 && <Sky distance={4500} sunPosition={sunPosition} turbidity={4} rayleigh={1.2} mieCoefficient={0.004} mieDirectionalG={0.85} />}
      <directionalLight
        position={sunPosition}
        color={color}
        intensity={3 * daylight}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.025}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-far={140}
      />
      <hemisphereLight args={['#cfe0ff', '#7a6a52', 0.18 + 0.4 * daylight]} />
      {/* Moonlight keeps the garden readable at night. */}
      <directionalLight position={[-20, 30, -10]} color="#8ca6d9" intensity={0.35 * (1 - daylight)} />
      {hdri ? (
        <Environment files={`assets/${hdri}`} />
      ) : (
        <Environment frames={1} resolution={128}>
          <color attach="background" args={['#8d8a84']} />
          <Lightformer intensity={2.2} color="#dcebff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
          <Lightformer intensity={1.4} color="#fff0d8" position={[6, 2, 3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer intensity={0.8} color="#e8f0ff" position={[-6, 2, -2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer intensity={0.5} color="#7c6c52" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
        </Environment>
      )}
      <ItemLights night={1 - daylight} />
    </>
  );
});

/**
 * Every point light costs on every pixel, so the count is capped. It is the
 * same in both qualities: three.js builds the number of lights into every
 * shader, so changing it recompiles every material and freezes the page for
 * seconds.
 */
const MAX_LIGHTS = 8;

function ItemLights({ night }: { night: number }) {
  const floors = useStore((s) => s.project.floors);
  const active = useStore((s) => s.floorIndex);
  const all = useStore((s) => s.view === 'walk' || s.exterior);
  const max = MAX_LIGHTS;
  const lights = floors
    .flatMap((f, index) => (all || index <= active ? f.items.map((item) => ({ item, index, def: itemDef(item.catalogId) })) : []))
    .filter((l) => l.def?.light)
    .sort((a, b) => Math.abs(a.index - active) - Math.abs(b.index - active))
    .slice(0, max);
  // A fixed number of lights avoids shader recompiles while editing.
  return (
    <>
      {Array.from({ length: max }, (_, i) => {
        const l = lights[i];
        if (!l) return <pointLight key={i} intensity={0} />;
        const spec = l.def!.light!;
        const offset = rotate({ x: spec.x ?? 0, y: spec.z ?? 0 }, l.item.rot);
        return <pointLight key={i} position={[l.item.x + offset.x, floorElevation(l.index) + l.item.elevation + spec.y, l.item.y + offset.y]} color={spec.color} intensity={spec.intensity * (0.25 + 0.9 * night)} distance={spec.distance} decay={1.7} />;
      })}
    </>
  );
}

export function Effects() {
  const high = useStore((s) => s.quality === 'high' && s.view !== 'plan');
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
  }, [gl, high]);
  if (!high) return null;
  return (
    <EffectComposer multisampling={0}>
      <N8AO aoRadius={0.7} intensity={2.4} distanceFalloff={0.8} halfRes />
      <Bloom mipmapBlur intensity={0.45} luminanceThreshold={1.05} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
