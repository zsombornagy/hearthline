/**
 * One model in many colours. Building and merging a model's geometry is the
 * slow part and takes the memory, and it is the same whatever the colour, so
 * it is done once per piece; another colour only swaps the materials. That
 * keeps dragging in the colour picker quick, as every shade is a new colour.
 */
import * as THREE from 'three';
import { mergeModel } from './merge';

export type Model = { id: string; build: (color: string) => THREE.Group };

export const meshesOf = (root: THREE.Object3D) => {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => void (o instanceof THREE.Mesh && list.push(o)));
  return list;
};

type Surface = THREE.Mesh['material'];
const surfaces = new Map<string, Surface[]>();
/** The materials of a model in this colour, in the order its meshes are built. */
function surfacesOf(def: Model, color: string) {
  const key = `${def.id}:${color}`;
  let list = surfaces.get(key);
  // The geometry built along the way is never drawn, so it is simply dropped.
  if (!list) surfaces.set(key, (list = meshesOf(def.build(color)).map((o) => o.material)));
  return list;
}

/** Makes merged models out of one kind of preparation, such as labelling the parts first. */
export function colouredModels(prepare: (meshes: THREE.Mesh[], def: Model) => void = () => {}) {
  const shapes = new Map<string, THREE.Group[]>();
  const from = (o: THREE.Mesh): number[] => o.userData.from;

  /** A fresh instance, sharing geometry with every other one of this piece. */
  return (def: Model, color: string): THREE.Group => {
    let known = shapes.get(def.id);
    if (!known) shapes.set(def.id, (known = []));
    const list = surfacesOf(def, color);
    // Meshes merged because they matched in one colour may differ in another; that takes a shape of its own.
    let shape = known.find((s) => meshesOf(s).every((o) => from(o).every((i) => list[i] === list[from(o)[0]])));
    if (!shape) {
      shape = def.build(color);
      const meshes = meshesOf(shape);
      meshes.forEach((o, i) => {
        o.material = list[i];
        o.userData.from = [i];
      });
      prepare(meshes, def);
      known.push(mergeModel(shape));
    }
    const model = shape.clone(true);
    for (const o of meshesOf(model)) o.material = list[from(o)[0]];
    return model;
  };
}
