import { describe, expect, it } from 'vitest';
import { parseChangelog, RELEASES } from './changelog';
import { readFileSync } from 'node:fs';

describe('the changelog in the app', () => {
  it('reads releases and their changes, joining wrapped lines', () => {
    const md = '# Changelog\n\nIntro text.\n\n## 1.1.0 — 2026-12-14\n\n- First change\n  carried on.\n- Second **bold** change\n\n## 1.0.0\n\n- Start\n';
    expect(parseChangelog(md)).toEqual([
      { version: '1.1.0', date: '2026-12-14', changes: ['First change carried on.', 'Second **bold** change'] },
      { version: '1.0.0', changes: ['Start'] },
    ]);
  });

  it('starts with the version in package.json, so every bump gets an entry', () => {
    const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    expect(RELEASES[0].version).toBe(version);
    for (const r of RELEASES) expect(r.changes.length, r.version).toBeGreaterThan(0);
  });

  it('dates every release, newest first', () => {
    const dates = RELEASES.map((r) => r.date ?? `missing for ${r.version}`);
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});
