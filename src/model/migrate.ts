/**
 * Saved houses carry the format version they were written in (`Project.version`).
 * When the format changes, bump PROJECT_VERSION and add a step that upgrades
 * the previous version, so every older house and file still opens.
 * See docs/storage.md.
 */
export const PROJECT_VERSION = 2;

/** `STEPS[n]` turns a version n house into a version n + 1 house. */
const STEPS: Record<number, (data: any) => any> = {
  // Version 2 lets the house sit above or below the ground.
  1: (d) => ({ ...d, version: 2, houseLevel: 0, levelGround: true }),
};

/** Upgrade raw saved data to the current format. Throws with a readable message. */
export function migrateProject(data: any): any {
  let version = data?.version;
  if (!Number.isInteger(version) || version < 1) throw new Error('Not a valid house file: unsupported version.');
  if (version > PROJECT_VERSION) throw new Error('This house was made with a newer version of Hearthline. Reload the page to update.');
  while (version < PROJECT_VERSION) {
    const step = STEPS[version];
    if (!step) throw new Error(`Not a valid house file: no upgrade from version ${version}.`);
    data = step(data);
    if (data.version !== version + 1) throw new Error(`Upgrade from version ${version} did not set the version.`);
    version = data.version;
  }
  return data;
}
