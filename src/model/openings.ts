import type { OpeningKind } from './types';

export interface OpeningStyle {
  id: string;
  name: string;
  kind: OpeningKind;
  width: number;
  height: number;
  sill: number;
  frame: 'white' | 'wood' | 'black';
  columns: number;
  rows: number;
  double?: boolean;
  glazed?: boolean;
  /** How a door leaf looks and moves; panelled and swinging by default. */
  leaf?: 'flush' | 'halfGlazed' | 'stable' | 'barn' | 'pocket' | 'slidingGlass' | 'garage';
  /** Opening outline; the wall is cut square and filled in round the shape. */
  shape?: 'arch' | 'round';
  frosted?: boolean;
  louvre?: boolean;
}

const door = (id: string, name: string, width: number, frame: OpeningStyle['frame'], extra: Partial<OpeningStyle> = {}): OpeningStyle => ({ id, name, kind: 'door', width, height: 2.15, sill: 0, frame, columns: 1, rows: 1, ...extra });
const win = (id: string, name: string, width: number, height: number, sill: number, frame: OpeningStyle['frame'], columns: number, rows = 1, extra: Partial<OpeningStyle> = {}): OpeningStyle => ({ id, name, kind: 'window', width, height, sill, frame, columns, rows, ...extra });

export const OPENING_STYLES: OpeningStyle[] = [
  door('interior', 'Interior door', 0.95, 'white'),
  door('oakDoor', 'Oak door', 0.95, 'wood'),
  door('front', 'Front door', 1.1, 'black'),
  door('french', 'French doors', 1.7, 'white', { double: true, glazed: true }),
  door('patio', 'Patio doors', 2.2, 'black', { double: true, glazed: true }),
  door('archway', 'Open archway', 1.5, 'white', { height: 2.3 }),
  door('glazedDoor', 'Glazed door', 0.95, 'black', { glazed: true }),
  door('cottage', 'Half-glazed door', 0.95, 'white', { leaf: 'halfGlazed' }),
  door('flush', 'Flush door', 0.9, 'white', { leaf: 'flush' }),
  door('stable', 'Stable door', 1.0, 'wood', { leaf: 'stable' }),
  door('archedDoor', 'Arched door', 1.1, 'wood', { height: 2.55, shape: 'arch' }),
  door('barn', 'Sliding barn door', 1.0, 'wood', { leaf: 'barn' }),
  door('pocket', 'Pocket door', 0.9, 'white', { leaf: 'pocket' }),
  door('slidingGlass', 'Sliding glass doors', 2.4, 'black', { leaf: 'slidingGlass' }),
  door('garage', 'Garage door', 2.5, 'white', { height: 2.2, leaf: 'garage' }),
  win('casement', 'Casement', 1.2, 1.25, 0.9, 'white', 2),
  win('sash', 'Sash', 0.9, 1.45, 0.8, 'white', 2, 2),
  win('picture', 'Picture window', 2.2, 1.55, 0.65, 'black', 3),
  win('tall', 'Floor to ceiling', 1.4, 2.35, 0.1, 'black', 2),
  win('small', 'Small window', 0.6, 0.6, 1.5, 'wood', 1),
  win('triple', 'Triple casement', 1.8, 1.25, 0.9, 'white', 3),
  win('georgian', 'Cottage window', 1.0, 1.25, 0.9, 'wood', 2, 3),
  win('ribbon', 'Ribbon window', 2.4, 0.5, 1.6, 'black', 4),
  win('arched', 'Arched window', 1.0, 1.7, 0.8, 'white', 2, 1, { shape: 'arch' }),
  win('round', 'Round window', 0.8, 0.8, 1.35, 'white', 1, 1, { shape: 'round' }),
  win('frosted', 'Frosted window', 0.6, 0.9, 1.2, 'white', 1, 1, { frosted: true }),
  win('louvre', 'Louvre window', 0.8, 1.0, 1.1, 'wood', 1, 1, { louvre: true }),
];

export const openingStyle = (id: string) => OPENING_STYLES.find((s) => s.id === id) ?? OPENING_STYLES[0];
