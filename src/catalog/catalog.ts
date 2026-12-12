import type * as THREE from 'three';
import type { Footprint, Mount } from '../model/placement';
import type { SeatSpec } from '../model/seats';
import type { ItemLook } from '../model/types';
import { mergeModel } from './merge';
import { dressedModel } from './parts';
import { builders } from './builders';

export interface ItemDef extends Footprint {
  id: string;
  name: string;
  category: string;
  variants: string[];
  /** A point light: y above the item's base, x and z (optional) off its centre. */
  light?: { y: number; x?: number; z?: number; color: string; intensity: number; distance: number };
  /** Blocks the walking camera. */
  solid: boolean;
  /** Depth of an in-ground pool, which cuts the ground and the ground-floor slab. */
  pool?: number;
  /** Can be walked on: the height of its top above where it stands. */
  walkable?: number;
  /** Can be sat or lain on in walk mode. */
  seat?: Seat;
  /** Width and depth can be changed, as for rugs. */
  resizable?: boolean;
  build: (color: string) => THREE.Group;
}

/** How far a piece may be sunk below where it stands: decks can go into the ground until their top is just above it. */
export const lowestElevation = (def: ItemDef) => (def.mount === 'floor' && def.walkable ? -Math.max(0, def.walkable - 0.03) : 0);

/** Where you sit or lie in walk mode; see model/seats.ts. */
export type Seat = SeatSpec;

const WOODS = ['#a87f55', '#4a3526', '#d4bd98', '#26262a'];
const FABRICS = ['#8d9aa0', '#b98d6a', '#5f6e58', '#3d4b63', '#d8d0c2', '#8c4a3c'];
const CABINETS = ['#e9e6de', '#44564c', '#2f3d4f', '#b9a58a'];
const METALS = ['#27292c', '#c9a25e', '#c8cbce'];
const CERAMICS = ['#e9e4da', '#b86a4c', '#3f5a66', '#2c2d30'];
const WHITES = ['#f4f3ef', '#d9d4c8', '#4a4d52'];
const GREENS = ['#46702c', '#6b8a35', '#8a5a2a'];

type Extra = Partial<Pick<ItemDef, 'mount' | 'height' | 'surface' | 'light' | 'solid' | 'pool' | 'walkable' | 'seat' | 'resizable'>>;
const item = (id: keyof typeof builders, name: string, category: string, size: [number, number, number], variants: string[], extra: Extra = {}): ItemDef => {
  const mount: Mount = extra.mount ?? 'floor';
  return { id, name, category, size, variants, mount, solid: mount === 'floor', build: builders[id], ...extra };
};
const lamp = (y: number, intensity: number, distance = 7) => ({ y, color: '#ffd7a3', intensity, distance });

export const CATALOG: ItemDef[] = [
  item('sofa', 'Three-seat sofa', 'Living', [2.3, 0.86, 0.92], FABRICS, { seat: { y: 0.45, spots: [-0.68, 0, 0.68], z: 0.08 } }),
  item('loveseat', 'Two-seat sofa', 'Living', [1.7, 0.86, 0.92], FABRICS, { seat: { y: 0.45, spots: [-0.4, 0.4], z: 0.08 } }),
  item('armchair', 'Armchair', 'Living', [0.98, 0.86, 0.92], FABRICS, { seat: { y: 0.45, z: 0.08 } }),
  item('coffeeTable', 'Coffee table', 'Living', [1.15, 0.42, 0.62], WOODS, { surface: 0.42 }),
  item('sideTable', 'Side table', 'Living', [0.54, 0.55, 0.54], WOODS, { surface: 0.55 }),
  item('tvUnit', 'TV and unit', 'Living', [1.8, 1.38, 0.43], WOODS),
  item('tvWall', 'Wall TV', 'Living', [1.45, 1.0, 0.07], ['#111214'], { mount: 'wall', height: 1.15 }),
  item('tvWallLarge', 'Large wall TV', 'Living', [1.9, 1.26, 0.07], ['#111214'], { mount: 'wall', height: 1.0 }),
  item('bookshelf', 'Bookshelf', 'Living', [1, 2, 0.32], WOODS),
  item('fireplace', 'Fireplace', 'Living', [1.55, 2.75, 0.55], ['#d9d3c7', '#8b8780', '#3b3c3f'], { light: { y: 0.4, z: 0.35, color: '#ff9340', intensity: 5, distance: 5 } }),
  item('rug', 'Area rug', 'Living', [2.6, 0.015, 1.8], FABRICS, { mount: 'rug', resizable: true }),
  item('diningTable', 'Dining table', 'Dining', [1.8, 0.76, 0.95], WOODS, { surface: 0.76 }),
  item('roundTable', 'Round table', 'Dining', [1.2, 0.75, 1.2], WOODS, { surface: 0.75 }),
  item('diningChair', 'Dining chair', 'Dining', [0.46, 0.9, 0.48], WOODS, { seat: { y: 0.46, z: 0.02 } }),
  item('sideboard', 'Sideboard', 'Dining', [1.6, 0.8, 0.44], WOODS, { surface: 0.8 }),
  item('counter', 'Counter', 'Kitchen', [0.6, 0.9, 0.63], CABINETS, { surface: 0.9 }),
  item('counterWide', 'Wide counter', 'Kitchen', [1.2, 0.9, 0.63], CABINETS, { surface: 0.9 }),
  item('sink', 'Sink counter', 'Kitchen', [1.2, 0.9, 0.63], CABINETS),
  item('stove', 'Range cooker', 'Kitchen', [0.62, 0.9, 0.63], ['#e9e6de']),
  item('fridge', 'Fridge', 'Kitchen', [0.72, 1.92, 0.72], ['#aeb3b7', '#303236', '#e8e6df']),
  item('island', 'Kitchen island', 'Kitchen', [1.84, 0.91, 0.94], CABINETS, { surface: 0.91 }),
  item('wallCabinet', 'Wall cabinet', 'Kitchen', [0.9, 0.7, 0.37], CABINETS, { mount: 'wall', height: 1.45 }),
  item('stool', 'Bar stool', 'Kitchen', [0.38, 0.69, 0.38], FABRICS, { seat: { y: 0.69 } }),
  item('bedDouble', 'Double bed', 'Bedroom', [1.74, 1.08, 2.2], FABRICS, { seat: { y: 0.55, spots: [-0.42, 0.42], lie: true } }),
  item('bedSingle', 'Single bed', 'Bedroom', [1.09, 1.08, 2.2], FABRICS, { seat: { y: 0.55, lie: true } }),
  item('nightstand', 'Nightstand', 'Bedroom', [0.49, 0.52, 0.42], WOODS, { surface: 0.52 }),
  item('wardrobe', 'Wardrobe', 'Bedroom', [1.5, 2.2, 0.61], WOODS),
  item('dresser', 'Dresser', 'Bedroom', [1.1, 0.85, 0.5], WOODS, { surface: 0.85 }),
  item('crib', 'Cot', 'Kids', [0.72, 1.0, 1.3], ['#f4f3ef', '#d4bd98', '#a87f55', '#8fa3a8']),
  item('mobile', 'Cot mobile', 'Kids', [0.55, 0.6, 0.55], ['#f2b134', '#4fa3d9', '#f08aa8'], { mount: 'ceiling' }),
  item('changingTable', 'Changing table', 'Kids', [1.0, 0.95, 0.5], ['#f4f3ef', '#d4bd98', '#a87f55'], { surface: 0.85 }),
  item('rockingChair', 'Nursing rocker', 'Kids', [0.7, 1.05, 0.95], WOODS, { seat: { y: 0.45, z: 0.05 } }),
  item('toddlerBed', 'Toddler car bed', 'Kids', [0.92, 0.61, 1.56], ['#e85a4f', '#4fa3d9', '#5bb86a', '#f2b134'], { seat: { y: 0.35, lie: true } }),
  item('bunkBed', 'Bunk beds', 'Kids', [1.08, 1.75, 2.12], WOODS, { seat: { y: 0.4, lie: true } }),
  item('loftBed', 'Loft bed with desk', 'Kids', [1.08, 1.95, 2.12], ['#f4f3ef', '#27292c', '#4fa3d9']),
  item('studyDesk', 'Study desk', 'Kids', [1.2, 1.36, 0.6], ['#f4f3ef', '#d4bd98', '#a87f55'], { surface: 0.75 }),
  item('kidsTable', 'Play table and chairs', 'Kids', [1.4, 0.6, 1.4], ['#4fa3d9', '#5bb86a', '#f08aa8'], { surface: 0.51 }),
  item('toyBox', 'Toy chest', 'Kids', [0.82, 0.7, 0.5], ['#4fa3d9', '#e85a4f', '#f4f3ef', '#5bb86a']),
  item('toyShelf', 'Toy storage', 'Kids', [1.0, 0.9, 0.32], ['#f4f3ef', '#d4bd98', '#a87f55'], { surface: 0.8 }),
  item('playKitchen', 'Play kitchen', 'Kids', [0.82, 0.95, 0.37], ['#f08aa8', '#8fc7e0', '#f4f3ef']),
  item('dollhouse', 'Dolls\' house', 'Kids', [0.72, 0.78, 0.4], ['#f4f1ea', '#f2d6c0', '#cfe0ea']),
  item('rockingHorse', 'Rocking horse', 'Kids', [0.9, 0.8, 0.35], ['#d4bd98', '#f4f3ef', '#a87f55']),
  item('teddy', 'Teddy bear', 'Kids', [0.22, 0.36, 0.2], ['#c9a27a', '#e8d9c8', '#8c6a4a', '#f08aa8'], { mount: 'surface' }),
  item('blocks', 'Building blocks', 'Kids', [0.5, 0.24, 0.4], ['#e85a4f']),
  item('trainSet', 'Train set', 'Kids', [1.4, 0.12, 0.9], ['#e85a4f', '#4fa3d9', '#5bb86a'], { mount: 'rug' }),
  item('playMat', 'Play mat', 'Kids', [1.6, 0.02, 1.2], ['#f4f3ef', '#d8cfc0'], { mount: 'rug', resizable: true }),
  item('playTent', 'Play tent', 'Kids', [1.25, 1.6, 1.25], ['#f4f1ea', '#cfe0ea', '#f2d6c0', '#d6e8d0']),
  item('ballPit', 'Ball pit', 'Kids', [1.2, 0.4, 1.2], ['#d8cfc0', '#8fa3a8', '#f2d6c0']),
  item('indoorSlide', 'Indoor slide', 'Kids', [0.6, 0.9, 1.6], ['#f2b134', '#4fa3d9', '#e85a4f']),
  item('kidsEasel', 'Art easel', 'Kids', [0.56, 1.1, 0.5], ['#4fa3d9', '#e85a4f', '#5bb86a']),
  item('beanbag', 'Beanbag', 'Kids', [0.84, 0.66, 0.84], ['#e85a4f', '#4fa3d9', '#3d4b63', '#f2b134', '#8d9aa0'], { seat: { y: 0.38 } }),
  item('globe', 'Globe', 'Kids', [0.34, 0.43, 0.34], ['#4f8ab8', '#2f4a63'], { mount: 'surface' }),
  item('nightLight', 'Cloud night light', 'Kids', [0.42, 0.22, 0.06], ['#ffe2a8', '#c8d8ff', '#ffc8d8'], { mount: 'wall', height: 1.7, light: { y: 0.1, color: '#ffe2a8', intensity: 1.2, distance: 3 } }),
  item('drumKit', 'Drum kit', 'Music', [1.8, 1.45, 1.5], ['#8c2f2f', '#1b1c1f', '#3d5a73', '#d8d2c4', '#a87f55']),
  item('electricGuitar', 'Electric guitar', 'Music', [0.4, 1.15, 0.35], ['#c0392b', '#1b1c1f', '#f4f1ea', '#3d7ab8', '#e3b04b']),
  item('acousticGuitar', 'Acoustic guitar', 'Music', [0.45, 1.25, 0.35], ['#c9a06a', '#8c5a32', '#3a2a1a']),
  item('bassGuitar', 'Bass guitar', 'Music', [0.4, 1.35, 0.35], ['#1b1c1f', '#e3b04b', '#3f6b57']),
  item('guitarWall', 'Guitar on a wall hook', 'Music', [0.4, 1.1, 0.1], ['#c0392b', '#1b1c1f', '#3d7ab8', '#e3b04b'], { mount: 'wall', height: 1.0 }),
  item('guitarAmp', 'Guitar amp', 'Music', [0.6, 0.5, 0.27], ['#1b1c1f', '#d8cfb0', '#8c2f2f'], { surface: 0.5 }),
  item('bassAmp', 'Bass amp stack', 'Music', [0.6, 0.97, 0.43], ['#1b1c1f', '#3a3b3e']),
  item('paSpeaker', 'PA speaker on a stand', 'Music', [0.9, 1.87, 0.9], ['#1b1c1f']),
  item('floorSpeaker', 'Hi-fi floor speaker', 'Music', [0.22, 1.05, 0.31], ['#a87f55', '#1b1c1f', '#f4f3ef']),
  item('studioMonitor', 'Studio monitor', 'Music', [0.17, 0.27, 0.23], ['#1b1c1f', '#f4f3ef'], { mount: 'surface' }),
  item('subwoofer', 'Subwoofer', 'Music', [0.36, 0.38, 0.37], ['#1b1c1f', '#a87f55']),
  item('hifi', 'Stereo amplifier', 'Music', [0.43, 0.12, 0.35], ['#c8cbce', '#27292c'], { mount: 'surface' }),
  item('turntable', 'Record player', 'Music', [0.45, 0.14, 0.36], ['#a87f55', '#27292c', '#f4f3ef'], { mount: 'surface' }),
  item('recordShelf', 'Record shelf', 'Music', [1.5, 0.9, 0.4], WOODS),
  item('mixingDesk', 'Studio desk', 'Music', [1.6, 1.1, 0.7], WOODS),
  item('keyboard', 'Keyboard on a stand', 'Music', [1.25, 0.86, 0.4], ['#1b1c1f', '#c0392b', '#f4f3ef']),
  item('upright', 'Upright piano', 'Music', [1.45, 1.25, 1.0], ['#1b1c1f', '#4a3526', '#a87f55']),
  item('grand', 'Grand piano', 'Music', [1.55, 1.8, 2.1], ['#111214', '#f4f3ef']),
  item('micStand', 'Microphone stand', 'Music', [0.45, 1.5, 0.6], ['#1b1c1f', '#8d9296']),
  item('acousticPanels', 'Acoustic panels', 'Music', [1.14, 1.14, 0.05], ['#8c3f33', '#3d5a73', '#5f6e58', '#8d9aa0'], { mount: 'wall', height: 1.0 }),
  item('potteryWheel', 'Pottery wheel', 'Crafts', [0.62, 0.6, 0.95], ['#3d5a73', '#8d9296', '#f4f3ef']),
  item('kiln', 'Kiln', 'Crafts', [1.0, 1.0, 0.78], ['#8d9296', '#5d5a55']),
  item('wedgingTable', 'Wedging table', 'Crafts', [1.2, 1.0, 0.7], WOODS, { surface: 0.88 }),
  item('dryingRack', 'Pottery drying rack', 'Crafts', [1.22, 1.85, 0.42], WOODS),
  item('workbench', 'Workbench', 'Crafts', [1.8, 0.95, 0.72], WOODS, { surface: 0.92 }),
  item('pegboard', 'Tool pegboard', 'Crafts', [1.2, 0.8, 0.1], ['#d4bd98', '#f4f3ef', '#3f6b57'], { mount: 'wall', height: 1.1 }),
  item('toolChest', 'Tool chest', 'Crafts', [0.72, 1.1, 0.48], ['#c0392b', '#26272a', '#3d5a73'], { surface: 1.1 }),
  item('sewingTable', 'Sewing table', 'Crafts', [1.2, 1.1, 1.0], WOODS),
  item('craftCabinet', 'Yarn and fabric cabinet', 'Crafts', [1.0, 1.8, 0.4], WOODS),
  item('paintEasel', 'Studio easel', 'Crafts', [1.2, 1.9, 0.6], ['#c56a3d', '#3d5a73', '#7a8b4f']),
  item('draftingTable', 'Drafting table', 'Crafts', [1.2, 1.3, 0.85], ['#26272a', '#f4f3ef']),
  item('loom', 'Floor loom', 'Crafts', [1.3, 1.4, 1.15], WOODS),
  item('printer3d', '3D printer', 'Crafts', [0.45, 0.5, 0.42], ['#e85a4f', '#8d9296', '#f2b134'], { mount: 'surface' }),
  item('utilitySink', 'Utility sink', 'Crafts', [0.62, 1.2, 0.52], WHITES),
  item('gamingDesk', 'Gaming desk', 'Games', [1.6, 1.15, 0.75], ['#e84ab8', '#4ad9e8', '#5bd96a', '#f2b134'], { surface: 0.76 }),
  item('gamingChair', 'Gaming chair', 'Games', [0.7, 1.3, 0.7], ['#c0392b', '#1b5fb8', '#5bd96a', '#f4f3ef'], { seat: { y: 0.5, z: 0.04 } }),
  item('gamingPC', 'Gaming PC', 'Games', [0.22, 0.5, 0.46], ['#e84ab8', '#4ad9e8', '#5bd96a', '#f2b134']),
  item('racingSim', 'Racing simulator', 'Games', [1.0, 1.55, 1.45], ['#c0392b', '#18191c', '#1b5fb8'], { seat: { y: 0.34, z: 0.25 } }),
  item('arcade', 'Arcade cabinet', 'Games', [0.7, 1.85, 0.75], ['#c0392b', '#1b5fb8', '#18191c', '#f2b134']),
  item('pinball', 'Pinball machine', 'Games', [0.72, 1.7, 1.45], ['#5a2d8a', '#c0392b', '#18191c']),
  item('retroPC', 'Retro PC with CRT', 'Games', [0.45, 0.46, 0.5], ['#d9d0bb', '#c8c4b8'], { mount: 'surface' }),
  item('homeComputer', '8-bit home computer', 'Games', [0.8, 0.11, 0.22], ['#6a5a48', '#d9d0bb', '#2a2b2e'], { mount: 'surface' }),
  item('crtSetup', 'CRT TV and console', 'Games', [1.0, 0.95, 0.6], WOODS),
  item('gameConsole', 'Games console', 'Games', [0.4, 0.09, 0.4], ['#f4f3ef', '#18191c'], { mount: 'surface' }),
  item('gameShelf', 'Games shelf', 'Games', [1.2, 1.4, 0.32], WOODS),
  item('neonSign', 'Neon sign', 'Games', [0.9, 0.4, 0.04], ['#e84ab8', '#4ad9e8', '#f2b134', '#5bd96a'], { mount: 'wall', height: 1.6, light: { y: 0.2, color: '#e84ab8', intensity: 1.5, distance: 3 } }),
  item('poolTable', 'Pool table', 'Games', [2.5, 0.86, 1.4], ['#2a6a4a', '#1b4f8a', '#8a2a2a'], { surface: 0.8 }),
  item('tableTennis', 'Table tennis', 'Games', [2.74, 0.9, 1.7], ['#1b4f8a', '#2a6a4a']),
  item('dartboard', 'Dartboard', 'Games', [0.48, 0.48, 0.04], ['#c0392b', '#2a8a4a'], { mount: 'wall', height: 1.5 }),
  item('pool', 'Swimming pool', 'Pools', [8.6, 0.05, 4.6], ['#7cc6d6', '#4fb3a6', '#e9e4da', '#3a4a5a'], { pool: 1.5 }),
  item('familyPool', 'Family pool', 'Pools', [6.6, 0.05, 4.1], ['#7cc6d6', '#4fb3a6', '#e9e4da', '#3a4a5a'], { pool: 1.3 }),
  item('lapPool', 'Lap pool', 'Pools', [12.6, 0.05, 3.1], ['#7cc6d6', '#4fb3a6', '#e9e4da', '#3a4a5a'], { pool: 1.4 }),
  item('plungePool', 'Plunge pool', 'Pools', [3.6, 0.05, 2.6], ['#7cc6d6', '#4fb3a6', '#e9e4da', '#3a4a5a'], { pool: 1.4 }),
  item('hotTub', 'Hot tub', 'Pools', [2.12, 0.92, 2.5], ['#6b4a32', '#a87f55', '#5d5f63']),
  item('aboveGround', 'Above-ground pool', 'Pools', [4.6, 1.4, 3.7], ['#4f7fa8', '#8d9296', '#6b4a32']),
  item('paddlingPool', 'Paddling pool', 'Pools', [1.86, 0.45, 1.86], ['#f2b134', '#5bb86a', '#f4f1ea']),
  item('divingBoard', 'Diving board', 'Pools', [0.5, 0.45, 2.2], ['#4fa3d9', '#f4f1ea']),
  item('swimRing', 'Swim ring', 'Pools', [1.06, 0.1, 1.06], ['#e85a4f', '#f2b134', '#e84ab8'], { solid: false }),
  item('poolShower', 'Outdoor shower', 'Pools', [0.5, 2.3, 0.5], ['#c8cbce', '#27292c']),
  item('daybed', 'Poolside daybed', 'Pools', [1.4, 2.25, 2.0], ['#f4f1ea', '#8d9aa0', '#5f6e58'], { seat: { y: 0.45, lie: true } }),
  item('balcony', 'Balcony, glass', 'Terrace', [3, 1.05, 1.5], ['#c8cbce', '#27292c', '#f4f3ef'], { mount: 'wall', height: 0, walkable: 0, solid: false }),
  item('balconyBars', 'Balcony, railings', 'Terrace', [2.4, 1.05, 1.2], ['#27292c', '#f4f3ef', '#3f5a4f'], { mount: 'wall', height: 0, walkable: 0, solid: false }),
  item('balconyTimber', 'Balcony, timber', 'Terrace', [4.5, 1.05, 1.8], ['#8c6a4a', '#d4bd98', '#4a3526'], { mount: 'wall', height: 0, walkable: 0, solid: false }),
  item('juliet', 'Juliet balcony', 'Terrace', [1.5, 1.05, 0.2], ['#27292c', '#f4f3ef'], { mount: 'wall', height: 0 }),
  item('deck', 'Timber deck', 'Terrace', [4, 0.12, 3], ['#a87f55', '#8c6a4a', '#c2a27a', '#7d7a74'], { walkable: 0.12, solid: false }),
  item('raisedDeck', 'Raised deck with steps', 'Terrace', [3.6, 1.65, 3.5], ['#a87f55', '#8c6a4a', '#7d7a74'], { walkable: 0.6, solid: false }),
  item('terrace', 'Stone terrace', 'Terrace', [5, 0.1, 4], ['#c9c1b2', '#9a948a', '#d8c4a4'], { walkable: 0.1, solid: false }),
  item('pergola', 'Pergola', 'Terrace', [3.9, 2.7, 2.65], WOODS, { solid: false }),
  item('outdoorSofa', 'Outdoor corner sofa', 'Terrace', [2.4, 0.8, 2.15], ['#e6ddc8', '#8d9aa0', '#46635a'], { seat: { y: 0.42, spots: [-0.7, 0, 0.7], z: 0.4 } }),
  item('bistroSet', 'Bistro table and chairs', 'Terrace', [0.6, 0.8, 1.5], ['#27292c', '#3f5a4f', '#f4f3ef']),
  item('firePit', 'Fire pit', 'Terrace', [1, 0.6, 1], ['#6b6c70', '#8c5a3c'], { light: { y: 0.4, color: '#ff8a3a', intensity: 2, distance: 4 } }),
  item('bbq', 'Barbecue', 'Terrace', [1.2, 1.15, 0.55], ['#27292c', '#8c2f2f']),
  item('railPlanter', 'Railing planter', 'Terrace', [0.8, 0.3, 0.22], ['#6b6c70', '#b86a4c', '#f4f3ef'], { mount: 'surface' }),
  item('cornerSofa', 'Corner sofa', 'Living', [3.4, 0.86, 1.95], FABRICS, { seat: { y: 0.45, spots: [-1.1, -0.2, 0.7], z: -0.4 } }),
  item('chaise', 'Chaise longue', 'Living', [0.7, 0.85, 1.6], FABRICS),
  item('wingback', 'Wingback chair', 'Living', [0.8, 1.15, 0.82], FABRICS, { seat: { y: 0.45, z: 0.06 } }),
  item('eggChair', 'Hanging egg chair', 'Living', [1.0, 2.1, 1.25], ['#e6ddc8', '#46635a', '#a8503e'], { seat: { y: 0.6, z: 0.1 } }),
  item('ottoman', 'Ottoman', 'Living', [0.8, 0.42, 0.6], FABRICS, { surface: 0.42, seat: { y: 0.42 } }),
  item('pouf', 'Pouf', 'Living', [0.54, 0.41, 0.54], ['#c9a06a', '#d8d0c2', '#5f6e58', '#8c4a3c'], { seat: { y: 0.41 } }),
  item('consoleTable', 'Console table', 'Living', [1.2, 0.8, 0.35], WOODS, { surface: 0.795 }),
  item('displayCabinet', 'Glass display cabinet', 'Dining', [1.0, 1.82, 0.44], WOODS),
  item('hutch', 'Kitchen dresser', 'Dining', [1.46, 2.1, 0.54], ['#e9e6de', '#44564c', '#2f3d4f', '#b9a58a'], { surface: 0.94 }),
  item('pedestalTable', 'Pedestal dining table', 'Dining', [1.4, 0.76, 1.4], WOODS, { surface: 0.76 }),
  item('bench', 'Bench', 'Dining', [1.4, 0.47, 0.36], WOODS, { surface: 0.47, seat: { y: 0.47, spots: [-0.4, 0.4] } }),
  item('barCart', 'Drinks trolley', 'Dining', [0.85, 0.94, 0.46], ['#c9a25e', '#27292c', '#c8cbce']),
  item('kingBed', 'King-size bed', 'Bedroom', [2.04, 1.2, 2.2], FABRICS, { seat: { y: 0.6, spots: [-0.5, 0.5], lie: true } }),
  item('canopyBed', 'Four-poster bed', 'Bedroom', [2.11, 2.26, 2.23], FABRICS, { seat: { y: 0.6, spots: [-0.5, 0.5], lie: true } }),
  item('dressingTable', 'Dressing table and stool', 'Bedroom', [1.1, 1.6, 1.05], WOODS),
  item('tallChest', 'Tall chest of drawers', 'Bedroom', [0.8, 1.3, 0.5], WOODS, { surface: 1.3 }),
  item('blanketBox', 'Blanket box', 'Bedroom', [1.22, 0.52, 0.47], WOODS, { surface: 0.52 }),
  item('clothesRail', 'Clothes rail', 'Bedroom', [1.25, 1.62, 0.46], ['#27292c', '#c9a25e', '#f4f3ef']),
  item('floorMirror', 'Floor mirror', 'Bedroom', [0.65, 1.75, 0.45], WOODS),
  item('dishwasher', 'Dishwasher', 'Kitchen', [0.62, 0.9, 0.64], CABINETS, { surface: 0.9 }),
  item('doubleRange', 'Double range cooker', 'Kitchen', [1.0, 1.0, 0.66], ['#2f3d4f', '#8c2f2f', '#e9e6de', '#26272a']),
  item('hood', 'Cooker hood', 'Kitchen', [0.9, 0.9, 0.55], ['#c8cbce', '#27292c'], { mount: 'wall', height: 1.55 }),
  item('pantry', 'Tall pantry cupboard', 'Kitchen', [0.6, 2.2, 0.62], CABINETS),
  item('americanFridge', 'American fridge freezer', 'Kitchen', [0.92, 1.78, 0.78], ['#c8cbce', '#27292c', '#f4f3ef']),
  item('microwave', 'Microwave', 'Kitchen', [0.5, 0.3, 0.39], ['#27292c', '#c8cbce', '#f4f3ef'], { mount: 'surface' }),
  item('coffeeMachine', 'Espresso machine', 'Kitchen', [0.3, 0.38, 0.4], ['#c8cbce', '#27292c', '#8c2f2f'], { mount: 'surface' }),
  item('rollTopBath', 'Roll-top bath', 'Bathroom', [1.74, 0.72, 0.78], WHITES),
  item('doubleVanity', 'Double vanity', 'Bathroom', [1.52, 1.1, 0.52], WOODS),
  item('showerEnclosure', 'Shower enclosure', 'Bathroom', [0.9, 2.12, 0.9], ['#d4d7da', '#27292c', '#c9a25e']),
  item('pedestalBasin', 'Pedestal basin', 'Bathroom', [0.55, 0.95, 0.47], WHITES),
  item('towelLadder', 'Towel ladder', 'Bathroom', [0.48, 1.62, 0.42], WOODS),
  item('washingMachine', 'Washing machine', 'Utility', [0.6, 0.85, 0.65], ['#f4f3ef', '#27292c', '#c8cbce'], { surface: 0.85 }),
  item('tumbleDryer', 'Tumble dryer', 'Utility', [0.6, 0.85, 0.65], ['#f4f3ef', '#27292c', '#c8cbce'], { surface: 0.85 }),
  item('radiator', 'Radiator', 'Utility', [0.92, 0.6, 0.08], ['#f4f3ef', '#27292c', '#5f6e58', '#2f3d4f'], { mount: 'wall', height: 0.15 }),
  item('ironingBoard', 'Ironing board', 'Utility', [1.3, 0.95, 0.4], ['#8d9aa0', '#d98c9a', '#f4f1ea']),
  item('laundryBasket', 'Laundry basket', 'Utility', [0.5, 0.55, 0.5], ['#c9a06a', '#8d9296', '#f4f1ea']),
  item('standingDesk', 'Standing desk', 'Office', [1.5, 1.08, 0.75], WOODS, { surface: 1.08 }),
  item('monitor', 'Monitor', 'Office', [0.62, 0.55, 0.2], ['#202225', '#e9e6de'], { mount: 'surface' }),
  item('filingCabinet', 'Filing cabinet', 'Office', [0.45, 1.0, 0.62], ['#8d9296', '#27292c', '#f4f3ef', '#3f5a4f'], { surface: 1.0 }),
  item('deskLamp', 'Desk lamp', 'Lighting', [0.3, 0.5, 0.3], ['#27292c', '#f4f3ef', '#c0392b', '#3f5a4f'], { mount: 'surface', light: lamp(0.36, 2, 3) }),
  item('chandelier', 'Chandelier', 'Lighting', [0.8, 0.9, 0.8], ['#c9a25e', '#c8cbce', '#27292c'], { mount: 'ceiling', light: lamp(0.3, 9) }),
  item('ceilingFan', 'Ceiling fan', 'Lighting', [1.3, 0.44, 1.3], WOODS, { mount: 'ceiling', light: lamp(-0.05, 6) }),
  item('arcLamp', 'Arc floor lamp', 'Lighting', [1.8, 2.3, 0.45], METALS, { light: { y: 1.62, x: 0.9, color: '#ffd7a3', intensity: 6, distance: 6 } }),
  item('pendantCluster', 'Pendant cluster', 'Lighting', [0.5, 1.0, 0.5], ['#e8c98a', '#c8d8e0', '#d8a0a0'], { mount: 'ceiling', light: lamp(0.4, 8) }),
  item('toilet', 'Toilet', 'Bathroom', [0.42, 0.82, 0.68], WHITES, { seat: { y: 0.42, z: 0.12 } }),
  item('bathtub', 'Freestanding bath', 'Bathroom', [1.9, 0.83, 0.82], WHITES),
  item('shower', 'Walk-in shower', 'Bathroom', [0.95, 2.15, 0.95], WHITES),
  item('vanity', 'Vanity basin', 'Bathroom', [0.94, 1.1, 0.5], WOODS),
  item('desk', 'Desk', 'Office', [1.4, 0.75, 0.7], WOODS, { surface: 0.75 }),
  item('officeChair', 'Office chair', 'Office', [0.62, 1.2, 0.6], FABRICS, { seat: { y: 0.48, z: 0.02 } }),
  item('laptop', 'Laptop', 'Office', [0.34, 0.25, 0.27], ['#b9bdc1', '#3a3d42'], { mount: 'surface' }),
  item('floorLamp', 'Floor lamp', 'Lighting', [0.44, 1.65, 0.44], METALS, { light: lamp(1.45, 6) }),
  item('tableLamp', 'Table lamp', 'Lighting', [0.3, 0.44, 0.3], CERAMICS, { mount: 'surface', light: lamp(0.35, 2.5, 5) }),
  item('pendant', 'Pendant', 'Lighting', [0.52, 0.9, 0.52], METALS, { mount: 'ceiling', light: lamp(-0.05, 8) }),
  item('ceilingLight', 'Ceiling light', 'Lighting', [0.44, 0.08, 0.44], METALS, { mount: 'ceiling', light: lamp(-0.15, 8, 8) }),
  item('wallLamp', 'Wall light', 'Lighting', [0.16, 0.22, 0.17], METALS, { mount: 'wall', height: 1.6, light: { ...lamp(0.15, 2.5, 4), z: 0.08 } }),
  item('plant', 'Leafy plant', 'Plants', [0.6, 1.28, 0.6], CERAMICS),
  item('monstera', 'Monstera', 'Plants', [1.3, 1.35, 1.3], CERAMICS),
  item('fiddleFig', 'Fiddle-leaf fig', 'Plants', [0.8, 1.9, 0.8], CERAMICS),
  item('snakePlant', 'Snake plant', 'Plants', [0.4, 1.05, 0.4], CERAMICS),
  item('palm', 'Kentia palm', 'Plants', [1.5, 1.7, 1.5], ['#c9b28a', '#8a6a48', '#e9e4da']),
  item('fern', 'Fern on a stand', 'Plants', [1.0, 1.25, 1.0], CERAMICS),
  item('cactus', 'Cactus', 'Plants', [0.42, 1.25, 0.32], CERAMICS),
  item('olive', 'Olive tree', 'Plants', [0.9, 1.9, 0.9], CERAMICS),
  item('birdOfParadise', 'Bird of paradise', 'Plants', [1.1, 1.7, 1.1], CERAMICS),
  item('rubberPlant', 'Rubber plant', 'Plants', [0.7, 1.5, 0.7], CERAMICS),
  item('bamboo', 'Bamboo planter', 'Plants', [0.9, 2.2, 0.32], CERAMICS),
  item('pampas', 'Pampas grass vase', 'Plants', [0.6, 1.5, 0.6], CERAMICS),
  item('hanging', 'Hanging plant', 'Plants', [0.4, 0.9, 0.4], ['#f4f3ef', '#b86a4c', '#c9b28a'], { mount: 'ceiling' }),
  item('succulents', 'Succulent bowl', 'Plants', [0.3, 0.16, 0.3], CERAMICS, { mount: 'surface' }),
  item('bonsai', 'Bonsai', 'Plants', [0.34, 0.34, 0.24], CERAMICS, { mount: 'surface' }),
  item('orchid', 'Orchid', 'Plants', [0.3, 0.55, 0.2], ['#f4f0f4', '#d98cc0', '#f2d28a'], { mount: 'surface' }),
  item('herbs', 'Herb pots', 'Plants', [0.5, 0.26, 0.16], CERAMICS, { mount: 'surface' }),
  item('vase', 'Vase with stems', 'Decor', [0.18, 0.5, 0.18], CERAMICS, { mount: 'surface' }),
  item('bookStack', 'Book stack', 'Decor', [0.28, 0.1, 0.2], FABRICS, { mount: 'surface' }),
  item('painting', 'Painting', 'Decor', [0.9, 0.65, 0.045], ['#7891a3', '#b9745b', '#6f8267'], { mount: 'wall', height: 1.25 }),
  item('mirror', 'Mirror', 'Decor', [0.7, 0.95, 0.04], METALS, { mount: 'wall', height: 1.05 }),
  item('curtains', 'Curtains', 'Decor', [2.2, 2.4, 0.13], FABRICS, { mount: 'wall', height: 0 }),
  item('artAbstract', 'Abstract print', 'On the wall', [1, 1, 0.035], ['#c56a3d', '#3d5a73', '#e3b04b', '#7a8b4f'], { mount: 'wall', height: 1.1 }),
  item('artLandscape', 'Landscape painting', 'On the wall', [1.5, 0.75, 0.035], ['#6f8267', '#b9a06a', '#4f6b7a'], { mount: 'wall', height: 1.3 }),
  item('artPortrait', 'Portrait', 'On the wall', [0.6, 0.85, 0.035], ['#3f5a66', '#8c3f33', '#5d5a55'], { mount: 'wall', height: 1.3 }),
  item('gallery', 'Gallery wall', 'On the wall', [1.4, 0.9, 0.035], ['#c56a3d', '#3d5a73', '#7a8b4f'], { mount: 'wall', height: 1.2 }),
  item('poster', 'Framed poster', 'On the wall', [0.6, 0.85, 0.02], ['#e3b04b', '#c56a3d', '#3d5a73', '#26272a', '#d98c9a'], { mount: 'wall', height: 1.25 }),
  item('floatingShelf', 'Floating shelf', 'On the wall', [1, 0.26, 0.22], WOODS, { mount: 'wall', height: 1.45 }),
  item('shelfUnit', 'Wall shelves', 'On the wall', [0.8, 0.9, 0.22], WOODS, { mount: 'wall', height: 1.1 }),
  item('clock', 'Wall clock', 'On the wall', [0.4, 0.4, 0.04], METALS, { mount: 'wall', height: 1.85 }),
  item('coatHooks', 'Coat hooks', 'On the wall', [0.8, 0.22, 0.12], WOODS, { mount: 'wall', height: 1.6 }),
  item('towelRail', 'Towel radiator', 'On the wall', [0.6, 0.5, 0.1], ['#f4f3ef', '#27292c', '#c9a25e'], { mount: 'wall', height: 0.85 }),
  item('mirrorCabinet', 'Mirror cabinet', 'On the wall', [0.6, 0.7, 0.13], WHITES, { mount: 'wall', height: 1.3 }),
  item('roundMirror', 'Round mirror', 'On the wall', [0.7, 0.7, 0.03], METALS, { mount: 'wall', height: 1.15 }),
  item('wallPlanter', 'Wall planter', 'On the wall', [0.24, 0.3, 0.14], CERAMICS, { mount: 'wall', height: 1.55 }),
  item('potRail', 'Kitchen rail', 'On the wall', [1.02, 0.32, 0.1], METALS, { mount: 'wall', height: 1.3 }),
  item('tree', 'Broadleaf tree', 'Garden', [0.5, 4.8, 0.5], GREENS),
  item('pine', 'Pine tree', 'Garden', [0.8, 4.4, 0.8], ['#2c5238', '#3d6247']),
  item('birch', 'Birch', 'Garden', [0.4, 5.4, 0.4], ['#7a9a3a', '#a8a83a']),
  item('cypress', 'Cypress', 'Garden', [0.9, 4.1, 0.9], ['#2c4a32', '#3d5a35']),
  item('palmTree', 'Palm tree', 'Garden', [0.5, 5.2, 0.5], ['#4f7a32']),
  item('appleTree', 'Apple tree', 'Garden', [0.4, 3.4, 0.4], GREENS),
  item('cherryTree', 'Cherry blossom', 'Garden', [0.4, 3.4, 0.4], ['#46702c']),
  item('willow', 'Weeping willow', 'Garden', [0.6, 4.4, 0.6], ['#7a9a3a', '#5f8a35']),
  item('roseBush', 'Rose bush', 'Garden', [1, 0.9, 1], ['#c0392b', '#f2b8c6', '#f4f1ea', '#e3b04b']),
  item('lavender', 'Lavender row', 'Garden', [1.6, 0.7, 0.5], ['#8a6ac0', '#a58ad6']),
  item('grasses', 'Ornamental grass', 'Garden', [0.9, 1.1, 0.9], ['#7a8f4a', '#a8a06a']),
  item('sunflowers', 'Sunflowers', 'Garden', [1.3, 1.9, 0.4], ['#e8b828']),
  item('vegBed', 'Vegetable bed', 'Garden', [2.4, 0.5, 1.25], WOODS),
  item('bush', 'Shrub', 'Garden', [1, 0.85, 1], GREENS),
  item('hedge', 'Hedge', 'Garden', [1.2, 0.95, 0.5], ['#42632a', '#5c7a33']),
  item('flowers', 'Flower box', 'Garden', [1, 0.46, 0.4], ['#d9566b', '#e8c04a', '#8f6fc2', '#f1efe9']),
  item('swingSet', 'Swing set', 'Garden', [2.7, 2.05, 1.3], ['#e85a4f', '#4fa3d9', '#26272a'], { seat: { y: 0.45, spots: [-0.5, 0.5], swing: { rope: 1.55 } } }),
  item('trampoline', 'Trampoline', 'Garden', [2.5, 1.95, 2.5], ['#4fa3d9', '#5bb86a', '#26272a']),
  item('sandbox', 'Sandpit', 'Garden', [1.6, 0.3, 1.6], WOODS),
  item('playhouse', 'Playhouse', 'Garden', [1.6, 1.9, 1.6], ['#f4f1ea', '#cfe0ea', '#f2d6c0']),
  item('patioTable', 'Patio table', 'Garden', [1, 0.73, 1], WOODS, { surface: 0.73 }),
  item('lounger', 'Sun lounger', 'Garden', [0.72, 0.9, 1.95], FABRICS, { seat: { y: 0.38, lie: true } }),
  item('parasol', 'Parasol', 'Garden', [0.6, 2.45, 0.6], ['#e6ddc8', '#a8503e', '#46635a']),
  item('fence', 'Fence panel', 'Garden', [1.54, 1.1, 0.12], ['#e4e0d6', '#8d6847']),
  item('pathLight', 'Path light', 'Garden', [0.2, 0.7, 0.2], METALS, { light: lamp(0.62, 1.5, 4) }),
  item('footballGoal', 'Football goal', 'Football', [3, 2, 1.2], ['#f4f3ef', '#f2b134', '#27292c'], { solid: false }),
  item('miniGoal', 'Mini goal', 'Football', [1.2, 0.8, 0.6], ['#e85a4f', '#4fa3d9', '#f4f3ef', '#f2b134'], { solid: false }),
  item('football', 'Football', 'Football', [0.22, 0.22, 0.22], ['#f4f3ef', '#f2b134', '#e85a4f', '#4fa3d9'], { solid: false }),
  item('pitch', 'Football pitch', 'Football', [14, 0.02, 9], ['#1f4d1a', '#183f14', '#2a5e22'], { mount: 'rug', resizable: true }),
  item('pitchRug', 'Football pitch rug', 'Football', [2, 0.015, 1.4], ['#3a7a30', '#2f6a26', '#3d4b63'], { mount: 'rug', resizable: true }),
  item('cornerFlag', 'Corner flag', 'Football', [0.32, 1.5, 0.05], ['#f2b134', '#e85a4f', '#4fa3d9'], { solid: false }),
  item('foosball', 'Table football', 'Football', [1.4, 0.95, 1.06], ['#26272a', '#a87f55', '#f4f3ef', '#1b5fb8']),
];

const byId = new Map(CATALOG.map((d) => [d.id, d]));
/** Ids that were renamed: 0.3.9 briefly had a second table football. */
const ALIASES: Record<string, string> = { tableFootball: 'foosball' };
export const itemDef = (id: string) => byId.get(ALIASES[id] ?? id);
export const CATEGORIES = [...new Set(CATALOG.map((d) => d.category))];

const prototypes = new Map<string, THREE.Group>();
/** The colour a piece is built in: its custom one, or that of its variant. */
export const colorOf = (def: ItemDef, variant: number, custom?: string) => custom ?? def.variants[variant % def.variants.length];

/** A fresh instance of a catalogue model, sharing geometry with its siblings. */
export function instantiate(def: ItemDef, variant: number, look: ItemLook = {}): THREE.Group {
  const color = colorOf(def, variant, look.color);
  if (look.parts && Object.keys(look.parts).length) return dressedModel(def, color, look.parts);
  const key = `${def.id}:${color}`;
  let proto = prototypes.get(key);
  if (!proto) prototypes.set(key, (proto = mergeModel(def.build(color))));
  return proto.clone(true);
}
