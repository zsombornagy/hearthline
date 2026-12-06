import type { Tool } from '../store/store';

export const TOOLS: { type: Tool['type']; name: string; action: string; make: Tool }[] = [
  { type: 'select', name: 'Select', action: 'toolSelect', make: { type: 'select' } },
  { type: 'room', name: 'Room', action: 'toolRoom', make: { type: 'room' } },
  { type: 'wall', name: 'Wall', action: 'toolWall', make: { type: 'wall' } },
  { type: 'opening', name: 'Doors', action: 'toolDoor', make: { type: 'opening', style: 'interior' } },
  { type: 'paint', name: 'Paint', action: 'toolPaint', make: { type: 'paint', material: 'oak', target: 'floor' } },
  { type: 'item', name: 'Furnish', action: 'toolFurnish', make: { type: 'item', catalogId: 'sofa', variant: 0 } },
  { type: 'stair', name: 'Stairs', action: 'toolStairs', make: { type: 'stair' } },
  { type: 'roof', name: 'Roof', action: 'toolRoof', make: { type: 'roof' } },
  { type: 'terrain', name: 'Garden', action: 'toolGarden', make: { type: 'terrain' } },
  { type: 'delete', name: 'Delete', action: 'toolDemolish', make: { type: 'delete' } },
];
