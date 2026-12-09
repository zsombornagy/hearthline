/** Adding and removing whole storeys. */
import { createFloor, floorName } from './project';
import { outerWalls } from './rooms';
import { MAX_FLOORS, type Floor, type Project } from './types';

/** The floor above `index`, as it will be once something leads up to it: a new storey starts with the outer walls below. */
export function floorAbove(project: Project, index: number): Floor {
  const upper = project.floors[index + 1] ?? createFloor(index + 1);
  return upper.walls.length ? upper : { ...upper, walls: outerWalls(project.floors[index]) };
}

/** Put a storey on top. Roofs that sat on the old top floor move up with it. */
export function addStorey(project: Project, upper = floorAbove(project, project.floors.length - 1)): Project {
  const top = project.floors.length - 1;
  if (top + 1 >= MAX_FLOORS) return project;
  return {
    ...project,
    floors: [...project.floors, upper],
    roofs: project.roofs.map((r) => (r.floorIndex === top ? { ...r, floorIndex: top + 1 } : r)),
  };
}

/** Take the top storey off, with the stairs that led up to it. Roofs come down onto the new top. */
export function removeTopStorey(project: Project): Project {
  const n = project.floors.length;
  if (n < 2) return project;
  return {
    ...project,
    floors: project.floors.slice(0, -1).map((f, i) => ({ ...f, name: floorName(i), stairs: i === n - 2 ? [] : f.stairs })),
    roofs: project.roofs.map((r) => ({ ...r, floorIndex: Math.min(r.floorIndex, n - 2) })),
  };
}

/** Put `floor` at `index`, adding it as a new storey if it is the one above the top. */
export function setFloor(project: Project, index: number, floor: Floor): Project {
  if (index === project.floors.length) return addStorey(project, floor);
  return { ...project, floors: project.floors.map((f, i) => (i === index ? floor : f)) };
}
