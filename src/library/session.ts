/**
 * Connects the editor to the house library: which house is open, autosaving it,
 * and keeping its versions and picture up to date. The Houses window's commands
 * are in `commands.ts`.
 */
import { create } from 'zustand';
import { sampleProject } from '../model/sample';
import type { Project } from '../model/types';
import { useStore } from '../store/store';
import { indexedDbBackend, memoryBackend, type Backend, type HouseMeta } from './db';
import { Library } from './library';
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

const initial: LibraryState = { houseId: null, houses: [], dialog: null, durable: true, busy: false, lastBackup: 0, reminder: null };
export const useLibrary = create<LibraryState>(() => initial);

export const KEYS = {
  current: 'hearthline.current',
  lastBackup: 'hearthline.lastBackup',
  snoozed: 'hearthline.backupSnoozed',
};
export const TIMING = {
  /** Wait this long after the last edit before saving. */
  save: 600,
  /** Keep a version at most this often while editing. */
  version: 10 * 60_000,
  /** Picture the house at most this often while editing. */
  thumbnail: 20_000,
};

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

/** What the session runs against; tests swap these out. */
interface Environment {
  library: Library;
  storage: KeyValue | undefined;
  /** A small picture of the current view, if there is one to take. */
  thumbnail: () => string | undefined;
  /** True while the page is in a background tab. */
  hidden: () => boolean;
}

let env: Environment = {
  library: new Library(memoryBackend()),
  storage: globalThis.localStorage,
  thumbnail: () => undefined,
  hidden: () => typeof document !== 'undefined' && document.hidden,
};
export const library = () => env.library;
export const storage = () => env.storage;
export const stored = (key: string) => Number(env.storage?.getItem(key)) || 0;
export const say = (message: string) => useStore.getState().set({ message });
export const currentId = () => useLibrary.getState().houseId;

// ── Running commands ──────────────────────────────────────────────────────

let queue: Promise<unknown> = Promise.resolve();
/** Run library work one job after another, so opening a house never overtakes a save. */
export function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn);
  queue = next.catch(() => undefined);
  return next;
}

/** Run a command in turn, reporting a failure in the status message. */
export async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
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

/** Reload the house list and whether a backup is due. */
export async function refresh() {
  const houses = await env.library.list();
  const lastBackup = stored(KEYS.lastBackup);
  useLibrary.setState({ houses, lastBackup, reminder: backupDue(houses, lastBackup, stored(KEYS.snoozed), Date.now()) });
}

// ── Autosave ──────────────────────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;
let lastThumbnail = 0;

/** Store the open house if it changed. Call inside `serial`. */
export async function saveNow() {
  clearTimeout(timer);
  const id = currentId();
  if (!id || !dirty) return;
  dirty = false;
  try {
    if (!(await env.library.save(id, useStore.getState().project))) return;
    channel?.postMessage({ saved: id });
    if (performance.now() - lastThumbnail > TIMING.thumbnail && !env.hidden()) await picture(id);
    await env.library.addVersion(id, 'auto', TIMING.version);
  } catch {
    dirty = true;
    say('Autosave failed: browser storage is unavailable or full. Use Houses → Back up all to keep a copy.');
  }
}

/** Store pending changes now. */
export const flush = () => serial(saveNow);

/** Store a picture of the current view as the house's thumbnail. */
export async function picture(id: string) {
  const image = env.thumbnail();
  if (!image) return;
  lastThumbnail = performance.now();
  await env.library.touch(id, { thumbnail: image });
}

/** The open house was just changed in the editor: it will need saving. */
export function markChanged() {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(flush, TIMING.save);
}

useStore.subscribe((s, prev) => {
  if (s.project !== prev.project && currentId()) markChanged();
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
    if (warned || !e.data?.saved || e.data.saved !== currentId()) return;
    warned = true;
    say('This house is also open in another tab. Edit it in one tab only, or one will overwrite the other.');
  };

// ── Opening houses ────────────────────────────────────────────────────────

/** Show a project in the editor as the open house, without marking it changed. */
export function show(id: string, project: Project) {
  useLibrary.setState({ houseId: id });
  useStore.getState().replace(project);
  dirty = false;
  clearTimeout(timer);
}

/** Switch the editor to a stored house. Call inside `serial`. */
export async function openInside(id: string) {
  await saveNow();
  const leaving = currentId();
  if (leaving && leaving !== id) await picture(leaving).catch(() => undefined);
  const project = await env.library.load(id);
  await env.library.addVersion(id, 'opened');
  await env.library.touch(id, { opened: Date.now() });
  env.storage?.setItem(KEYS.current, id);
  show(id, project);
  lastThumbnail = 0;
  // Once the scene has drawn the house, picture it for the house list.
  setTimeout(() => currentId() === id && !env.hidden() && void serial(() => picture(id)).catch(() => undefined), 3000);
  await refresh();
}

/** Add a house to the library and open it. Call inside `serial`. */
export async function createAndOpen(project: Project, thumbnail?: string) {
  const meta = await env.library.create(project, { thumbnail });
  await openInside(meta.id);
  return meta;
}

/** The house to open after `id` goes away: the one opened most recently. */
export async function nextHouse(): Promise<HouseMeta | undefined> {
  return (await env.library.list()).filter((h) => !h.deleted).sort((a, b) => b.opened - a.opened)[0];
}

/**
 * Find the browser's storage, bring in the house saved by older versions, and
 * open the last house (or the sample, the very first time).
 */
export async function boot(options: Partial<Omit<Environment, 'library'>> & { backend?: Backend } = {}) {
  let backend = options.backend;
  if (!backend) {
    try {
      backend = await indexedDbBackend();
    } catch {
      backend = memoryBackend();
    }
  }
  const { backend: _, ...rest } = options;
  env = { ...env, ...rest, library: new Library(backend) };
  useLibrary.setState({ ...initial, durable: backend.durable });
  await serial(async () => {
    try {
      if (env.storage) await env.library.importLegacy(env.storage);
    } catch (e) {
      say(`Your earlier house could not be brought in: ${(e as Error).message}`);
    }
    const live = (await env.library.list()).filter((h) => !h.deleted);
    const wanted = env.storage?.getItem(KEYS.current);
    const target = live.find((h) => h.id === wanted) ?? (await nextHouse());
    if (target) await openInside(target.id);
    else await createAndOpen(sampleProject());
  }).catch((e) => {
    say(`Your houses could not be opened: ${(e as Error).message}`);
    useStore.getState().replace(sampleProject());
  });
  if (!backend.durable) say('This browser is not letting Hearthline store anything, so houses are lost on reload. Use Save to keep a file.');
  if (typeof window !== 'undefined') {
    // Ask the browser not to clear the houses when it runs short of space.
    navigator.storage?.persist?.().catch(() => undefined);
    // Long sessions get the backup reminder too.
    setInterval(() => void serial(refresh).catch(() => undefined), 3_600_000);
  }
}
