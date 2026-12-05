import { useEffect } from 'react';
import { quarterTurn } from '../model/stairs';
import { useGhost } from '../scene/ghost';
import { changeStair, duplicateSelection, remove, rotateSelection } from '../store/actions';
import { useStore } from '../store/store';

export function useShortcuts() {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const s = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.code === 'KeyZ') {
        e.preventDefault();
        return e.shiftKey ? s.redo() : s.undo();
      }
      if (mod && e.code === 'KeyY') {
        e.preventDefault();
        return s.redo();
      }
      if (mod && e.code === 'KeyD') {
        e.preventDefault();
        return duplicateSelection();
      }
      if (mod) return;
      if (e.code === 'Escape') {
        if (s.view === 'walk') return s.setView('orbit');
        s.setTool({ type: 'select' });
        s.select(null);
      }
      if (s.view === 'walk') return;
      if (e.code === 'KeyR') {
        const delta = (e.shiftKey ? -1 : 1) * (Math.PI / 12);
        if (s.selection) rotateSelection(delta * (s.selection.kind === 'roof' ? 6 : 1));
        else useGhost.setState((g) => ({ rotation: s.tool.type === 'stair' ? quarterTurn(g.rotation, Math.sign(delta)) : g.rotation + delta * 3 }));
      }
      if (e.code === 'KeyF') {
        if (s.selection?.kind === 'stair') changeStair(s.selection.id, (x) => ({ mirror: !x.mirror }));
        else if (s.tool.type === 'stair') useGhost.setState((g) => ({ stair: { ...g.stair, mirror: !g.stair.mirror } }));
      }
      if ((e.code === 'Delete' || e.code === 'Backspace') && s.selection) remove(s.selection);
      if (e.code === 'Digit1') s.setView('plan');
      if (e.code === 'Digit2') s.setView('orbit');
      if (e.code === 'Digit3') s.setView('walk');
      if (e.code === 'PageUp') s.setFloor(s.floorIndex + 1);
      if (e.code === 'PageDown') s.setFloor(s.floorIndex - 1);
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);
}
