/** Plan coordinates are metres. Plan `y` maps to world `z`. */
export interface Vec2 {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  a: Vec2;
  b: Vec2;
  thickness: number;
  /** Material on the side to the left of a→b (normal = perp(b - a)). */
  matA: string;
  /** Material on the opposite side. */
  matB: string;
  /** Colours multiplied into each face's finish. */
  tintA?: string;
  tintB?: string;
  /** How each face's texture is laid on; `once` is not used on walls. */
  layoutA?: Layout;
  layoutB?: Layout;
}

export type OpeningKind = 'door' | 'window';

export interface Opening {
  id: string;
  wallId: string;
  kind: OpeningKind;
  style: string;
  /** Distance in metres from wall point `a` to the centre of the opening. */
  offset: number;
  width: number;
  height: number;
  sill: number;
  flip: boolean;
  /** Custom colours for the frame and for a door's leaf. */
  frameColor?: string;
  leafColor?: string;
}

/** How a texture is laid on: repeated, repeated mirrored, or once over each face. */
export type Repeat = 'repeat' | 'mirror' | 'once';

/** How a part's texture is placed; missing fields mean as it comes. */
export interface Layout {
  /** Times bigger than usual; with `once`, the share of each face the picture covers. */
  size?: number;
  /** Turn in degrees. */
  turn?: number;
  /** Shift across and up, in repeats: 0.5 is half a repeat. */
  shift?: [number, number];
  repeat?: Repeat;
}

/** A change to one part of a piece of furniture. */
export interface ItemPart {
  color?: string;
  /** A finish from catalog/parts.ts. */
  finish?: string;
  layout?: Layout;
}

/** How a piece looks apart from its ready-made colour. */
export type ItemLook = Pick<Item, 'color' | 'parts'>;

export interface Item {
  id: string;
  catalogId: string;
  x: number;
  y: number;
  /** Rotation around the vertical axis, radians. */
  rot: number;
  /** Height of the item's base above the floor. */
  elevation: number;
  variant: number;
  /** A custom colour in place of the chosen variant. */
  color?: string;
  /** Parts given a colour or finish of their own, by part id; see catalog/parts.ts. */
  parts?: Record<string, ItemPart>;
  /** Width and depth for pieces that can be resized, such as rugs. */
  size?: [number, number];
}

export type StairShape = 'straight' | 'l' | 'u' | 'spiral';
export type TreadStyle = 'closed' | 'open';
export type GuardStyle = 'posts' | 'glass' | 'solid' | 'spindles' | 'cable';
/** Which railings a stair has; missing means automatic (none along a wall). */
export interface StairRails {
  left?: boolean;
  right?: boolean;
  /** Round the opening on the floor above. */
  top?: boolean;
}

export interface Stair {
  id: string;
  /** Centre of the footprint. */
  x: number;
  y: number;
  rot: number;
  width: number;
  material: string;
  /** Missing on houses saved before there was a choice: straight. */
  shape?: StairShape;
  /** Turn the other way. */
  mirror?: boolean;
  treads?: TreadStyle;
  guard?: GuardStyle;
  rails?: StairRails;
  /** Colour of the handrail and balusters. */
  railColor?: string;
}

export interface RoomStyle {
  /** Any point inside the room; survives most wall edits. */
  at: Vec2;
  floor: string;
  tint?: string;
  /** How the floor's texture is laid on; `once` is not used on floors. */
  layout?: Layout;
}

export interface Floor {
  id: string;
  name: string;
  walls: Wall[];
  openings: Opening[];
  items: Item[];
  stairs: Stair[];
  roomStyles: RoomStyle[];
}

export type RoofType = 'gable' | 'hip' | 'flat' | 'shed';

export interface Roof {
  id: string;
  /** The roof rests on top of the walls of this floor. */
  floorIndex: number;
  x: number;
  y: number;
  width: number;
  depth: number;
  rot: number;
  type: RoofType;
  /** Degrees. */
  pitch: number;
  overhang: number;
  material: string;
  gableMaterial: string;
}

export interface Terrain {
  /** Edge length of the square plot in metres. */
  size: number;
  /** Vertices per edge. */
  res: number;
  heights: number[];
  /** Ground cover index per vertex, see GROUND_COVERS. */
  paint: number[];
}

export interface Project {
  /** Save format version, see src/model/migrate.ts and docs/storage.md. */
  version: number;
  name: string;
  floors: Floor[];
  roofs: Roof[];
  terrain: Terrain;
  /** Hour of day, 0–24. */
  timeOfDay: number;
  /** What lies beyond the plot, see model/places.ts; missing means green hills. */
  surroundings?: string;
  /**
   * How far the house sits above the plot's zero height, in metres. Below
   * zero digs it in; above lifts it. See src/model/ground.ts.
   */
  houseLevel: number;
  /** Whether the ground under and around the house is levelled to meet it. */
  levelGround: boolean;
}

/** The range the house level can be set in, the same as the terrain's. */
export const HOUSE_LEVELS = { min: -3, max: 6 } as const;

export const WALL_HEIGHT = 2.8;
export const SLAB = 0.2;
export const STOREY = WALL_HEIGHT + SLAB;
/** Top of the ground floor above terrain zero. */
export const BASE = 0.12;
export const floorElevation = (index: number) => BASE + index * STOREY;
export const MAX_FLOORS = 4;
