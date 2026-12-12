import { create } from 'zustand';
import type { Placement } from '../model/placement';
import type { ItemLook, Stair, Vec2, Wall } from '../model/types';

export type Ghost =
  | { type: 'segment'; a: Vec2; b: Vec2 }
  | { type: 'cursor'; at: Vec2 }
  | { type: 'rect'; a: Vec2; b: Vec2 }
  | { type: 'item'; catalogId: string; variant: number; look?: ItemLook; placement: Placement }
  | { type: 'opening'; wall: Wall; offset: number; style: string }
  | { type: 'stair'; stair: Stair; problem: string | null }
  | { type: 'area'; polygon: Vec2[] }
  | { type: 'brush'; at: Vec2; radius: number };

/** Choices for the next staircase. */
export type StairDraft = Required<Pick<Stair, 'shape' | 'mirror' | 'treads' | 'guard' | 'width'>>;

export const useGhost = create<{ ghost: Ghost | null; rotation: number; stair: StairDraft }>(() => ({
  ghost: null,
  rotation: 0,
  stair: { shape: 'straight', mirror: false, treads: 'closed', guard: 'posts', width: 1 },
}));
export const showGhost = (ghost: Ghost | null) => useGhost.setState({ ghost });
