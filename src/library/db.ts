/**
 * The tables the house library keeps, behind a small key-value interface so the
 * library logic runs the same on IndexedDB in the browser and in memory in tests.
 * The layout is documented in docs/storage.md.
 */

/** One row of `houses`: everything the house list shows, without the house itself. */
export interface HouseMeta {
  id: string;
  name: string;
  /** Milliseconds since 1970. */
  created: number;
  /** Last change to the house itself. */
  updated: number;
  /** Last time it was opened, to reopen the latest one. */
  opened: number;
  /** When it was moved to the trash; missing while it is not in the trash. */
  deleted?: number;
  /** A small JPEG data URL of the view. */
  thumbnail?: string;
  /** `Project.version` of the stored house. */
  format: number;
}

/** One row of `houseData`: the house as JSON text, keyed by the house id. */
export interface HouseData {
  id: string;
  json: string;
}

export type VersionReason = 'auto' | 'opened' | 'before-restore';

/** One row of `versions`: an earlier state of a house, without the house itself. */
export interface VersionMeta {
  id: string;
  houseId: string;
  at: number;
  reason: VersionReason;
  name: string;
  thumbnail?: string;
}

/** One row of `versionData`: that earlier house as JSON text, keyed by the version id. */
export interface VersionData {
  id: string;
  json: string;
}

/** One row of `pictures`: a picture of the person's own, used as a texture. */
export interface PictureRow {
  /** Made from the image itself, so the same picture is kept once: `p` and 16 hex digits. */
  id: string;
  name: string;
  /** Metres the picture covers across when laid on a surface. */
  size: number;
  /** Pixels. */
  width: number;
  height: number;
  /** MIME type of `bytes`, such as `image/jpeg`. */
  type: string;
  bytes: ArrayBuffer;
  added: number;
}

export interface Tables {
  houses: HouseMeta;
  houseData: HouseData;
  versions: VersionMeta;
  versionData: VersionData;
  pictures: PictureRow;
}
export type Table = keyof Tables;
export const TABLES: Table[] = ['houses', 'houseData', 'versions', 'versionData', 'pictures'];

export interface Backend {
  /** True when what is written survives a reload. */
  readonly durable: boolean;
  get<T extends Table>(table: T, id: string): Promise<Tables[T] | undefined>;
  all<T extends Table>(table: T): Promise<Tables[T][]>;
  /** Write rows, all or none. */
  put(rows: { [T in Table]?: Tables[T][] }): Promise<void>;
  /** Delete rows by id, all or none. */
  remove(rows: { [T in Table]?: string[] }): Promise<void>;
}

/** Keeps everything in memory: for tests, and when the browser offers no storage. */
export function memoryBackend(): Backend {
  const data = Object.fromEntries(TABLES.map((t) => [t, new Map<string, unknown>()])) as Record<Table, Map<string, any>>;
  return {
    durable: false,
    get: async (table, id) => structuredClone(data[table].get(id)),
    all: async (table) => [...data[table].values()].map((r) => structuredClone(r)),
    put: async (rows) => {
      for (const [t, list] of Object.entries(rows)) for (const r of list!) data[t as Table].set(r.id, structuredClone(r));
    },
    remove: async (rows) => {
      for (const [t, ids] of Object.entries(rows)) for (const id of ids!) data[t as Table].delete(id);
    },
  };
}

export const DB_NAME = 'hearthline';
/** Bump together with an upgrade step in `onupgradeneeded` when tables change. */
export const DB_VERSION = 2;

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Storage write was cancelled.'));
  });

export async function indexedDbBackend(): Promise<Backend> {
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const db = request.result;
    // Version 1: the four house tables; version 2 adds `pictures`. Each is keyed by `id`.
    for (const t of TABLES) if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: 'id' });
  };
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close the other Hearthline tabs and reload.'));
  });
  // Another tab upgrading the database needs this one to let go.
  db.onversionchange = () => db.close();
  return {
    durable: true,
    get: (table, id) => done(db.transaction(table).objectStore(table).get(id)),
    all: (table) => done(db.transaction(table).objectStore(table).getAll()),
    put: (rows) => {
      const tx = db.transaction(Object.keys(rows) as Table[], 'readwrite');
      for (const [t, list] of Object.entries(rows)) for (const r of list!) tx.objectStore(t).put(r);
      return finished(tx);
    },
    remove: (rows) => {
      const tx = db.transaction(Object.keys(rows) as Table[], 'readwrite');
      for (const [t, ids] of Object.entries(rows)) for (const id of ids!) tx.objectStore(t).delete(id);
      return finished(tx);
    },
  };
}
