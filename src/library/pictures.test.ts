import { describe, expect, it } from 'vitest';
import { createProject } from '../model/project';
import type { Project } from '../model/types';
import { memoryBackend, type PictureRow } from './db';
import { Library } from './library';
import { fromFile, pictureFinish, pictureId, picturesIn, splitHouseFile, toFile } from './pictures';

/** A made-up image; the bytes only need to hash. */
async function picture(seed: number, name = `Picture ${seed}`): Promise<PictureRow> {
  const bytes = new Uint8Array(70_000).map((_, i) => (i * seed) & 255).buffer;
  return { id: await pictureId(bytes), name, size: 1, width: 640, height: 480, type: 'image/jpeg', bytes, added: seed };
}

function houseUsing(name: string, ...ids: string[]): Project {
  const p = createProject(name);
  p.floors[0].items = ids.map((id, i) => ({ id: `i${i}`, catalogId: 'sofa', x: 0, y: 0, rot: 0, elevation: 0, variant: 0, parts: { seat: { finish: pictureFinish(id), layout: { repeat: 'once' } } } }));
  return p;
}

const library = () => new Library(memoryBackend(), () => 1000);

describe('pictures of your own', () => {
  it('names a picture after its contents, so one picture is kept once', async () => {
    const a = await picture(3);
    const b = await picture(3, 'Same again');
    const c = await picture(5);
    expect(a.id).toMatch(/^p[0-9a-f]{16}$/);
    expect(b.id).toBe(a.id);
    expect(c.id).not.toBe(a.id);
    const lib = library();
    expect(await lib.addPicture(a)).toBe(true);
    expect(await lib.addPicture(b)).toBe(false);
    expect((await lib.pictures()).map((p) => p.name)).toEqual(['Picture 3']);
  });

  it('writes pictures as data URLs and reads them back exactly', async () => {
    const a = await picture(7);
    const file = toFile(a);
    expect(file.data).toMatch(/^data:image\/jpeg;base64,/);
    const back = await fromFile(JSON.parse(JSON.stringify(file)), 0);
    expect(back).toEqual(a);
  });

  it('refuses a picture whose image does not match its id, or that is broken', async () => {
    const a = toFile(await picture(7));
    const b = toFile(await picture(8));
    expect(await fromFile({ ...a, data: b.data }, 0)).toBeUndefined();
    expect(await fromFile({ ...a, data: 'data:text/html;base64,AAAA' }, 0)).toBeUndefined();
    expect(await fromFile({ ...a, width: 0 }, 0)).toBeUndefined();
    expect(await fromFile('picture', 0)).toBeUndefined();
    // A size out of range falls back to the usual one rather than refusing the picture.
    expect((await fromFile({ ...a, size: -2, name: '' }, 0))?.size).toBe(1);
  });

  it('finds the pictures a house uses', () => {
    expect([...picturesIn(houseUsing('A', 'p1', 'p2', 'p1'))].sort()).toEqual(['p1', 'p2']);
    expect(picturesIn(createProject('Empty')).size).toBe(0);
  });

  it('puts the pictures a house uses, and only those, in its file', async () => {
    const lib = library();
    const [a, b] = [await picture(1), await picture(2)];
    await lib.addPicture(a);
    await lib.addPicture(b);
    const file = await lib.houseFile(houseUsing('Den', a.id, 'pGone'));
    expect(file.pictures?.map((p) => p.id)).toEqual([a.id]);
    expect('pictures' in (await lib.houseFile(createProject('Bare')))).toBe(false);
    // Opened elsewhere: the house and its pictures come apart again.
    const { project, pictures } = splitHouseFile(JSON.parse(JSON.stringify(file)));
    expect('pictures' in (project as object)).toBe(false);
    const other = library();
    expect(await other.takePictures(pictures)).toBe(1);
    expect(await other.takePictures(pictures)).toBe(0);
    expect((await other.pictures())[0].bytes).toEqual(a.bytes);
  });

  it('backs up every picture and brings in only the new ones', async () => {
    const lib = library();
    const [a, b] = [await picture(1), await picture(2)];
    await lib.addPicture(a);
    await lib.addPicture(b);
    await lib.create(houseUsing('Den', a.id));
    const backup = JSON.parse(JSON.stringify(await lib.exportBackup()));
    expect(backup.pictures).toHaveLength(2);

    const other = library();
    await other.addPicture(a);
    const result = await other.importBackup(backup);
    expect(result).toMatchObject({ added: 1, pictures: 1 });
    expect((await other.pictures()).map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
    // Backups from before pictures still open.
    const { pictures: _, ...old } = backup;
    expect((await library().importBackup(old)).pictures).toBe(0);
  });

  it('renames, resizes and deletes, and says which houses use a picture', async () => {
    const lib = library();
    const a = await picture(1);
    await lib.addPicture(a);
    await lib.create(houseUsing('Den', a.id));
    await lib.create(houseUsing('Barn'));
    await lib.changePicture(a.id, { name: 'Tiles', size: 0.3 });
    expect((await lib.pictures())[0]).toMatchObject({ name: 'Tiles', size: 0.3 });
    expect(await lib.housesUsing(a.id)).toEqual(['Den']);
    await lib.removePicture(a.id);
    expect(await lib.pictures()).toEqual([]);
  });
});
