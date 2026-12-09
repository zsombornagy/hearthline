/** When to remind people to back up their houses: Safari, for one, clears a site's storage after a week away. */
import type { HouseMeta } from './db';

const DAY = 24 * 3_600_000;
/** Remind once the oldest unsaved work is this old. */
export const REMIND_AFTER = 7 * DAY;
/** "Later" puts the reminder off for this long. */
export const SNOOZE = 3 * DAY;

/**
 * Days since the last backup (or since the first house, if there was none) when a
 * reminder is due, otherwise null. Houses never changed since they were made don't count.
 */
export function backupDue(houses: HouseMeta[], lastBackup: number, snoozed: number, now: number): number | null {
  const live = houses.filter((h) => !h.deleted && h.updated > h.created);
  if (!live.some((h) => h.updated > lastBackup)) return null;
  const since = lastBackup || Math.min(...live.map((h) => h.created));
  if (now - since < REMIND_AFTER || now - snoozed < SNOOZE) return null;
  return Math.floor((now - since) / DAY);
}
