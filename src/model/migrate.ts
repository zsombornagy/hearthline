/**
 * Saved houses carry the format version they were written in (`Project.version`).
 * When the format changes, bump PROJECT_VERSION and add a step that upgrades
 * the previous version, so every older house and file still opens.
 * See docs/storage.md.
 */
export const PROJECT_VERSION = 2;

/** `STEPS[n]` turns a version n house into a version n + 1 house. */
const STEPS: Record<number, (data: SavedHouse) => SavedHouse> = {
  // Version 2 lets the house sit above or below the ground.
  1: (d) => ({ ...d, version: 2, houseLevel: 0, levelGround: true }),
};

/** A saved house of some version, before it is checked (see checkProject in project.ts). */
export type SavedHouse = { version?: unknown } & Record<string, unknown>;

/**
 * Upgrade raw saved data to the current format. Throws with a readable message.
 * Only the version is looked at here; checkProject validates the result.
 */
export function migrateProject(data: SavedHouse): SavedHouse {
  if (typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) throw new Error('Not a valid house file: unsupported version.');
  let version: number = data.version;
  if (version > PROJECT_VERSION) throw new Error('This house was made with a newer version of Hearthline. Reload the page to update.');
  while (version < PROJECT_VERSION) {
    const step = STEPS[version];
    if (!step) throw new Error(`Not a valid house file: no upgrade from version ${version}.`);
    data = step(data);
    if (data.version !== version + 1) throw new Error(`Upgrade from version ${version} did not set the version.`);
    version = data.version as number;
  }
  return data;
}
