import { describe, expect, it } from 'vitest';
import { migrateProject, PROJECT_VERSION } from '../model/migrate';
import { createProject, parseProject } from '../model/project';
import { sampleProject } from '../model/sample';
import { memoryBackend } from './db';
import { LEGACY_DONE, LEGACY_KEY, Library, uniqueName } from './library';
import { backupDue } from './reminder';
import { versionsToPrune } from './retention';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function setup() {
  const clock = { t: new Date(2026, 11, 9, 12).getTime() };
  const lib = new Library(memoryBackend(), () => clock.t);
  return { lib, clock };
}

const fakeStorage = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
};

describe('house library', () => {
  it('adds new houses alongside the others, with unique names', async () => {
    const { lib } = setup();
    const a = await lib.create(createProject('Untitled'));
    const b = await lib.create(createProject('Untitled'));
    const c = await lib.create(sampleProject());
    expect([a.name, b.name, c.name]).toEqual(['Untitled', 'Untitled 2', 'Maple Cottage']);
    expect(await lib.list()).toHaveLength(3);
    expect((await lib.load(b.id)).name).toBe('Untitled 2');
  });

  it('numbers names past the ones taken', () => {
    expect(uniqueName('Untitled', ['Untitled', 'Untitled 2'])).toBe('Untitled 3');
    expect(uniqueName('Untitled 2', ['Untitled', 'Untitled 2'])).toBe('Untitled 3');
    expect(uniqueName('Barn', ['Untitled'])).toBe('Barn');
  });

  it('saves changes and keeps the list in step with the name', async () => {
    const { lib, clock } = setup();
    const h = await lib.create(createProject('A'));
    clock.t += 1000;
    expect(await lib.save(h.id, { ...(await lib.load(h.id)), name: 'Barn' })).toBe(true);
    expect(await lib.save(h.id, await lib.load(h.id))).toBe(false);
    const meta = await lib.meta(h.id);
    expect(meta.name).toBe('Barn');
    expect(meta.updated).toBe(clock.t);
  });

  it('keeps versions only when something changed and not too often', async () => {
    const { lib, clock } = setup();
    const h = await lib.create(createProject('A'));
    expect(await lib.addVersion(h.id, 'opened')).not.toBeNull();
    clock.t += 60_000;
    expect(await lib.addVersion(h.id, 'auto')).toBeNull(); // unchanged
    await lib.save(h.id, { ...(await lib.load(h.id)), timeOfDay: 20 });
    expect(await lib.addVersion(h.id, 'auto', 10 * 60_000)).toBeNull(); // too soon
    clock.t += 10 * 60_000;
    expect(await lib.addVersion(h.id, 'auto', 10 * 60_000)).not.toBeNull();
    expect(await lib.versions(h.id)).toHaveLength(2);
  });

  it('restores a version and keeps what it replaced', async () => {
    const { lib, clock } = setup();
    const h = await lib.create(createProject('A'));
    const first = (await lib.addVersion(h.id, 'opened'))!;
    clock.t += HOUR;
    await lib.save(h.id, { ...(await lib.load(h.id)), timeOfDay: 20 });
    clock.t += HOUR;
    const { project } = await lib.restoreVersion(first.id);
    expect(project.timeOfDay).toBe(14);
    expect((await lib.load(h.id)).timeOfDay).toBe(14);
    const versions = await lib.versions(h.id);
    expect(versions[0].reason).toBe('before-restore');
    expect((await lib.loadVersion(versions[0].id)).timeOfDay).toBe(20);
  });

  it('copies a version into a new house', async () => {
    const { lib } = setup();
    const h = await lib.create(createProject('A'));
    const v = (await lib.addVersion(h.id, 'opened'))!;
    const copy = await lib.copyVersion(v.id, '9 Dec');
    expect(copy.name).toBe('A (9 Dec)');
    expect(await lib.list()).toHaveLength(2);
  });

  it('only deletes for good what is in the trash', async () => {
    const { lib } = setup();
    const a = await lib.create(createProject('A'));
    const b = await lib.create(createProject('B'));
    await lib.addVersion(a.id, 'opened');
    await expect(lib.purge(a.id)).rejects.toThrow();
    await lib.trash(a.id);
    expect((await lib.meta(a.id)).deleted).toBeTypeOf('number');
    await lib.untrash(a.id);
    expect((await lib.meta(a.id)).deleted).toBeUndefined();
    await lib.trash(a.id);
    await lib.emptyTrash();
    expect((await lib.list()).map((h) => h.id)).toEqual([b.id]);
    expect(await lib.versions(a.id)).toEqual([]);
  });

  it('renames a restored house if its name was taken meanwhile', async () => {
    const { lib } = setup();
    const a = await lib.create(createProject('Barn'));
    await lib.trash(a.id);
    await lib.create(createProject('Barn'));
    await lib.untrash(a.id);
    expect((await lib.meta(a.id)).name).toBe('Barn 2');
    expect((await lib.load(a.id)).name).toBe('Barn 2');
  });

  it('backs up every house and restores into another browser without duplicates', async () => {
    const { lib } = setup();
    await lib.create(sampleProject());
    const t = await lib.create(createProject('Old'));
    await lib.trash(t.id);
    const backup = JSON.parse(JSON.stringify(await lib.exportBackup()));
    expect(backup.houses).toHaveLength(2);

    const other = setup().lib;
    expect(await other.importBackup(backup)).toEqual({ added: 2, skipped: 0, broken: 0, pictures: 0 });
    expect((await other.list()).filter((h) => h.deleted)).toHaveLength(1);
    expect(await other.importBackup(backup)).toEqual({ added: 0, skipped: 2, broken: 0, pictures: 0 });

    // A house changed since the backup comes in beside it, not over it.
    const sample = (await other.list()).find((h) => !h.deleted)!;
    await other.save(sample.id, { ...(await other.load(sample.id)), timeOfDay: 9 });
    expect((await other.importBackup(backup)).added).toBe(1);
    expect((await other.list()).filter((h) => !h.deleted).map((h) => h.name).sort()).toEqual(['Maple Cottage', 'Maple Cottage 2']);
  });

  it('skips broken houses in a backup', async () => {
    const { lib } = setup();
    const result = await lib.importBackup({ app: 'hearthline', kind: 'backup', format: 1, exported: '', houses: [{ id: 'x', project: { version: 1 } } as any] });
    expect(result.broken).toBe(1);
  });

  it('brings in the house autosaved by older versions once, leaving it in place', async () => {
    const { lib } = setup();
    const storage = fakeStorage({ [LEGACY_KEY]: JSON.stringify(sampleProject()) });
    const meta = await lib.importLegacy(storage);
    expect(meta?.name).toBe('Maple Cottage');
    expect(storage.data.get(LEGACY_KEY)).toBeTruthy();
    expect(storage.data.get(LEGACY_DONE)).toBe(meta!.id);
    expect(await lib.importLegacy(storage)).toBeNull();
    expect(await lib.list()).toHaveLength(1);
  });
});

describe('save format', () => {
  it('refuses houses from a newer version', () => {
    expect(() => migrateProject({ version: PROJECT_VERSION + 1 })).toThrow(/newer version/);
    expect(() => migrateProject({})).toThrow();
  });

  it('upgrades a version 1 house: it sits on the plot with the ground levelled, as before', () => {
    const old = { ...createProject('Old'), version: 1 } as any;
    delete old.houseLevel;
    delete old.levelGround;
    const p = parseProject(JSON.stringify(old));
    expect(p.version).toBe(PROJECT_VERSION);
    expect(p.houseLevel).toBe(0);
    expect(p.levelGround).toBe(true);
  });
});

describe('version retention', () => {
  const now = new Date(2026, 11, 9, 12).getTime();
  const every = (step: number, span: number) => Array.from({ length: Math.floor(span / step) }, (_, i) => ({ id: `v${i}`, at: now - i * step }));

  it('keeps the newest ten whatever their age', () => {
    expect(versionsToPrune(every(60_000, 10 * 60_000), now)).toEqual([]);
  });

  it('thins a year of ten-minute versions to hours, days and months', () => {
    const versions = every(10 * 60_000, 365 * DAY);
    const kept = versions.length - versionsToPrune(versions, now).length;
    // 10 newest, ~48 hours, ~88 days, ~10 months.
    expect(kept).toBeGreaterThan(140);
    expect(kept).toBeLessThan(170);
  });
});

describe('backup reminder', () => {
  const now = new Date(2026, 11, 9, 12).getTime();
  const house = (created: number, updated: number, deleted?: number) => ({ id: 'h', name: 'A', created, updated, opened: 0, format: 1, deleted });

  it('waits a week after the first house before the first reminder', () => {
    expect(backupDue([house(now - 2 * DAY, now - HOUR)], 0, 0, now)).toBeNull();
    expect(backupDue([house(now - 8 * DAY, now - HOUR)], 0, 0, now)).toBe(8);
  });

  it('ignores untouched and trashed houses', () => {
    expect(backupDue([house(now - 30 * DAY, now - 30 * DAY)], 0, 0, now)).toBeNull();
    expect(backupDue([house(now - 30 * DAY, now - DAY, now - HOUR)], 0, 0, now)).toBeNull();
  });

  it('says nothing when nothing changed since the last backup', () => {
    expect(backupDue([house(now - 30 * DAY, now - 20 * DAY)], now - 10 * DAY, 0, now)).toBeNull();
    expect(backupDue([house(now - 30 * DAY, now - DAY)], now - 10 * DAY, 0, now)).toBe(10);
  });

  it('stays quiet for a few days after Later', () => {
    expect(backupDue([house(now - 30 * DAY, now - DAY)], 0, now - DAY, now)).toBeNull();
    expect(backupDue([house(now - 30 * DAY, now - DAY)], 0, now - 4 * DAY, now)).toBe(30);
  });
});
