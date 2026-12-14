/**
 * The changelog, as shown in the app's "What's new" window. CHANGELOG.md is
 * bundled at build time, so the window always matches the version running.
 */
import text from '../../CHANGELOG.md?raw';
import { create } from 'zustand';
import { VERSION } from '../version';

export interface Release {
  version: string;
  /** The day it came out, as `YYYY-MM-DD`. */
  date?: string;
  changes: string[];
}

/**
 * Each `## version — YYYY-MM-DD` heading and its bullet points, newest first;
 * wrapped lines are joined. The date may be left out.
 */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  for (const line of markdown.split('\n')) {
    const heading = /^##\s+(\S+)(?:\s+[—–-]\s+(\d{4}-\d{2}-\d{2}))?\s*$/.exec(line);
    if (heading) releases.push({ version: heading[1], ...(heading[2] ? { date: heading[2] } : {}), changes: [] });
    const current = releases.at(-1);
    if (!current || heading) continue;
    if (/^\s*[-*]\s+/.test(line)) current.changes.push(line.replace(/^\s*[-*]\s+/, '').trim());
    else if (line.trim() && current.changes.length) current.changes[current.changes.length - 1] += ` ${line.trim()}`;
  }
  return releases;
}

export const RELEASES = parseChangelog(text);

/** A release day as the person's browser writes dates, e.g. "14 Dec 2026". */
export const releaseDay = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The last version this browser has seen the changes for. */
const SEEN_KEY = 'hearthline.seenVersion';
const seenVersion = () => globalThis.localStorage?.getItem(SEEN_KEY) ?? null;

export const useWhatsNew = create<{ open: boolean; unseen: boolean; show: (open: boolean) => void }>((set) => ({
  open: false,
  unseen: seenVersion() !== VERSION && VERSION !== 'dev',
  show: (open) => {
    if (open) globalThis.localStorage?.setItem(SEEN_KEY, VERSION);
    set(open ? { open, unseen: false } : { open });
  },
}));
