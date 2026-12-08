import { openingStyle } from '../model/openings';
import type { Tool } from '../store/store';

export interface ToolButton {
  /** Unique per button; doors and windows share the opening tool. */
  id: string;
  type: Tool['type'];
  name: string;
  action: string;
  make: Tool;
}

/** Is this button the one for the current tool? */
export const isActive = (b: ToolButton, t: Tool) =>
  b.type === t.type && (t.type !== 'opening' || b.make.type !== 'opening' || openingStyle(t.style).kind === openingStyle(b.make.style).kind);

export const toolButton = (t: Tool) => TOOLS.find((b) => isActive(b, t));

export const TOOLS: ToolButton[] = [
  { id: 'select', type: 'select', name: 'Select', action: 'toolSelect', make: { type: 'select' } },
  { id: 'room', type: 'room', name: 'Room', action: 'toolRoom', make: { type: 'room' } },
  { id: 'wall', type: 'wall', name: 'Wall', action: 'toolWall', make: { type: 'wall' } },
  { id: 'door', type: 'opening', name: 'Doors', action: 'toolDoor', make: { type: 'opening', style: 'interior' } },
  { id: 'window', type: 'opening', name: 'Windows', action: 'toolWindow', make: { type: 'opening', style: 'casement' } },
  { id: 'paint', type: 'paint', name: 'Paint', action: 'toolPaint', make: { type: 'paint', material: 'oak', target: 'floor' } },
  { id: 'item', type: 'item', name: 'Furnish', action: 'toolFurnish', make: { type: 'item', catalogId: 'sofa', variant: 0 } },
  { id: 'stair', type: 'stair', name: 'Stairs', action: 'toolStairs', make: { type: 'stair' } },
  { id: 'roof', type: 'roof', name: 'Roof', action: 'toolRoof', make: { type: 'roof' } },
  { id: 'terrain', type: 'terrain', name: 'Garden', action: 'toolGarden', make: { type: 'terrain' } },
  { id: 'delete', type: 'delete', name: 'Delete', action: 'toolDemolish', make: { type: 'delete' } },
];
