/**
 * Every house the person has made in this browser: the house list, earlier
 * versions of each house, the trash, and backup files. Nothing here deletes a
 * house except `purge` and `emptyTrash`, which only take houses already in the trash.
 * The stored layout and the file formats are documented in docs/storage.md.
 */
import { uid } from '../model/id';
import { PROJECT_VERSION } from '../model/migrate';
import { checkProject, parseProject } from '../model/project';
import type { Project } from '../model/types';
import type { Backend, HouseMeta, PictureRow, VersionMeta, VersionReason } from './db';
import { fromFile, picturesIn, toFile, type HouseFile, type PictureFile } from './pictures';
import { versionsToPrune } from './retention';

export const BACKUP_FORMAT = 1;

export interface BackupHouse {
  id: string;
  name: string;
  created: number;
  updated: number;
  deleted?: number;
  thumbnail?: string;
  project: Project;
}

/** A file holding all of a person's houses. */
export interface Backup {
  app: 'hearthline';
  kind: 'backup';
  format: number;
  /** ISO date and time. */
  exported: string;
  houses: BackupHouse[];
  /** Every picture of the person's own; added in 0.7.0, so older backups have none. */
  pictures?: PictureFile[];
}

export const isBackup = (data: any): data is Backup => data?.app === 'hearthline' && data?.kind === 'backup';

/** `base`, or `base 2`, `base 3`… whichever is not taken yet. */
export function uniqueName(base: string, taken: Iterable<string>) {
  const names = new Set(taken);
  const stem = base.trim().replace(/ \d+$/, '') || 'Untitled';
  if (!names.has(base.trim()) && base.trim()) return base.trim();
  for (let n = 2; ; n++) if (!names.has(`${stem} ${n}`)) return `${stem} ${n}`;
}

const byNewest = <T extends { at: number }>(a: T, b: T) => b.at - a.at;

export class Library {
  constructor(
    readonly backend: Backend,
    readonly now: () => number = Date.now,
  ) {}

  /** Every house, the trash included, most recently changed first. */
  async list(): Promise<HouseMeta[]> {
    return (await this.backend.all('houses')).sort((a, b) => b.updated - a.updated);
  }

  async meta(id: string) {
    const meta = await this.backend.get('houses', id);
    if (!meta) throw new Error('That house no longer exists.');
    return meta;
  }

  async load(id: string): Promise<Project> {
    const data = await this.backend.get('houseData', id);
    if (!data) throw new Error('That house no longer exists.');
    return parseProject(data.json);
  }

  private async takenNames() {
    return (await this.backend.all('houses')).filter((h) => !h.deleted).map((h) => h.name);
  }

  /** Add a house as a new entry, never replacing another. Its name is made unique. */
  async create(project: Project, options: { thumbnail?: string } = {}): Promise<HouseMeta> {
    const now = this.now();
    const name = uniqueName(project.name, await this.takenNames());
    const meta: HouseMeta = { id: uid('h'), name, created: now, updated: now, opened: now, format: PROJECT_VERSION, thumbnail: options.thumbnail };
    await this.backend.put({ houses: [meta], houseData: [{ id: meta.id, json: JSON.stringify({ ...project, name }) }] });
    return meta;
  }

  /** Store the house's current state. Returns false when nothing had changed. */
  async save(id: string, project: Project): Promise<boolean> {
    const meta = await this.meta(id);
    const json = JSON.stringify(project);
    const before = await this.backend.get('houseData', id);
    if (before?.json === json) return false;
    await this.backend.put({ houses: [{ ...meta, name: project.name, updated: this.now(), format: project.version }], houseData: [{ id, json }] });
    return true;
  }

  async touch(id: string, patch: Partial<Pick<HouseMeta, 'opened' | 'thumbnail'>>) {
    await this.backend.put({ houses: [{ ...(await this.meta(id)), ...patch }] });
  }

  async rename(id: string, name: string) {
    const project = await this.load(id);
    await this.save(id, { ...project, name: name.trim() || project.name });
  }

  async duplicate(id: string) {
    const meta = await this.meta(id);
    return this.create(await this.load(id), { thumbnail: meta.thumbnail });
  }

  // ── Versions ────────────────────────────────────────────────────────────

  /** Earlier versions of a house, newest first. */
  async versions(houseId: string): Promise<VersionMeta[]> {
    return (await this.backend.all('versions')).filter((v) => v.houseId === houseId).sort(byNewest);
  }

  /**
   * Keep the house's stored state as a version, unless it matches the newest
   * version or that one is younger than `minGap` milliseconds. Prunes old versions.
   */
  async addVersion(houseId: string, reason: VersionReason, minGap = 0): Promise<VersionMeta | null> {
    const meta = await this.meta(houseId);
    const data = await this.backend.get('houseData', houseId);
    if (!data) return null;
    const versions = await this.versions(houseId);
    const newest = versions[0];
    const now = this.now();
    if (newest && now - newest.at < minGap) return null;
    if (newest && (await this.backend.get('versionData', newest.id))?.json === data.json) return null;
    const version: VersionMeta = { id: uid('v'), houseId, at: now, reason, name: meta.name, thumbnail: meta.thumbnail };
    await this.backend.put({ versions: [version], versionData: [{ id: version.id, json: data.json }] });
    const prune = versionsToPrune([version, ...versions], now);
    if (prune.length) await this.backend.remove({ versions: prune, versionData: prune });
    return version;
  }

  async loadVersion(versionId: string): Promise<Project> {
    const data = await this.backend.get('versionData', versionId);
    if (!data) throw new Error('That version no longer exists.');
    return parseProject(data.json);
  }

  /** Put a house back the way it was. What it was just before is kept as a version too. */
  async restoreVersion(versionId: string): Promise<{ houseId: string; project: Project }> {
    const version = await this.backend.get('versions', versionId);
    if (!version) throw new Error('That version no longer exists.');
    const project = await this.loadVersion(versionId);
    await this.addVersion(version.houseId, 'before-restore');
    await this.save(version.houseId, project);
    await this.touch(version.houseId, { thumbnail: version.thumbnail });
    return { houseId: version.houseId, project };
  }

  /** Make a new house from an earlier version, leaving the original alone. */
  async copyVersion(versionId: string, label: string) {
    const version = await this.backend.get('versions', versionId);
    const project = await this.loadVersion(versionId);
    return this.create({ ...project, name: `${project.name} (${label})` }, { thumbnail: version?.thumbnail });
  }

  // ── Trash ───────────────────────────────────────────────────────────────

  async trash(id: string) {
    await this.backend.put({ houses: [{ ...(await this.meta(id)), deleted: this.now() }] });
  }

  async untrash(id: string) {
    const { deleted: _, ...meta } = await this.meta(id);
    const name = uniqueName(meta.name, await this.takenNames());
    await this.backend.put({ houses: [{ ...meta, name }] });
    if (name !== meta.name) await this.rename(id, name);
  }

  /** Delete a house in the trash for good, with all its versions. */
  async purge(id: string) {
    const meta = await this.meta(id);
    if (!meta.deleted) throw new Error('Only houses in the trash can be deleted for good.');
    const versions = (await this.versions(id)).map((v) => v.id);
    await this.backend.remove({ houses: [id], houseData: [id], ...(versions.length ? { versions, versionData: versions } : {}) });
  }

  async emptyTrash() {
    for (const h of await this.list()) if (h.deleted) await this.purge(h.id);
  }

  // ── Pictures ────────────────────────────────────────────────────────────

  /** The person's own pictures, oldest first. */
  async pictures(): Promise<PictureRow[]> {
    return (await this.backend.all('pictures')).sort((a, b) => a.added - b.added);
  }

  /** Keep a picture; false when the same picture is already here. */
  async addPicture(row: PictureRow): Promise<boolean> {
    if (await this.backend.get('pictures', row.id)) return false;
    await this.backend.put({ pictures: [row] });
    return true;
  }

  async changePicture(id: string, change: Partial<Pick<PictureRow, 'name' | 'size'>>) {
    const row = await this.backend.get('pictures', id);
    if (!row) throw new Error('That picture no longer exists.');
    await this.backend.put({ pictures: [{ ...row, ...change }] });
  }

  async removePicture(id: string) {
    await this.backend.remove({ pictures: [id] });
  }

  /** Names of the houses that use a picture, those in the trash included. */
  async housesUsing(id: string): Promise<string[]> {
    const names: string[] = [];
    for (const h of await this.list()) if (picturesIn(await this.load(h.id)).has(id)) names.push(h.name);
    return names;
  }

  /** Add the pictures from a file that are not here yet; returns how many were added. Broken ones are left out. */
  async takePictures(list: unknown[]): Promise<number> {
    let added = 0;
    for (const p of list) {
      const row = await fromFile(p, this.now());
      if (row && (await this.addPicture(row))) added++;
    }
    return added;
  }

  /** A house with the pictures it uses, to save as a file. */
  async houseFile(project: Project): Promise<HouseFile> {
    const pictures: PictureFile[] = [];
    for (const id of picturesIn(project)) {
      const row = await this.backend.get('pictures', id);
      if (row) pictures.push(toFile(row));
    }
    return pictures.length ? { ...project, pictures } : project;
  }

  // ── Files ───────────────────────────────────────────────────────────────

  /** Every house, the trash included, without earlier versions. */
  async exportBackup(): Promise<Backup> {
    const houses: BackupHouse[] = [];
    for (const h of await this.list()) {
      const { id, name, created, updated, deleted, thumbnail } = h;
      houses.push({ id, name, created, updated, deleted, thumbnail, project: await this.load(id) });
    }
    const pictures = (await this.pictures()).map(toFile);
    return { app: 'hearthline', kind: 'backup', format: BACKUP_FORMAT, exported: new Date(this.now()).toISOString(), houses, ...(pictures.length ? { pictures } : {}) };
  }

  /**
   * Add the houses in a backup. A house already here unchanged is skipped; one
   * that differs comes in as a separate house, so nothing here is overwritten.
   */
  async importBackup(backup: Backup): Promise<{ added: number; skipped: number; broken: number; pictures: number }> {
    if (!Number.isInteger(backup.format) || backup.format > BACKUP_FORMAT) throw new Error('This backup was made with a newer version of Hearthline. Reload the page to update.');
    if (!Array.isArray(backup.houses)) throw new Error('Not a valid backup file.');
    // Pictures first, so the houses that use them open with them.
    const result = { added: 0, skipped: 0, broken: 0, pictures: await this.takePictures(Array.isArray(backup.pictures) ? backup.pictures : []) };
    for (const h of backup.houses) {
      let project: Project;
      try {
        project = checkProject(h.project);
      } catch {
        result.broken++;
        continue;
      }
      const existing = typeof h.id === 'string' ? await this.backend.get('houseData', h.id) : undefined;
      // The same house, though it may have been renamed here to keep names apart.
      if (existing && existing.json === JSON.stringify({ ...project, name: JSON.parse(existing.json).name })) {
        result.skipped++;
        continue;
      }
      if (existing || typeof h.id !== 'string') {
        await this.create(project, { thumbnail: h.thumbnail });
      } else {
        const now = this.now();
        const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : now);
        // A house of the same name already here keeps its name; this one is numbered.
        const name = h.deleted ? project.name : uniqueName(project.name, await this.takenNames());
        const meta: HouseMeta = {
          id: h.id,
          name,
          created: num(h.created),
          updated: num(h.updated),
          opened: 0,
          format: project.version,
          thumbnail: typeof h.thumbnail === 'string' && h.thumbnail.startsWith('data:image/') ? h.thumbnail : undefined,
          ...(h.deleted ? { deleted: num(h.deleted) } : {}),
        };
        await this.backend.put({ houses: [meta], houseData: [{ id: h.id, json: JSON.stringify({ ...project, name }) }] });
      }
      result.added++;
    }
    return result;
  }

  /**
   * Bring in the single house that versions before 0.3 autosaved to localStorage.
   * The old entry is left in place; a marker stops it coming in twice.
   */
  async importLegacy(storage: Pick<Storage, 'getItem' | 'setItem'>): Promise<HouseMeta | null> {
    if (storage.getItem(LEGACY_DONE)) return null;
    const saved = storage.getItem(LEGACY_KEY);
    if (!saved) {
      storage.setItem(LEGACY_DONE, 'none');
      return null;
    }
    const meta = await this.create(parseProject(saved));
    storage.setItem(LEGACY_DONE, meta.id);
    return meta;
  }
}

/** Where versions before 0.3 kept their only house. */
export const LEGACY_KEY = 'hearthline.project.v1';
export const LEGACY_DONE = 'hearthline.project.v1.imported';
