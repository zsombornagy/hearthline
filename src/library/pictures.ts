/**
 * Pictures of the person's own, used as textures. They are kept once in the
 * `pictures` table; houses only name them, as the finish `picture:<id>` of a
 * furniture part. House files and backups carry the pictures they need as
 * base64 data URLs, so they open complete on another computer.
 * See docs/storage.md.
 */
import type { Project } from '../model/types';
import type { PictureRow } from './db';

/** Finishes that are pictures start with this, followed by the picture's id. */
export const PICTURE_FINISH = 'picture:';
export const pictureFinish = (id: string) => `${PICTURE_FINISH}${id}`;
export const pictureOf = (finish: string | undefined) => (finish?.startsWith(PICTURE_FINISH) ? finish.slice(PICTURE_FINISH.length) : undefined);

/** Real size of a new picture, in metres across. */
export const DEFAULT_PICTURE_SIZE = 1;
export const PICTURE_SIZES = { min: 0.05, max: 10 };

/** A picture as it is written in a file: the row with its image as a data URL. */
export interface PictureFile {
  id: string;
  name: string;
  size: number;
  width: number;
  height: number;
  added?: number;
  /** `data:image/…;base64,…` */
  data: string;
}

/** The id of a picture, from a hash of its bytes. */
export async function pictureId(bytes: ArrayBuffer) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `p${[...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function toBase64(bytes: ArrayBuffer) {
  const all = new Uint8Array(bytes);
  let text = '';
  // In slices, as a long argument list overflows the stack.
  for (let i = 0; i < all.length; i += 0x8000) text += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return btoa(text);
}

function fromBase64(text: string) {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

export const toFile = (row: PictureRow): PictureFile => ({
  id: row.id,
  name: row.name,
  size: row.size,
  width: row.width,
  height: row.height,
  added: row.added,
  data: `data:${row.type};base64,${toBase64(row.bytes)}`,
});

const num = (n: unknown, lo: number, hi: number) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;

/**
 * A picture read from a file, checked: the id must match the image, so a
 * file cannot put a different image under an id already in use. Undefined
 * when anything is wrong with it.
 */
export async function fromFile(p: unknown, now: number): Promise<PictureRow | undefined> {
  if (!p || typeof p !== 'object') return undefined;
  const f = p as Partial<PictureFile>;
  const match = typeof f.data === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(f.data) : null;
  if (!match || typeof f.id !== 'string' || !num(f.width, 1, 16384) || !num(f.height, 1, 16384)) return undefined;
  let bytes: ArrayBuffer;
  try {
    bytes = fromBase64(match[2]);
  } catch {
    return undefined;
  }
  if ((await pictureId(bytes)) !== f.id) return undefined;
  return {
    id: f.id,
    name: typeof f.name === 'string' && f.name.trim() ? f.name.trim().slice(0, 80) : 'Picture',
    size: num(f.size, PICTURE_SIZES.min, PICTURE_SIZES.max) ? f.size! : DEFAULT_PICTURE_SIZE,
    width: f.width!,
    height: f.height!,
    type: match[1],
    bytes,
    added: num(f.added, 0, Infinity) ? f.added! : now,
  };
}

/** The ids of the pictures a house uses. */
export function picturesIn(project: Project): Set<string> {
  const ids = new Set<string>();
  for (const f of project.floors) for (const i of f.items) for (const part of Object.values(i.parts ?? {})) {
    const id = pictureOf(part.finish);
    if (id) ids.add(id);
  }
  return ids;
}

/** A house file: the house, and the pictures it uses. */
export type HouseFile = Project & { pictures?: PictureFile[] };

/** Split a house file into the house and its pictures. */
export function splitHouseFile(data: unknown): { project: unknown; pictures: unknown[] } {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { project: data, pictures: [] };
  const { pictures, ...project } = data as { pictures?: unknown };
  return { project, pictures: Array.isArray(pictures) ? pictures : [] };
}
