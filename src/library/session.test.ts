import { beforeEach, describe, expect, it } from 'vitest';
import { sampleProject } from '../model/sample';
import { useStore } from '../store/store';
import { backupAll, closeHouses, copyVersion, importFile, listVersions, newHouse, newSample, openHouse, purgeHouse, renameHouse, restoreVersion, trashHouse } from './commands';
import { memoryBackend } from './db';
import { LEGACY_KEY } from './library';
import { useMyPictures } from './myPictures';
import { pictureFinish, pictureId } from './pictures';
import { boot, currentId, flush, KEYS, library, useLibrary } from './session';

const fakeStorage = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
};

const project = () => useStore.getState().project;
const names = () => useLibrary.getState().houses.filter((h) => !h.deleted).map((h) => h.name).sort();
const edit = (timeOfDay: number) => useStore.getState().commit((p) => ({ ...p, timeOfDay }));

let storage: ReturnType<typeof fakeStorage>;
async function start(init: Record<string, string> = {}) {
  storage = fakeStorage(init);
  await boot({ backend: memoryBackend(), storage, thumbnail: () => 'data:image/jpeg;base64,AA', hidden: () => false });
}

describe('session', () => {
  beforeEach(() => closeHouses());

  it('opens the sample house on the very first visit', async () => {
    await start();
    expect(project().name).toBe('Maple Cottage');
    expect(names()).toEqual(['Maple Cottage']);
  });

  it('opens the house saved by older versions', async () => {
    await start({ [LEGACY_KEY]: JSON.stringify({ ...sampleProject(), name: 'Castle' }) });
    expect(project().name).toBe('Castle');
    expect(storage.data.get(KEYS.current)).toBe(currentId());
  });

  it('reopens the house that was open last', async () => {
    await start();
    await newHouse();
    const id = currentId()!;
    await boot({ backend: library().backend, storage });
    expect(currentId()).toBe(id);
  });

  it('starts new houses beside the open one', async () => {
    await start();
    await newHouse();
    await newHouse();
    await newSample();
    expect(names()).toEqual(['Maple Cottage', 'Maple Cottage 2', 'Untitled', 'Untitled 2']);
    expect(project().name).toBe('Maple Cottage 2');
  });

  it('saves edits, and keeps them when switching houses', async () => {
    await start();
    const first = currentId()!;
    edit(20);
    await flush();
    expect((await library().load(first)).timeOfDay).toBe(20);
    edit(21);
    await newHouse();
    expect((await library().load(first)).timeOfDay).toBe(21);
    await openHouse(first);
    expect(project().timeOfDay).toBe(21);
    // Undo history belongs to one house.
    expect(useStore.getState().past).toEqual([]);
  });

  it('renames the open house through the editor', async () => {
    await start();
    await renameHouse(currentId()!, '  Barn  ');
    expect(project().name).toBe('Barn');
    expect(names()).toEqual(['Barn']);
  });

  it('opens another house when the open one goes to the trash, and an empty one when none is left', async () => {
    await start();
    const sample = currentId()!;
    await newHouse();
    const untitled = currentId()!;
    await openHouse(sample);
    await trashHouse(sample);
    expect(currentId()).toBe(untitled);
    await trashHouse(untitled);
    expect(project().name).toBe('Untitled');
    expect(useLibrary.getState().houses.filter((h) => h.deleted)).toHaveLength(2);
    await purgeHouse(sample);
    expect(useLibrary.getState().houses.filter((h) => h.deleted)).toHaveLength(1);
  });

  it('goes back to a version, or copies it into a house of its own', async () => {
    await start();
    const id = currentId()!;
    const [opened] = await listVersions(id);
    const before = project().timeOfDay;
    edit(6);
    await flush();
    await restoreVersion(opened.id);
    expect(project().timeOfDay).toBe(before);
    expect(currentId()).toBe(id);
    await copyVersion(opened.id, '9 Dec');
    expect(project().name).toBe('Maple Cottage (9 Dec)');
    expect(currentId()).not.toBe(id);
  });

  it('opens a house file as a new house', async () => {
    await start();
    await importFile(new File([JSON.stringify({ ...sampleProject(), name: 'From a file' })], 'x.house.json'));
    expect(project().name).toBe('From a file');
    expect(names()).toEqual(['From a file', 'Maple Cottage']);
  });

  it('reports a file that is not a house', async () => {
    await start();
    await importFile(new File(['{"hello":1}'], 'x.json'));
    expect(useStore.getState().message).toMatch(/Not a valid house file/);
    expect(names()).toEqual(['Maple Cottage']);
  });

  it('adds the houses from a backup', async () => {
    await start();
    const backup = await library().exportBackup();
    await start();
    await newHouse();
    await importFile(new File([JSON.stringify({ ...backup, houses: backup.houses.map((h) => ({ ...h, project: { ...h.project, timeOfDay: 9 } })) })], 'backup.json'));
    expect(useStore.getState().message).toBe('1 house added from the backup.');
    expect(names()).toEqual(['Maple Cottage', 'Maple Cottage 2', 'Untitled']);
    // Opening the same backup again adds nothing, though one house was renamed.
    await importFile(new File([JSON.stringify({ ...backup, houses: backup.houses.map((h) => ({ ...h, project: { ...h.project, timeOfDay: 9 } })) })], 'backup.json'));
    expect(useStore.getState().message).toBe('0 houses added from the backup, 1 already here.');
  });

  it('records the backup time', async () => {
    await start();
    globalThis.URL.createObjectURL ??= () => 'blob:x';
    const downloads: string[] = [];
    (globalThis as any).document = { createElement: () => ({ download: '', click() { downloads.push(this.download); } }) };
    try {
      await backupAll();
    } finally {
      delete (globalThis as any).document;
    }
    expect(downloads[0]).toMatch(/^Hearthline-backup-\d{4}-\d\d-\d\d\.json$/);
    expect(Number(storage.data.get(KEYS.lastBackup))).toBeGreaterThan(0);
    expect(useLibrary.getState().lastBackup).toBeGreaterThan(0);
  });

  it('opens a house file with its pictures, and backs them up', async () => {
    await start();
    const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
    const id = await pictureId(bytes);
    const house = { ...sampleProject(), name: 'With a picture' };
    house.floors[0].items[0] = { ...house.floors[0].items[0], parts: { x: { finish: pictureFinish(id) } } };
    const file = { ...house, pictures: [{ id, name: 'Drawing', size: 0.4, width: 2, height: 2, data: 'data:image/png;base64,AQIDBA==' }] };
    await importFile(new File([JSON.stringify(file)], 'x.house.json'));
    expect(project().name).toBe('With a picture');
    expect('pictures' in project()).toBe(false);
    expect(useMyPictures.getState().list.map((p) => [p.id, p.name, p.size])).toEqual([[id, 'Drawing', 0.4]]);
    expect((await library().exportBackup()).pictures?.map((p) => p.id)).toEqual([id]);
  });
});
