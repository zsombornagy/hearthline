/** What the active tool would do at the pointer, shown as a ghost before the click. */
import { itemDef } from '../../catalog/catalog';
import { snap } from '../../model/geometry';
import { openingStyle } from '../../model/openings';
import { placeItem } from '../../model/placement';
import { snapWallPoint } from '../../model/snapping';
import { quarterTurn, snapStair, stairProblem } from '../../model/stairs';
import { floorAbove } from '../../model/storeys';
import { WALL_HEIGHT, type Stair, type Vec2 } from '../../model/types';
import { fitOpening, nearestWall } from '../../model/walls';
import { useStore } from '../../store/store';
import { showGhost, useGhost, type Ghost } from '../ghost';
import { activeFloor, type Picker } from './picking';

/** Placement ignores the grid when snapping is off, or while Alt is held with snapping on. */
export const unsnapped = (e: { altKey: boolean }) => e.altKey === useStore.getState().snapping;

/** Where a wall or room corner goes: snapped to wall ends, the grid and straight lines unless free. */
export const cornerPoint = (raw: Vec2, from: Vec2 | null, free: boolean): Vec2 => (free ? raw : snapWallPoint(activeFloor().walls, raw, from));

/** The ghost for the active tool, given where a drawing started (if it has). */
export function previewAt(picker: Picker, start: Vec2 | null, free: boolean): Ghost | null {
  const s = useStore.getState();
  const tool = s.tool;
  const raw = picker.planPoint();
  if (!raw) return null;
  const floor = activeFloor();
  switch (tool.type) {
    case 'wall': {
      const p = cornerPoint(raw, start, free);
      return start ? { type: 'segment', a: start, b: p } : { type: 'cursor', at: p };
    }
    case 'room':
    case 'roof': {
      const p = cornerPoint(raw, null, free);
      return start ? { type: 'rect', a: start, b: p } : { type: 'cursor', at: p };
    }
    case 'item': {
      const def = itemDef(tool.catalogId);
      if (!def) return null;
      const at = def.mount === 'wall' ? (picker.wallPoint() ?? raw) : raw;
      const placement = placeItem(floor, def, itemDef, at, useGhost.getState().rotation, { free, ceiling: WALL_HEIGHT });
      return placement && { type: 'item', catalogId: def.id, variant: tool.variant, look: tool.look, placement };
    }
    case 'opening': {
      const style = openingStyle(tool.style);
      const near = nearestWall(floor.walls, picker.wallPoint() ?? raw, 0.7);
      const offset = near && fitOpening(floor, near.wall, free ? near.offset : snap(near.offset, 0.1), style.width);
      return near && offset != null ? { type: 'opening', wall: near.wall, offset, style: style.id } : null;
    }
    case 'stair': {
      const { rotation, stair: draft } = useGhost.getState();
      let stair: Stair = { ...draft, id: 'ghost', x: snap(raw.x, 0.1), y: snap(raw.y, 0.1), rot: quarterTurn(rotation, 0), material: 'oak' };
      if (!free) stair = snapStair(floor, stair);
      return { type: 'stair', stair, problem: stairProblem(floor, floorAbove(s.project, s.floorIndex), stair) };
    }
    case 'paint': {
      const room = tool.target === 'floor' && picker.room();
      return room ? { type: 'area', polygon: room.polygon } : null;
    }
    case 'terrain':
      return { type: 'brush', at: raw, radius: s.brush.radius };
    default:
      return null;
  }
}

export const showPreview = (picker: Picker, start: Vec2 | null, free: boolean) => showGhost(previewAt(picker, start, free));
