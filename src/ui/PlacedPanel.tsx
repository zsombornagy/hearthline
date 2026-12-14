import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { GRABBABLE, PANEL_SIZE, placeAt, shownPlace, usePanelPlace } from './panelPlace';

type Grab = 'move' | 'left' | 'right';

/** The Inspector's width in the stylesheet, before it is resized. */
const PANEL_WIDTH = 280;

/**
 * The Inspector's frame: dragged by the grip along its top, resized from
 * either bottom corner, and put back where it started by double-clicking the
 * grip. The content scrolls inside, so the grip and corners stay in view.
 */
export function PlacedPanel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const place = usePanelPlace((s) => s.place);
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);

  // Kept inside the stage when the window gets smaller.
  useEffect(() => {
    const parent = ref.current?.offsetParent as HTMLElement | null;
    if (!parent) return;
    const measure = () => setStage({ w: parent.clientWidth, h: parent.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(parent);
    return () => watcher.disconnect();
  }, []);

  const style: CSSProperties = {};
  if (stage) {
    const shown = shownPlace(place, stage, PANEL_WIDTH);
    if (shown.left !== undefined) Object.assign(style, { left: shown.left, top: shown.top, right: 'auto', bottom: 'auto' });
    if (shown.w !== undefined) style.width = shown.w;
    if (shown.h !== undefined) style.height = shown.h;
    if (shown.top !== undefined || shown.h !== undefined) style.maxHeight = stage.h - (shown.top ?? ref.current?.offsetTop ?? 12) - 12;
  }

  const grab = (how: Grab) => (e: ReactPointerEvent<HTMLElement>) => {
    const el = ref.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (e.button !== 0 || !el || !parent) return;
    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const start = { px: e.clientX, py: e.clientY, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    const area = { w: parent.clientWidth, h: parent.clientHeight };
    const { set, save } = usePanelPlace.getState();
    const { w: savedW, h: savedH } = usePanelPlace.getState().place;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.px;
      const dy = ev.clientY - start.py;
      if (how === 'move') {
        // Kept where it can be grabbed again.
        const left = Math.min(Math.max(start.x + dx, GRABBABLE - start.w), area.w - GRABBABLE);
        const top = Math.min(Math.max(start.y + dy, 0), area.h - GRABBABLE);
        set(placeAt(left, top, start.w, area, { ...(savedW ? { w: savedW } : {}), ...(savedH ? { h: savedH } : {}) }));
        return;
      }
      const w = Math.min(Math.max(how === 'left' ? start.w - dx : start.w + dx, PANEL_SIZE.minW), PANEL_SIZE.maxW, area.w - 24);
      const h = Math.min(Math.max(PANEL_SIZE.minH, start.h + dy), area.h - start.y - 12);
      // Widening from the left corner moves the left edge; the right edge stays.
      set(placeAt(how === 'left' ? start.x + start.w - w : start.x, start.y, w, area, { w, h }));
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      save();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  return (
    <aside className="panel right placed" ref={ref} style={style}>
      <div className="grip" title="Drag to move · double-click to put back" onPointerDown={grab('move')} onDoubleClick={() => usePanelPlace.getState().reset()} />
      <div className="body">{children}</div>
      <div className="corner left" title="Drag to resize" onPointerDown={grab('left')} />
      <div className="corner right" title="Drag to resize" onPointerDown={grab('right')} />
    </aside>
  );
}
