/**
 * Kicking footballs in walk mode. Balls that are rolling live here and move
 * their meshes directly; once one stops, its new place is written into the
 * house, so it stays where it ended up.
 */
import * as THREE from 'three';
import { itemDef } from '../catalog/catalog';
import { BALL_R, kick, moving, roll, type Ball, type Box, type Pitch } from '../model/ball';
import { pointInPolygon } from '../model/geometry';
import { updateById } from '../model/lists';
import { sizeOf } from '../model/placement';
import { findRooms } from '../model/rooms';
import { groundHeight } from '../model/ground';
import { floorElevation, type Project, type Terrain, type Vec2 } from '../model/types';
import { onFloor, useStore } from '../store/store';

const BALLS = new Set(['football']);
const GOALS = new Set(['footballGoal', 'miniGoal']);

const rolling = new Map<string, { ball: Ball; floor: number }>();
const meshes = new Map<string, THREE.Object3D>();
const UP = new THREE.Vector3(0, 1, 0);

/** The ball's group in the scene, tagged by House.tsx for picking. */
function meshOf(scene: THREE.Scene, id: string) {
  let o = meshes.get(id);
  if (o?.parent) return o;
  o = undefined;
  scene.traverse((x) => {
    if (!o && x.userData.pick?.kind === 'item' && x.userData.pick.id === id) o = x;
  });
  if (o) meshes.set(id, o);
  return o;
}

function pitchOf(project: Project, floor: number, terrain: Terrain, self: string): Pitch {
  const f = project.floors[floor];
  const solids: Box[] = [];
  const goals: Box[] = [];
  for (const item of f.items) {
    if (item.id === self) continue;
    const def = itemDef(item.catalogId);
    if (!def) continue;
    const [w, , d] = sizeOf(item, def);
    if (GOALS.has(def.id)) goals.push({ x: item.x, y: item.y, rot: item.rot, hw: w / 2 - 0.04, hd: d / 2 });
    else if (def.solid && item.elevation < 0.5) solids.push({ x: item.x, y: item.y, rot: item.rot, hw: w / 2, hd: d / 2 });
  }
  return { walls: f.walls, openings: f.openings, solids, goals, bounds: floor === 0 ? terrain.size / 2 : undefined };
}

let cheer = 0;
function goal() {
  const s = useStore.getState();
  s.set({ message: 'GOAL!' });
  clearTimeout(cheer);
  cheer = window.setTimeout(() => useStore.getState().message === 'GOAL!' && useStore.getState().set({ message: '' }), 2500);
}

/**
 * One frame of play: kick any ball the walker runs into, roll the moving ones.
 * Returns whether anything is still moving.
 */
export function playBalls(dt: number, scene: THREE.Scene, terrain: Terrain, floor: number, walker: Vec2, velocity: Vec2): boolean {
  const { project } = useStore.getState();
  for (const item of project.floors[floor]?.items ?? []) {
    if (!BALLS.has(item.catalogId) || item.elevation > 0.3) continue;
    const live = rolling.get(item.id);
    const ball = live?.ball ?? { x: item.x, y: item.y, vx: 0, vy: 0 };
    if (kick(ball, walker, velocity) && !live) rolling.set(item.id, { ball, floor });
  }
  for (const [id, { ball, floor: at }] of rolling) {
    const item = project.floors[at]?.items.find((i) => i.id === id);
    if (!item) {
      rolling.delete(id);
      continue;
    }
    const before = { x: ball.x, y: ball.y };
    const pitch = pitchOf(project, at, terrain, id);
    // Small steps, so a fast ball cannot pass through a wall.
    const steps = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / 0.05));
    for (let i = 0; i < steps; i++) if (roll(ball, dt / steps, pitch)) goal();
    place(scene, project, at, id, item.rot, ball, before, terrain);
    if (!moving(ball)) settle(id, at, ball);
  }
  return rolling.size > 0;
}

function place(scene: THREE.Scene, project: Project, floor: number, id: string, rot: number, ball: Ball, before: Vec2, terrain: Terrain) {
  const group = meshOf(scene, id);
  if (!group) return;
  const outside = floor === 0 && !findRooms(project.floors[0].walls).some((r) => pointInPolygon(ball, r.polygon));
  group.position.set(ball.x, outside ? groundHeight(project, terrain, ball) - floorElevation(0) : 0, ball.y);
  // Roll the model round its centre, in the group's own turned frame.
  const model = group.children[0];
  const dx = ball.x - before.x;
  const dz = ball.y - before.y;
  const distance = Math.hypot(dx, dz);
  if (!model || distance < 1e-5) return;
  const axis = new THREE.Vector3(dz, 0, -dx).normalize().applyAxisAngle(UP, rot);
  model.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, distance / BALL_R));
  const centre = new THREE.Vector3(0, BALL_R, 0);
  model.position.copy(centre).sub(centre.clone().applyQuaternion(model.quaternion));
}

/** Write where a ball stopped into the house, without an undo step of its own. */
function settle(id: string, floor: number, ball: Ball) {
  rolling.delete(id);
  const x = Math.round(ball.x * 1000) / 1000;
  const y = Math.round(ball.y * 1000) / 1000;
  useStore.getState().mutate(onFloor(floor, (f) => ({ ...f, items: updateById(f.items, id, { x, y }) })));
}

/** Leaving walk mode: every ball stops where it is. */
export function stopBalls() {
  for (const [id, { ball, floor }] of rolling) settle(id, floor, ball);
}
