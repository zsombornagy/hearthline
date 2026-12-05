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
}

const door = (id: string, name: string, width: number, frame: OpeningStyle['frame'], extra: Partial<OpeningStyle> = {}): OpeningStyle => ({ id, name, kind: 'door', width, height: 2.15, sill: 0, frame, columns: 1, rows: 1, ...extra });
const win = (id: string, name: string, width: number, height: number, sill: number, frame: OpeningStyle['frame'], columns: number, rows = 1): OpeningStyle => ({ id, name, kind: 'window', width, height, sill, frame, columns, rows });

export const OPENING_STYLES: OpeningStyle[] = [
  door('interior', 'Interior door', 0.95, 'white'),
  door('oakDoor', 'Oak door', 0.95, 'wood'),
  door('front', 'Front door', 1.1, 'black'),
  door('french', 'French doors', 1.7, 'white', { double: true, glazed: true }),
  door('patio', 'Patio doors', 2.2, 'black', { double: true, glazed: true }),
  door('archway', 'Open archway', 1.5, 'white', { height: 2.3 }),
  win('casement', 'Casement', 1.2, 1.25, 0.9, 'white', 2),
  win('sash', 'Sash', 0.9, 1.45, 0.8, 'white', 2, 2),
  win('picture', 'Picture window', 2.2, 1.55, 0.65, 'black', 3),
  win('tall', 'Floor to ceiling', 1.4, 2.35, 0.1, 'black', 2),
  win('small', 'Small window', 0.6, 0.6, 1.5, 'wood', 1),
];

export const openingStyle = (id: string) => OPENING_STYLES.find((s) => s.id === id) ?? OPENING_STYLES[0];
