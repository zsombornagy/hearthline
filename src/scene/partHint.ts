import { create } from 'zustand';
import { wake } from './render';

/** The furniture part pointed at in the Parts list, lit up on the piece itself. */
export const usePartHint = create<{ item: string | null; part: string | null }>(() => ({ item: null, part: null }));
usePartHint.subscribe(() => wake(100));
