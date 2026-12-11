import { MAX_FLOORS } from '../model/types';
import { useStore, type Tool } from '../store/store';
import { useWalkHint } from '../scene/walkControls';
import { keyFor, useKeymap } from './keymap';

/** What to do with each tool, naming the keys as they are currently bound. */
const hint = (tool: Tool['type']) => {
  const turn = `${keyFor('rotateLeft')} / ${keyFor('rotateRight')} turn`;
  const HINTS: Record<Tool['type'], string> = {
    select: 'Click to select, drag to move · Right-drag to orbit · Middle-drag or WASD to pan · Scroll to zoom',
    room: 'Drag out a rectangle · Alt turns snapping off',
    wall: 'Click to start, click again for each corner · Right-click or Esc to finish',
    opening: 'Point at a wall and click',
    item: `Click to place · ${turn} · Alt places freely · Esc to stop`,
    paint: 'Pick a finish, then click a floor or wall · Drag to floor several rooms',
    stair: `Click to place · ${turn} · ${keyFor('mirror')} mirrors · Red means it does not fit`,
    roof: 'Drag a rectangle, or use the automatic button',
    terrain: 'Drag on the ground to shape or surface it',
    delete: 'Click anything to remove it',
    dropper: 'Click a floor, wall or piece of furniture to copy it · Esc to cancel',
  };
  return HINTS[tool];
};

export function FloorBar() {
  const floors = useStore((s) => s.project.floors);
  const index = useStore((s) => s.floorIndex);
  const view = useStore((s) => s.view);
  const walkHint = useWalkHint((s) => s.hint);
  const tool = useStore((s) => s.tool.type);
  const message = useStore((s) => s.message);
  useKeymap((s) => s.overrides);
  const { setFloor, addFloor, removeTopFloor, set } = useStore.getState();
  return (
    <>
      {view !== 'walk' && (
        <div className="floors">
          <button onClick={addFloor} disabled={floors.length >= MAX_FLOORS} title="Add a floor">+</button>
          {floors.map((f, i) => <button key={f.id} className={i === index ? 'on' : ''} onClick={() => setFloor(i)}>{i === 0 ? 'G' : i}</button>).reverse()}
          <button onClick={() => window.confirm('Remove the top floor and everything on it?') && removeTopFloor()} disabled={floors.length < 2} title="Remove the top floor">−</button>
        </div>
      )}
      <div className="hint">{view === 'walk' ? (walkHint ? `${walkHint} · ` : '') + 'Click to look around · WASD to walk · Shift to run · Esc releases the mouse, Esc again to leave' : hint(tool)}</div>
      {message && (
        <div className="toast" role="alert">
          {message}
          <button onClick={() => set({ message: '' })}>Dismiss</button>
        </div>
      )}
    </>
  );
}
