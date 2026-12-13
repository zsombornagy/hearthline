/** What the Houses window and the top bar can do with the houses. */
import { checkProject, createProject } from '../model/project';
import { sampleProject } from '../model/sample';
import { useStore } from '../store/store';
import { download, fileName, saveHouse } from '../ui/files';
import type { VersionMeta } from './db';
import { isBackup, uniqueName } from './library';
import { loadPictures } from './myPictures';
import { splitHouseFile } from './pictures';
import { createAndOpen, currentId, KEYS, library, markChanged, nextHouse, openInside, picture, refresh, run, saveNow, say, show, storage, useLibrary, type Dialog } from './session';

export async function showHouses(dialog: Dialog = { view: 'houses' }) {
  useLibrary.setState({ dialog });
  await run(async () => {
    const id = currentId();
    if (id) await picture(id);
    await saveNow();
    await refresh();
  });
}

export const closeHouses = () => useLibrary.setState({ dialog: null });

/** Put the backup reminder off for a few days. */
export function snoozeReminder() {
  storage()?.setItem(KEYS.snoozed, String(Date.now()));
  useLibrary.setState({ reminder: null });
}

const liveNames = async () => (await library().list()).filter((h) => !h.deleted).map((h) => h.name);

export const newHouse = () =>
  run(async () => {
    await createAndOpen(createProject(uniqueName('Untitled', await liveNames())));
    closeHouses();
  });

export const newSample = () =>
  run(async () => {
    await createAndOpen(sampleProject());
    closeHouses();
  });

export const openHouse = (id: string) =>
  run(async () => {
    if (id !== currentId()) await openInside(id);
    closeHouses();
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
    if (!isBackup(data)) {
      const { project, pictures } = splitHouseFile(data);
      const house = checkProject(project);
      // The house's pictures come in before it opens, so it shows with them.
      if ((await library().takePictures(pictures)) > 0) await loadPictures();
      await createAndOpen(house);
      say('');
      return closeHouses();
    }
    const { added, skipped, broken, pictures } = await library().importBackup(data);
    if (pictures) await loadPictures();
    await refresh();
    const parts = [`${added} ${added === 1 ? 'house' : 'houses'} added from the backup`];
    if (skipped) parts.push(`${skipped} already here`);
    if (broken) parts.push(`${broken} could not be read`);
    if (pictures) parts.push(`${pictures} new ${pictures === 1 ? 'picture' : 'pictures'}`);
    say(`${parts.join(', ')}.`);
  });

/** Download a house as a file, with the pictures it uses. */
export const downloadHouse = (id: string) =>
  run(async () => {
    const project = id === currentId() ? useStore.getState().project : await library().load(id);
    saveHouse(await library().houseFile(project), project.name);
  });

/** Download the open house as a file (Save, Ctrl+S). */
export const saveOpenHouse = () => {
  const id = currentId();
  if (id) return downloadHouse(id);
  // Not in the library, as when storage failed at start: the house alone.
  const project = useStore.getState().project;
  saveHouse(project, project.name);
};

/** Download one file with every house in it. */
export const backupAll = () =>
  run(async () => {
    await saveNow();
    const backup = await library().exportBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
    download(fileName(`Hearthline backup ${new Date().toISOString().slice(0, 10)}`, 'json'), url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    storage()?.setItem(KEYS.lastBackup, String(Date.now()));
    await refresh();
  });

export const renameHouse = (id: string, name: string) =>
  run(async () => {
    if (!name.trim()) return;
    if (id === currentId()) {
      useStore.getState().mutate((p) => ({ ...p, name: name.trim() }));
      markChanged();
      await saveNow();
    } else await library().rename(id, name);
    await refresh();
  });

export const duplicateHouse = (id: string) =>
  run(async () => {
    await saveNow();
    await library().duplicate(id);
    await refresh();
  });

/** Move a house to the trash; if it was open, open the last one used instead. */
export const trashHouse = (id: string) =>
  run(async () => {
    await saveNow();
    await library().trash(id);
    if (id === currentId()) {
      useLibrary.setState({ houseId: null });
      const next = await nextHouse();
      if (next) await openInside(next.id);
      else await createAndOpen(createProject('Untitled'));
    }
    await refresh();
  });

export const restoreHouse = (id: string) =>
  run(async () => {
    await library().untrash(id);
    await refresh();
  });

export const purgeHouse = (id: string) =>
  run(async () => {
    await library().purge(id);
    await refresh();
  });

export const emptyTrash = () =>
  run(async () => {
    await library().emptyTrash();
    await refresh();
  });

export const listVersions = async (houseId: string): Promise<VersionMeta[]> => (await run(() => library().versions(houseId))) ?? [];

/** Put a house back the way it was in a version, and open it. */
export const restoreVersion = (versionId: string) =>
  run(async () => {
    await saveNow();
    const { houseId, project } = await library().restoreVersion(versionId);
    if (houseId === currentId()) {
      show(houseId, project);
      await refresh();
    } else await openInside(houseId);
    closeHouses();
  });

/** Open a version as a house of its own. */
export const copyVersion = (versionId: string, label: string) =>
  run(async () => {
    const meta = await library().copyVersion(versionId, label);
    await openInside(meta.id);
    closeHouses();
  });
