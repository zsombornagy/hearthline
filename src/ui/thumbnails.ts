/** Renders catalogue pictures from the models themselves. */
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { instantiate, type ItemDef } from '../catalog/catalog';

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

function render(def: ItemDef, variant: number) {
  studio ??= setup();
  const { renderer, scene, camera } = studio;
  const object = instantiate(def, variant);
  scene.add(object);
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.92;
  camera.position.set(0.55, 0.42, 0.75).normalize().multiplyScalar(distance).add(sphere.center);
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  scene.remove(object);
  return renderer.domElement.toDataURL();
}

export function useThumbnails(defs: ItemDef[]) {
  const [, setCount] = useState(0);
  const key = defs.map((d) => d.id).join();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const queue = defs.filter((d) => !cache.has(d.id));
    const next = () => {
      const def = queue.shift();
      if (!def) return;
      try {
        cache.set(def.id, render(def, 0));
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
