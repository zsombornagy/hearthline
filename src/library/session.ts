/**
 * Connects the editor to the house library: which house is open, autosaving it,
 * keeping versions and thumbnails, and the actions of the Houses window.
 */
import { create } from 'zustand';
import { checkProject, createProject } from '../model/project';
import { sampleProject } from '../model/sample';
import type { Project } from '../model/types';
import { takeThumbnail } from '../scene/render';
import { useStore } from '../store/store';
import { download, fileName, saveHouse } from '../ui/files';
import { indexedDbBackend, memoryBackend, type HouseMeta, type VersionMeta } from './db';
import { isBackup, Library, uniqueName } from './library';
import { backupDue } from './reminder';

export type Dialog = { view: 'houses' } | { view: 'trash' } | { view: 'versions'; houseId: string };

interface LibraryState {
  houseId: string | null;
  houses: HouseMeta[];
  dialog: Dialog | null;
  /** False when nothing will survive a reload. */
  durable: boolean;
  busy: boolean;
  /** When "Back up all" last downloaded a file; 0 if never. */
  lastBackup: number;
  /** Days since the last backup, while a reminder to back up is showing. */
  reminder: number | null;
}

export const useLibrary = create<LibraryState>(() => ({ houseId: null, houses: [], dialog: null, durable: true, busy: false, lastBackup: 0, reminder: null }));

const CURRENT_KEY = 'hearthline.current';
const BACKUP_KEY = 'hearthline.lastBackup';
const SNOOZE_KEY = 'hearthline.backupSnoozed';
const stored = (key: string) => Number(storage()?.getItem(key)) || 0;
const SAVE_DELAY = 600;
const VERSION_GAP = 10 * 60_000;
const THUMBNAIL_GAP = 20_000;

let lib: Library;
let lastThumbnail = 0;
const storage = () => globalThis.localStorage;
const say = (message: string) => useStore.getState().set({ message });
const current = () => useLibrary.getState().houseId;

// Writes run one after another, so a switch never overtakes a save.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn);
  queue = next.catch(() => undefined);
  return next;
}

/** Act on the library, reporting failures in the status message. */
async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
  useLibrary.setState({ busy: true });
  try {
    return await serial(fn);
  } catch (e) {
    say((e as Error).message);
    return undefined;
  } finally {
    useLibrary.setState({ busy: false });
  }
}

async function refresh() {
  const houses = await lib.list();
  const lastBackup = stored(BACKUP_KEY);
  useLibrary.setState({ houses, lastBackup, reminder: backupDue(houses, lastBackup, stored(SNOOZE_KEY), Date.now()) });
}

/** Put the backup reminder off for a few days. */
export function snoozeReminder() {
  storage()?.setItem(SNOOZE_KEY, String(Date.now()));
  useLibrary.setState({ reminder: null });
}

// ── Autosave ──────────────────────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;

async function saveNow() {
  clearTimeout(timer);
  const id = current();
  if (!id || !dirty) return;
  dirty = false;
  try {
    if (!(await lib.save(id, useStore.getState().project))) return;
    channel?.postMessage({ saved: id });
    if (performance.now() - lastThumbnail > THUMBNAIL_GAP && !document.hidden) await thumbnail(id);
    await lib.addVersion(id, 'auto', VERSION_GAP);
  } catch {
    dirty = true;
    say('Autosave failed: browser storage is unavailable or full. Use Houses → Back up all to keep a copy.');
  }
}

/** Store pending changes now. */
export const flush = () => serial(saveNow);

async function thumbnail(id: string) {
  const image = takeThumbnail();
  if (!image) return;
  lastThumbnail = performance.now();
  await lib.touch(id, { thumbnail: image });
}

useStore.subscribe((s, prev) => {
  if (s.project === prev.project || !current()) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(flush, SAVE_DELAY);
});

if (typeof window !== 'undefined') {
  // Closing or hiding the tab saves straight away.
  window.addEventListener('pagehide', () => void flush());
  document.addEventListener('visibilitychange', () => document.hidden && void flush());
}

// Two tabs editing one house would overwrite each other's changes.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hearthline');
let warned = false;
if (channel)
  channel.onmessage = (e) => {
    if (e.data?.saved && e.data.saved === current() && !warned) {
      warned = true;
      say('This house is also open in another tab. Edit it in one tab only, or one will overwrite the other.');
    }
  };

// ── Opening houses ────────────────────────────────────────────────────────

/** Switch the editor to a stored house. Call inside `serial`. */
async function openInside(id: string) {
  await saveNow();
  const leaving = current();
  if (leaving && leaving !== id) await thumbnail(leaving).catch(() => undefined);
  const project = await lib.load(id);
  await lib.addVersion(id, 'opened');
  await lib.touch(id, { opened: Date.now() });
  storage()?.setItem(CURRENT_KEY, id);
  useLibrary.setState({ houseId: id });
  useStore.getState().replace(project);
  dirty = false;
  lastThumbnail = 0;
  // Once the scene has drawn the house, picture it for the house list.
  setTimeout(() => current() === id && !document.hidden && void serial(() => thumbnail(id)).catch(() => undefined), 3000);
  await refresh();
}

async function createAndOpen(project: Project, thumbnail?: string) {
  const meta = await lib.create(project, { thumbnail });
  await openInside(meta.id);
  return meta;
}

/** Find the browser's storage, bring in older saves and open the last house. */
export async function boot() {
  let backend;
  try {
    backend = await indexedDbBackend();
  } catch {
    backend = memoryBackend();
  }
  lib = new Library(backend);
  useLibrary.setState({ durable: backend.durable });
  await serial(async () => {
    try {
      const store = storage();
      if (store) await lib.importLegacy(store);
    } catch (e) {
      say(`Your earlier house could not be brought in: ${(e as Error).message}`);
    }
    const live = (await lib.list()).filter((h) => !h.deleted);
    const wanted = storage()?.getItem(CURRENT_KEY);
    const target = live.find((h) => h.id === wanted) ?? live.sort((a, b) => b.opened - a.opened)[0];
    if (target) await openInside(target.id);
    else await createAndOpen(sampleProject());
  }).catch((e) => {
    say(`Your houses could not be opened: ${(e as Error).message}`);
    useStore.getState().replace(sampleProject());
  });
  if (!backend.durable) say('This browser is not letting Hearthline store anything, so houses are lost on reload. Use Save to keep a file.');
  // Ask the browser not to clear the houses when it runs short of space.
  navigator.storage?.persist?.().catch(() => undefined);
  // Long sessions get the reminder too.
  setInterval(() => void serial(refresh).catch(() => undefined), 3_600_000);
}

// ── The Houses window ─────────────────────────────────────────────────────

export async function showHouses(dialog: Dialog = { view: 'houses' }) {
  useLibrary.setState({ dialog });
  await run(async () => {
    const id = current();
    if (id) await thumbnail(id);
    await saveNow();
    await refresh();
  });
}

export const closeHouses = () => useLibrary.setState({ dialog: null });

const done = () => closeHouses();

export const newHouse = () =>
  run(async () => {
    const names = (await lib.list()).filter((h) => !h.deleted).map((h) => h.name);
    await createAndOpen(createProject(uniqueName('Untitled', names)));
    done();
  });

export const newSample = () =>
  run(async () => {
    await createAndOpen(sampleProject());
    done();
  });

export const openHouse = (id: string) =>
  run(async () => {
    if (id !== current()) await openInside(id);
    done();
  });

/** Open a house file as a new house, or add every house in a backup. */
export const importFile = (file: File) =>
  run(async () => {
    if (file.size > 200_000_000) throw new Error('That file is too large to be a house file.');
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error('The file is not valid JSON.');
    }
    if (isBackup(data)) {
      const { added, skipped, broken } = await lib.importBackup(data);
      await refresh();
      const parts = [`${added} ${added === 1 ? 'house' : 'houses'} added from the backup`];
      if (skipped) parts.push(`${skipped} already here`);
      if (broken) parts.push(`${broken} could not be read`);
      say(`${parts.join(', ')}.`);
      return;
    }
    await createAndOpen(checkProject(data));
    say('');
    done();
  });

export const downloadHouse = (id: string) =>
  run(async () => {
    const project = id === current() ? useStore.getState().project : await lib.load(id);
    saveHouse(project, project.name);
  });

export const backupAll = () =>
  run(async () => {
    await saveNow();
    const backup = await lib.exportBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
    const day = new Date().toISOString().slice(0, 10);
    download(fileName(`Hearthline backup ${day}`, 'json'), url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    storage()?.setItem(BACKUP_KEY, String(Date.now()));
    await refresh();
  });

export const renameHouse = (id: string, name: string) =>
  run(async () => {
    if (!name.trim()) return;
    if (id === current()) {
      useStore.getState().mutate((p) => ({ ...p, name: name.trim() }));
      dirty = true;
      await saveNow();
    } else await lib.rename(id, name);
    await refresh();
  });

export const duplicateHouse = (id: string) =>
  run(async () => {
    await saveNow();
    await lib.duplicate(id);
    await refresh();
  });

export const trashHouse = (id: string) =>
  run(async () => {
    await saveNow();
    await lib.trash(id);
    if (id === current()) {
      const next = (await lib.list()).filter((h) => !h.deleted).sort((a, b) => b.opened - a.opened)[0];
      useLibrary.setState({ houseId: null });
      if (next) await openInside(next.id);
      else await createAndOpen(createProject('Untitled'));
    }
    await refresh();
  });

export const restoreHouse = (id: string) =>
  run(async () => {
    await lib.untrash(id);
    await refresh();
  });

export const purgeHouse = (id: string) =>
  run(async () => {
    await lib.purge(id);
    await refresh();
  });

export const emptyTrash = () =>
  run(async () => {
    await lib.emptyTrash();
    await refresh();
  });

export const listVersions = async (houseId: string): Promise<VersionMeta[]> => (await run(async () => lib.versions(houseId))) ?? [];

export const restoreVersion = (versionId: string) =>
  run(async () => {
    await saveNow();
    const { houseId, project } = await lib.restoreVersion(versionId);
    if (houseId === current()) {
      useStore.getState().replace(project);
      dirty = false;
      await refresh();
    } else await openInside(houseId);
    done();
  });

export const copyVersion = (versionId: string, label: string) =>
  run(async () => {
    const meta = await lib.copyVersion(versionId, label);
    await openInside(meta.id);
    done();
  });
