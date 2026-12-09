/**
 * Which earlier versions of a house to keep. Recent history is kept finely,
 * older history coarsely, and something from every month is kept for good.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const RETENTION = {
  /** The newest versions are always kept. */
  newest: 10,
  /** The last version of each hour, for this long. */
  hourly: 2 * DAY,
  /** The last version of each day, for this long. */
  daily: 90 * DAY,
  // Beyond that, the last version of each month, forever.
};

/** The ids of versions to delete. `at` is local time in milliseconds. */
export function versionsToPrune(versions: { id: string; at: number }[], now: number): string[] {
  const sorted = [...versions].sort((a, b) => b.at - a.at);
  const keep = new Set(sorted.slice(0, RETENTION.newest).map((v) => v.id));
  const seen = new Set<string>();
  for (const v of sorted) {
    const age = now - v.at;
    const d = new Date(v.at);
    const bucket =
      age < RETENTION.hourly
        ? `h${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`
        : age < RETENTION.daily
          ? `d${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
          : `m${d.getFullYear()}-${d.getMonth()}`;
    // Sorted newest first, so the first in each bucket is that period's last.
    if (!seen.has(bucket)) keep.add(v.id);
    seen.add(bucket);
  }
  return sorted.filter((v) => !keep.has(v.id)).map((v) => v.id);
}
