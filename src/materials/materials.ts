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
  /** A plain colour, with nothing for a texture layout to move. */
  plain?: boolean;
}

const def = (id: string, name: string, categories: Category[], scale: number, roughness: number, swatch: string, pattern: () => T.Pattern): MaterialDef => ({ id, name, categories, scale, roughness, swatch, pattern });
const paint = (id: string, name: string, color: string): MaterialDef => ({ ...def(id, name, ['wall'], 1.5, 0.92, color, () => T.speckle(color, 0.035, 64, 0.12)), plain: true });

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
  def('oakGrey', 'Grey-washed oak', ['floor', 'wall'], 1.6, 0.65, '#9d968b', () => T.planks('#a0998e')),
  def('oakWhite', 'Whitewashed pine', ['floor', 'wall'], 1.6, 0.7, '#e2d8c6', () => T.planks('#e4dac8')),
  def('ebony', 'Dark stained wood', ['floor'], 1.6, 0.45, '#3d2e24', () => T.planks('#42322a')),
  def('parquetDark', 'Smoked parquet', ['floor'], 1.8, 0.5, '#6d5038', () => T.parquet('#704f37')),
  def('checker', 'Black and white tile', ['floor'], 1.2, 0.4, '#8a8a88', () => T.checker('#e9e6e0', '#26272a', 4, '#bdbab4')),
  def('tileGreen', 'Green glazed tile', ['floor', 'wall'], 1, 0.25, '#5f8a74', () => T.tiles('#5f8a74', '#d2d4cc', 6, 6, 0.3, 0.012)),
  def('tileBlue', 'Blue glazed tile', ['wall'], 1, 0.25, '#3f6f9a', () => T.tiles('#3f6f9a', '#d8dad4', 6, 6, 0.3, 0.012)),
  def('terrazzo', 'Terrazzo', ['floor', 'wall'], 1.5, 0.4, '#e4ddd2', () => T.terrazzo('#e6e0d6', ['#b96a4c', '#6f7d72', '#2c2d30', '#d9b98a', '#9fa4a6'])),
  def('concreteDark', 'Polished dark concrete', ['floor', 'wall'], 2.5, 0.45, '#6c6b68', () => T.speckle('#6e6d6a', 0.14, 24, 0.1, 0.5)),
  def('carpetBlue', 'Blue carpet', ['floor'], 0.8, 1, '#4d5f78', () => T.speckle('#4f617a', 0.28, 128, 1)),
  def('carpetGrey', 'Grey carpet', ['floor'], 0.8, 1, '#7c7c7a', () => T.speckle('#7e7e7c', 0.28, 128, 1)),
  // Drawn as one pitch per room by materials/pitch.ts; this pattern is its swatch.
  def('pitchPaint', 'Football pitch', ['floor'], 2.8, 0.75, '#45924c', () => T.stripes('#3f8a46', '#4a9a52', 2, 0.5)),
  def('sisal', 'Sisal', ['floor'], 0.5, 1, '#c8b48e', () => T.pebbles('#b39d74', '#d8c6a0', 96)),
  paint('plasterOlive', 'Olive', '#8a8a5a'),
  paint('plasterBlush', 'Blush', '#e3c2b8'),
  paint('plasterMustard', 'Mustard', '#d2a64a'),
  paint('plasterForest', 'Forest green', '#3f5a4a'),
  paint('plasterLilac', 'Lilac', '#b8acc8'),
  paint('plasterTeal', 'Teal', '#3f7a7d'),
  paint('plasterBlack', 'Off-black', '#2b2b2d'),
  def('stripeSage', 'Striped wallpaper', ['wall'], 0.8, 0.9, '#c8cdb9', () => T.stripes('#d8dcc8', '#aab49a', 8, 0.5)),
  def('stripeBlue', 'Ticking stripe', ['wall'], 0.8, 0.9, '#d8dee6', () => T.stripes('#eef0f2', '#6f86a3', 10, 0.8)),
  def('brickYellow', 'Yellow stock brick', ['wall'], 1, 0.95, '#c9ab7a', () => T.brick('#c4a576', '#d8d0c0')),
  def('brickGrey', 'Grey brick', ['wall'], 1, 0.95, '#7d7b78', () => T.brick('#807e7b', '#b0aca4')),
  def('sidingSage', 'Sage cladding', ['wall'], 1.6, 0.8, '#9aa88e', () => T.boards('#9eac92', 10)),
  def('sidingNavy', 'Navy cladding', ['wall'], 1.6, 0.8, '#38475a', () => T.boards('#3b4a5e', 10)),
  def('charred', 'Charred timber', ['wall'], 1.6, 0.9, '#2a2725', () => T.boards('#2d2a28', 14)),
  def('roofGreen', 'Green metal', ['roof'], 2.4, 0.45, '#4f6b58', () => T.tiles('#526e5b', '#3a5042', 6, 1, 0.02, 0.015)),
  def('roofZinc', 'Zinc', ['roof'], 2.4, 0.4, '#8e9599', () => T.tiles('#90979b', '#6b7175', 5, 1, 0.02, 0.012)),
  def('roofThatch', 'Thatch', ['roof'], 1.5, 1, '#9a7f52', () => T.shingles('#9c8154', 24, 30)),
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
  def('marbleSlab', 'Marble worktop', [], 1.2, 0.2, '#ebe8e2', () => T.marbleSlab('#eeebe5', '#7f7e82')),
  def('paintFinish', 'Paint', [], 0.6, 0.5, '#f4f4f4', () => T.paintFinish()),
  def('brushed', 'Brushed metal', [], 0.35, 0.3, '#eeeeee', () => T.brushed()),
  def('pile', 'Rug pile', [], 0.3, 1, '#dddddd', () => T.pile()),
  def('leather', 'Leather', [], 0.5, 0.5, '#8a5a3c', () => T.leather()),
  def('wicker', 'Wicker', [], 0.24, 0.85, '#b8945f', () => T.wicker()),
  def('clothStripes', 'Striped cloth', [], 0.32, 1, '#cccccc', () => T.clothStripes()),
  def('clothChecks', 'Checked cloth', [], 0.32, 1, '#cccccc', () => T.clothChecks()),
  def('clothDots', 'Dotted cloth', [], 0.36, 1, '#cccccc', () => T.clothDots()),
  def('clothStars', 'Starry cloth', [], 0.4, 1, '#cccccc', () => T.clothStars()),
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

/** Furniture surfaces whose detail is too fine for the small texture. */
const FINE = new Set(['marbleSlab', 'brushed', 'clothStars', 'clothDots']);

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
    // Room finishes and the finest furniture surfaces get the larger texture.
    const maps = T.renderMaps(d.pattern(), d.categories.length || FINE.has(d.id) ? 512 : 256);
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
