/**
 * The person's own pictures as the editor sees them: the list, adding a
 * picture from a file, renaming, resizing and deleting. They are stored by
 * the library (`pictures` table) and drawn by materials/pictures.ts.
 */
import { create } from 'zustand';
import { setPictures } from '../materials/pictures';
import type { PictureRow } from './db';
import { DEFAULT_PICTURE_SIZE, pictureId, PICTURE_SIZES } from './pictures';
import { library, run } from './session';

export type PictureMeta = Omit<PictureRow, 'bytes'> & { url: string };

interface PicturesState {
  list: PictureMeta[];
  /** Goes up whenever a picture is added, changed or deleted, so furniture using one is built again. */
  version: number;
  /** Whether the My pictures window is open. */
  managing: boolean;
}
export const useMyPictures = create<PicturesState>(() => ({ list: [], version: 0, managing: false }));

/** Pictures are shrunk to at most this many pixels across, which is plenty for a texture and keeps them small. */
export const MAX_PIXELS = 1024;
/** Files larger than this are not even opened. */
const MAX_FILE = 40_000_000;

/** Read the pictures from the library and make them drawable. */
export async function loadPictures() {
  const rows = await library().pictures();
  const old = new Map(useMyPictures.getState().list.map((p) => [p.id, p]));
  const list = rows.map(({ bytes, ...row }) => {
    // An unchanged image keeps its address, so its texture is not loaded again.
    const was = old.get(row.id);
    return { ...row, url: was?.url ?? URL.createObjectURL(new Blob([bytes], { type: row.type })) };
  });
  const kept = new Set(list.map((p) => p.url));
  for (const p of old.values()) if (!kept.has(p.url)) URL.revokeObjectURL(p.url);
  setPictures(list);
  useMyPictures.setState((s) => ({ list, version: s.version + 1 }));
}

/** The picture in a file, made at most MAX_PIXELS across, as JPEG. */
async function shrink(file: File): Promise<{ bytes: ArrayBuffer; width: number; height: number }> {
  if (file.size > MAX_FILE) throw new Error(`${file.name} is too large; pick a picture under 40 MB.`);
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not a picture Hearthline can read. JPEG, PNG and WebP work.`);
  }
  const scale = Math.min(1, MAX_PIXELS / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  // Transparent parts become white, as JPEG has no transparency.
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, width, height);
  g.drawImage(image, 0, 0, width, height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error(`${file.name} could not be made into a texture.`);
  return { bytes: await blob.arrayBuffer(), width, height };
}

/** Add pictures from files; returns the ids of those added or already here, in order. */
export const addPictures = async (files: File[]): Promise<string[]> =>
  (await run(async () => {
    const ids: string[] = [];
    for (const file of files) {
      const { bytes, width, height } = await shrink(file);
      const id = await pictureId(bytes);
      const name = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 80) || 'Picture';
      await library().addPicture({ id, name, size: DEFAULT_PICTURE_SIZE, width, height, type: 'image/jpeg', bytes, added: Date.now() });
      ids.push(id);
    }
    await loadPictures();
    return ids;
  })) ?? [];

export const renamePicture = (id: string, name: string) =>
  run(async () => {
    if (!name.trim()) return;
    await library().changePicture(id, { name: name.trim().slice(0, 80) });
    await loadPictures();
  });

/** Set how many metres a picture covers across. */
export const resizePicture = (id: string, size: number) =>
  run(async () => {
    await library().changePicture(id, { size: Math.min(PICTURE_SIZES.max, Math.max(PICTURE_SIZES.min, Number(size.toFixed(2)))) });
    await loadPictures();
  });

/** The names of the houses that use a picture, to warn before deleting it. */
export const housesUsing = async (id: string) => (await run(() => library().housesUsing(id))) ?? [];

/** Delete a picture. Parts that used it go back to how they were. */
export const deletePicture = (id: string) =>
  run(async () => {
    await library().removePicture(id);
    await loadPictures();
  });
