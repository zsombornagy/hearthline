import { beforeEach, describe, expect, it } from 'vitest';
import { v } from '../model/geometry';
import { addRectangleRoom } from '../model/edits';
import { createFloor, createProject } from '../model/project';
import { findRooms, paintRoom, roomFloorMaterial } from '../model/rooms';
import { MAX_FLOORS } from '../model/types';
import { drawWall } from '../model/edits';
import { changeStair, copySelection, cycleVariant, duplicateSelection, nudgeElevation, pasteClipboard, pickVariant, remove, rotateSelection } from './actions';
import { useStore } from './store';

const s = () => useStore.getState();
const floor = () => s().project.floors[s().floorIndex];

beforeEach(() => {
  s().replace({ ...createProject(), floors: [addRectangleRoom(createFloor(0), v(0, 0), v(6, 5))] });
  s().set({ message: '' });
});

describe('history', () => {
  it('undoes and redoes committed changes', () => {
    s().commit((p) => ({ ...p, timeOfDay: 9 }));
    s().commit((p) => ({ ...p, timeOfDay: 10 }));
    s().undo();
    expect(s().project.timeOfDay).toBe(9);
    s().undo();
    expect(s().project.timeOfDay).toBe(14);
    s().undo();
    expect(s().project.timeOfDay).toBe(14);
    s().redo();
    expect(s().project.timeOfDay).toBe(9);
    s().commit((p) => ({ ...p, timeOfDay: 11 }));
    expect(s().future).toEqual([]);
  });

  it('records nothing for a change that changes nothing', () => {
    s().commit((p) => p);
    expect(s().past).toEqual([]);
  });

  it('makes a drag one step: a checkpoint, then live changes', () => {
    s().checkpoint();
    for (const t of [10, 11, 12]) s().mutate((p) => ({ ...p, timeOfDay: t }));
    s().undo();
    expect(s().project.timeOfDay).toBe(14);
  });

  it('keeps the last 80 steps', () => {
    for (let i = 0; i < 100; i++) s().commit((p) => ({ ...p, timeOfDay: i }));
    expect(s().past).toHaveLength(80);
  });

  it('starts each house with its own history', () => {
    s().commit((p) => ({ ...p, timeOfDay: 9 }));
    s().replace(createProject());
    expect(s().past).toEqual([]);
    expect(s().floorIndex).toBe(0);
  });
});

describe('floors', () => {
  it('adds storeys up to the limit and goes to the new one', () => {
    for (let i = 0; i < 6; i++) s().addFloor();
    expect(s().project.floors).toHaveLength(MAX_FLOORS);
    expect(s().floorIndex).toBe(MAX_FLOORS - 1);
  });

  it('removes the top storey and steps down when on it', () => {
    s().addFloor();
    s().removeTopFloor();
    expect(s().project.floors).toHaveLength(1);
    expect(s().floorIndex).toBe(0);
    s().removeTopFloor();
    expect(s().project.floors).toHaveLength(1);
  });

  it('keeps the floor index in range when undo removes a storey', () => {
    s().addFloor();
    s().undo();
    expect(s().floorIndex).toBe(0);
  });

  it('keeps a room\'s finish when a wall splits it', () => {
    const room = findRooms(floor().walls)[0];
    s().commitFloor((f) => paintRoom(f, room, 'marble'));
    s().commitFloor((f) => drawWall(f, v(3, 0), v(3, 5)));
    const rooms = findRooms(floor().walls);
    expect(rooms).toHaveLength(2);
    expect(rooms.map((r) => roomFloorMaterial(floor(), r))).toEqual(['marble', 'marble']);
  });
});

describe('tools and views', () => {
  it('clears the selection when switching to a building tool and leaves walk view', () => {
    s().select({ kind: 'wall', id: floor().walls[0].id });
    s().setView('walk');
    s().setTool({ type: 'wall' });
    expect(s().selection).toBeNull();
    expect(s().view).toBe('orbit');
    expect(s().exterior).toBe(false);
  });
});

describe('editing the selection', () => {
  const addSofa = () => {
    s().commitFloor((f) => ({ ...f, items: [...f.items, { id: 'sofa1', catalogId: 'sofa', x: 2, y: 2, rot: 0, elevation: 0, variant: 0 }] }));
    s().select({ kind: 'item', id: 'sofa1' });
  };
  const sofa = () => floor().items.find((i) => i.id === 'sofa1')!;

  it('duplicates, turns and deletes furniture', () => {
    addSofa();
    duplicateSelection();
    expect(floor().items).toHaveLength(2);
    expect(s().selection?.id).not.toBe('sofa1');
    s().select({ kind: 'item', id: 'sofa1' });
    rotateSelection(Math.PI / 4);
    expect(sofa().rot).toBeCloseTo(Math.PI / 4);
    remove({ kind: 'item', id: 'sofa1' });
    expect(floor().items).toHaveLength(1);
    expect(s().selection).toBeNull();
  });

  it('raises furniture in steps, within limits', () => {
    addSofa();
    nudgeElevation(0.05);
    nudgeElevation(0.05);
    expect(sofa().elevation).toBeCloseTo(0.1);
    nudgeElevation(-1);
    expect(sofa().elevation).toBe(0);
  });

  it('cycles colours both ways round', () => {
    addSofa();
    cycleVariant(-1);
    expect(sofa().variant).toBe(5);
    cycleVariant(1);
    expect(sofa().variant).toBe(0);
  });

  it('cuts a piece and pastes it as the next one to place', () => {
    addSofa();
    copySelection(true);
    expect(floor().items).toEqual([]);
    pasteClipboard();
    expect(s().tool).toEqual({ type: 'item', catalogId: 'sofa', variant: 0 });
  });

  it('keeps the colours of the parts of a copied piece when another ready-made colour is picked', () => {
    const parts = { 'wood-main': { color: '#ff0000' } };
    s().setTool({ type: 'item', catalogId: 'sofa', variant: 0, look: { color: '#123456', parts } });
    pickVariant(2);
    expect(s().tool).toEqual({ type: 'item', catalogId: 'sofa', variant: 2, look: { color: undefined, parts } });
  });

  it('asks for furniture to be selected before copying', () => {
    copySelection();
    expect(s().message).toMatch(/Select a piece of furniture/);
  });

  it('swaps a door\'s hinge side', () => {
    const wall = floor().walls[0];
    s().commitFloor((f) => ({ ...f, openings: [{ id: 'd', wallId: wall.id, kind: 'door', style: 'interior', offset: 1.5, width: 0.9, height: 2.1, sill: 0, flip: false }] }));
    s().select({ kind: 'opening', id: 'd' });
    rotateSelection(0);
    expect(floor().openings[0].flip).toBe(true);
    // Removing a wall takes its openings with it.
    remove({ kind: 'wall', id: wall.id });
    expect(floor().openings).toEqual([]);
  });

  it('refuses a stair change that would stop it fitting', () => {
    s().commitFloor((f) => ({ ...f, stairs: [{ id: 'st', x: 3, y: 2.5, rot: 0, width: 1, material: 'oak', shape: 'u' }] }));
    changeStair('st', () => ({ width: 1.8 }));
    expect(floor().stairs[0].width).toBe(1);
    expect(s().message).toMatch(/^Not changed\. /);
    changeStair('st', () => ({ material: 'marble' }));
    expect(floor().stairs[0].material).toBe('marble');
    expect(s().message).toBe('');
  });
});
