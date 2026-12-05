/**
 * Downloads the CC0 textures from Poly Haven (https://polyhaven.com) into
 * public/assets and writes the manifest the app reads. The files are committed,
 * so this only needs running again after the list below changes.
 *
 *   npm run assets
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

/** App material id → Poly Haven texture, with an optional colour tint. */
const TEXTURES = {
  oak: { asset: 'oak_wood_planks' },
  walnut: { asset: 'wood_floor', tint: '#9c8274' },
  parquet: { asset: 'herringbone_parquet' },
  tileSlate: { asset: 'large_floor_tiles_02' },
  stone: { asset: 'marble_01' },
  brickRed: { asset: 'red_brick_03' },
  cedar: { asset: 'planks_brown_10' },
  roofSlate: { asset: 'grey_roof_tiles_02', tint: '#868e9b' },
  roofClay: { asset: 'clay_roof_tiles_02' },
  roofShake: { asset: 'roof_slates_02', tint: '#a98866' },
  soil: { asset: 'farm_soil' },
  gravel: { asset: 'gravel_stones', tint: '#fff6e6' },
  paving: { asset: 'floor_tiles_02' },
};
const MAPS = { color: ['Diffuse', 'diff'], normal: ['nor_gl', 'nor'], rough: ['Rough', 'rough'] };
const ROOT = new URL('../public/assets/', import.meta.url);

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'hearthline-asset-fetch/1.0' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

const manifest = { textures: {} };
const credits = [];
for (const [id, { asset, tint }] of Object.entries(TEXTURES)) {
  const files = await (await get(`https://api.polyhaven.com/files/${asset}`)).json();
  const info = await (await get(`https://api.polyhaven.com/info/${asset}`)).json();
  const entry = { scale: Math.round(info.dimensions[0]) / 1000, ...(tint && { tint }) };
  await mkdir(new URL(`textures/${asset}/`, ROOT), { recursive: true });
  for (const [kind, [group, short]] of Object.entries(MAPS)) {
    const source = files[group]?.['1k']?.jpg;
    if (!source) throw new Error(`${asset} has no ${group} map`);
    const bytes = Buffer.from(await (await get(source.url)).arrayBuffer());
    if (createHash('md5').update(bytes).digest('hex') !== source.md5) throw new Error(`Checksum mismatch: ${source.url}`);
    entry[kind] = `textures/${asset}/${short}.jpg`;
    await writeFile(new URL(entry[kind], ROOT), bytes);
  }
  manifest.textures[id] = entry;
  credits.push(`- [${info.name}](https://polyhaven.com/a/${asset}) by ${Object.keys(info.authors).join(', ')}`);
  console.log(`${id}: ${asset} (${entry.scale} m)`);
}
await writeFile(new URL('manifest.json', ROOT), `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(new URL('CREDITS.md', ROOT), `# Textures\n\nFrom [Poly Haven](https://polyhaven.com), released under CC0.\n\n${credits.join('\n')}\n`);
