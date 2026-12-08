import * as THREE from 'three';
import * as T from './textures';

export type Category = 'floor' | 'wall' | 'roof' | 'ground';

export interface MaterialDef {
  id: string;
  name: string;
  categories: Category[];
  /** Metres covered by one repeat of the texture. */
  scale: number;
  roughness: number;
  swatch: string;
  pattern: () => T.Pattern;
}

const def = (id: string, name: string, categories: Category[], scale: number, roughness: number, swatch: string, pattern: () => T.Pattern): MaterialDef => ({ id, name, categories, scale, roughness, swatch, pattern });
const paint = (id: string, name: string, color: string) => def(id, name, ['wall'], 1.5, 0.92, color, () => T.speckle(color, 0.035, 64, 0.12));

export const MATERIALS: MaterialDef[] = [
  def('oak', 'Oak planks', ['floor'], 1.6, 0.65, '#b08a5e', () => T.planks('#b48d62')),
  def('walnut', 'Walnut planks', ['floor'], 1.6, 0.55, '#6a4a33', () => T.planks('#6e4c35')),
  def('ashwood', 'Pale ash', ['floor', 'wall'], 1.6, 0.7, '#d2bd9c', () => T.planks('#d6c1a0')),
  def('parquet', 'Parquet', ['floor'], 1.8, 0.5, '#9c7048', () => T.parquet('#a2764d')),
  def('tileWhite', 'White tile', ['floor', 'wall'], 1.2, 0.5, '#e4e2dc', () => T.tiles('#e6e4de', '#a9a69e', 4, 4, 0.04)),
  def('tileSlate', 'Slate tile', ['floor'], 1.8, 0.7, '#55585b', () => T.tiles('#585b5f', '#303234', 3, 3, 0.18)),
  def('terracotta', 'Terracotta', ['floor'], 1.2, 0.8, '#b0674a', () => T.tiles('#b46a4b', '#cdbfae', 5, 5, 0.22)),
  def('subway', 'Subway tile', ['wall'], 0.9, 0.35, '#dfe3e2', () => T.tiles('#e3e7e6', '#9ea3a2', 4, 10, 0.04, 0.007)),
  def('marble', 'Marble', ['floor', 'wall'], 2.4, 0.5, '#e8e5df', () => T.marble('#ebe8e2', '#8b8a8c')),
  def('concrete', 'Concrete', ['floor', 'wall'], 2.5, 0.8, '#a3a19c', () => T.speckle('#a5a39e', 0.16, 24, 0.15, 0.85)),
  def('carpet', 'Wool carpet', ['floor'], 0.8, 1, '#b7ada0', () => T.speckle('#b9afa2', 0.28, 128, 1)),
  paint('plasterWhite', 'Warm white', '#ece8df'),
  paint('plasterSand', 'Sand', '#d8c8ac'),
  paint('plasterSage', 'Sage', '#a9b49c'),
  paint('plasterBlue', 'Dusty blue', '#8fa3b3'),
  paint('plasterTerra', 'Clay', '#bd8268'),
  paint('plasterCharcoal', 'Charcoal', '#45474a'),
  paint('plasterNavy', 'Navy', '#2f3f55'),
  def('brickRed', 'Red brick', ['wall'], 1, 0.95, '#9d5844', () => T.brick('#a15a45', '#b9b0a4')),
  def('brickWhite', 'Painted brick', ['wall'], 1, 0.9, '#dedad2', () => T.brick('#e2ded6', '#c9c5bd')),
  def('siding', 'White siding', ['wall'], 1.6, 0.8, '#e3e1da', () => T.boards('#e5e3dc', 10)),
  def('cedar', 'Cedar cladding', ['wall'], 1.6, 0.8, '#8c6242', () => T.boards('#936746', 12)),
  def('stone', 'Limestone', ['wall', 'floor'], 2, 0.9, '#bdb3a1', () => T.tiles('#c0b6a4', '#8f887b', 3, 6, 0.2, 0.008)),
  def('roofSlate', 'Slate', ['roof'], 2, 0.75, '#43474e', () => T.shingles('#4a4f57')),
  def('roofClay', 'Clay tiles', ['roof'], 2, 0.8, '#a4573b', () => T.shingles('#ab5b3d', 8, 10, true)),
  def('roofShake', 'Wood shakes', ['roof'], 2, 0.9, '#76593f', () => T.shingles('#7d5e42', 9, 11)),
  def('roofMetal', 'Standing seam', ['roof'], 2.4, 0.45, '#6d7478', () => T.tiles('#737b7f', '#50575a', 6, 1, 0.02, 0.015)),
  def('grass', 'Lawn', ['ground'], 3, 1, '#5d7630', () => T.grass()),
  def('soil', 'Soil', ['ground'], 2, 1, '#65503c', () => T.pebbles('#4a392a', '#7d654c', 48)),
  def('gravel', 'Gravel', ['ground'], 1.6, 1, '#a39c90', () => T.pebbles('#57524b', '#a9a294', 64)),
  def('paving', 'Paving', ['ground', 'floor'], 2, 0.9, '#a7a49d', () => T.tiles('#aaa7a0', '#6f6c66', 4, 4, 0.16, 0.02)),
  def('grain', 'Wood grain', [], 1.2, 0.6, '#cdbfa8', () => T.grain()),
  def('fabric', 'Fabric', [], 0.35, 1, '#cccccc', () => T.weave()),
];

const byId = new Map(MATERIALS.map((m) => [m.id, m]));
export const materialDef = (id: string) => byId.get(id) ?? byId.get('plasterWhite')!;
export const materialsIn = (c: Category) => MATERIALS.filter((m) => m.categories.includes(c));

/** Optional downloaded textures, listed in public/assets/manifest.json. */
export interface Manifest {
  textures?: Record<string, { color: string; normal?: string; rough?: string; scale?: number; tint?: string }>;
  hdri?: string;
}
let manifest: Manifest = {};
export const getManifest = () => manifest;

export async function loadManifest() {
  try {
    const res = await fetch('assets/manifest.json');
    if (res.ok && res.headers.get('content-type')?.includes('json')) manifest = await res.json();
  } catch {
    // Procedural textures are used instead.
  }
}

interface TextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
}
const textureCache = new Map<string, TextureSet>();

function configure(t: THREE.Texture, scale: number, srgb: boolean) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / scale);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export function textureSet(id: string): TextureSet {
  let set = textureCache.get(id);
  if (set) return set;
  const d = materialDef(id);
  const file = manifest.textures?.[d.id];
  if (file) {
    const loader = new THREE.TextureLoader();
    const load = (url: string | undefined, srgb: boolean) => (url ? configure(loader.load(`assets/${url}`), file.scale ?? d.scale, srgb) : null);
    set = { map: load(file.color, true)!, normalMap: load(file.normal, false), roughnessMap: load(file.rough, false) };
  } else {
    const maps = T.renderMaps(d.pattern(), d.categories.length ? 512 : 256);
    const tex = (c: HTMLCanvasElement, srgb: boolean) => configure(new THREE.CanvasTexture(c), d.scale, srgb);
    set = { map: tex(maps.color, true), normalMap: tex(maps.normal, false), roughnessMap: tex(maps.rough, false) };
  }
  textureCache.set(id, set);
  return set;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Shared surface material, optionally tinted. UVs on the geometry must be in metres. */
export function surface(id: string, tint?: string): THREE.MeshStandardMaterial {
  if (tint) {
    const key = `${id}|${tint}`;
    let t = cache.get(key);
    if (!t) {
      const base = surface(id);
      t = base.clone();
      t.color = base.color.clone().multiply(new THREE.Color(tint));
      cache.set(key, t);
    }
    return t;
  }
  let m = cache.get(id);
  if (!m) {
    const d = materialDef(id);
    const file = manifest.textures?.[d.id];
    // Generated roughness maps hold relative values; photographed ones are absolute.
    m = new THREE.MeshStandardMaterial({ ...textureSet(d.id), color: file?.tint ?? '#ffffff', roughness: file ? 1 : Math.min(1, d.roughness * 1.2) });
    cache.set(id, m);
  }
  return m;
}

/** Metres covered by one repeat, which differs for photographed textures. */
export const textureScale = (id: string) => manifest.textures?.[id]?.scale ?? materialDef(id).scale;
export const textureTint = (id: string) => manifest.textures?.[id]?.tint ?? '#ffffff';

/** CSS background for a material's picker button. */
export function swatch(m: MaterialDef) {
  const file = manifest.textures?.[m.id];
  if (!file) return { background: m.swatch };
  return { background: `${file.tint ?? '#ffffff'} url(assets/${file.color}) center / 160px`, backgroundBlendMode: 'multiply' };
}
