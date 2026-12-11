/** Renders pictures for the panels from the models themselves: furniture, doors and windows. */
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { instantiate, type ItemDef } from '../catalog/catalog';
import type { OpeningStyle } from '../model/openings';
import { buildOpening } from '../scene/builders';

const cache = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

function setup() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(160, 128);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const sun = new THREE.DirectionalLight('#fff4e5', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  return { renderer, scene, camera: new THREE.PerspectiveCamera(28, 160 / 128, 0.05, 100) };
}

/** Something to picture: a cache key, how to build it, and where to look from. */
interface Subject {
  id: string;
  build: () => THREE.Object3D;
  view: [number, number, number];
}

/** Furniture is seen from above and to one side. */
const FURNITURE_VIEW: [number, number, number] = [0.55, 0.42, 0.75];
/** Doors and windows nearly face on, so their shape reads. */
const OPENING_VIEW: [number, number, number] = [0.3, 0.12, 1];

function render({ build, view }: Subject) {
  studio ??= setup();
  const { renderer, scene, camera } = studio;
  const object = build();
  scene.add(object);
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.92;
  camera.position.set(...view).normalize().multiplyScalar(distance).add(sphere.center);
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  scene.remove(object);
  object.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
  return renderer.domElement.toDataURL();
}

/** Pictures of catalogue pieces, drawn a few at a time; returns a lookup by id. */
export const useThumbnails = (defs: ItemDef[]) =>
  usePictures(defs.map((def) => ({ id: def.id, build: () => instantiate(def, 0), view: FURNITURE_VIEW })));

/** Pictures of door and window styles at their usual size, in a 20 cm wall. */
export const useOpeningThumbnails = (styles: OpeningStyle[]) =>
  usePictures(
    styles.map((style) => ({
      id: `opening:${style.id}`,
      build: () =>
        buildOpening({ id: style.id, wallId: '', kind: style.kind, style: style.id, offset: 0, width: style.width, height: style.height, sill: style.sill, flip: false }, 0.2),
      view: OPENING_VIEW,
    })),
  );

function usePictures(subjects: Subject[]) {
  const [, setCount] = useState(0);
  const key = subjects.map((d) => d.id).join();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const queue = subjects.filter((d) => !cache.has(d.id));
    const next = () => {
      const subject = queue.shift();
      if (!subject) return;
      try {
        cache.set(subject.id, render(subject));
        setCount((c) => c + 1);
        timer = setTimeout(next, 16);
      } catch {
        // Without a second WebGL context the cards just show names.
      }
    };
    timer = setTimeout(next, 30);
    return () => clearTimeout(timer);
  }, [key]);
  return (id: string) => cache.get(id);
}
