/** Development builds expose the store and renderer for scripted screenshots. */
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { CATALOG } from '../catalog/catalog';
import { useStore } from '../store/store';
import { wake } from './render';

export function DevHandle() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    (window as any).__hl = { store: useStore, three: get, wake, catalog: CATALOG };
  }, [get]);
  return null;
}
