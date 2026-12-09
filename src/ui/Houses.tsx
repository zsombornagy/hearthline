import { useEffect, useRef, useState } from 'react';
import type { HouseMeta, VersionMeta, VersionReason } from '../library/db';
import {
  backupAll,
  closeHouses,
  copyVersion,
  downloadHouse,
  duplicateHouse,
  emptyTrash,
  importFile,
  listVersions,
  newHouse,
  newSample,
  openHouse,
  purgeHouse,
  renameHouse,
  restoreHouse,
  restoreVersion,
  showHouses,
  snoozeReminder,
  trashHouse,
} from '../library/commands';
import { useLibrary } from '../library/session';
import { useStore } from '../store/store';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** "just now", "5 minutes ago", "yesterday", "3 Dec". */
export function ago(at: number, now = Date.now()) {
  const d = now - at;
  if (d < MINUTE) return 'just now';
  if (d < 60 * MINUTE) return `${Math.round(d / MINUTE)} min ago`;
  const today = new Date(now).setHours(0, 0, 0, 0);
  if (at >= today) return `today ${time(at)}`;
  if (at >= today - DAY) return `yesterday ${time(at)}`;
  return day(at, now);
}
const time = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const day = (at: number, now = Date.now()) =>
  new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });

const dayLabel = (at: number, now = Date.now()) => {
  const today = new Date(now).setHours(0, 0, 0, 0);
  return at >= today ? 'Today' : at >= today - DAY ? 'Yesterday' : day(at, now);
};

const REASONS: Record<VersionReason, string> = {
  auto: '',
  opened: 'when opened',
  'before-restore': 'before going back',
  imported: 'imported',
};

function Thumb({ src, name }: { src?: string; name: string }) {
  return src ? <img className="thumb" src={src} alt="" /> : <div className="thumb empty">{name.slice(0, 1).toUpperCase()}</div>;
}

function HouseCard({ house, current }: { house: HouseMeta; current: boolean }) {
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);
  const pick = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  const trash = () => {
    if (window.confirm(`Move “${house.name}” to the trash?\n\nYou can bring it back from the trash until the trash is emptied.`)) trashHouse(house.id);
  };
  return (
    <div className={`house ${current ? 'current' : ''}`} ref={ref}>
      <button className="open" onClick={() => openHouse(house.id)} title={current ? 'Back to this house' : `Open ${house.name}`}>
        <Thumb src={house.thumbnail} name={house.name} />
        {current && <span className="badge">Open now</span>}
      </button>
      <div className="info">
        {renaming ? (
          <input
            autoFocus
            defaultValue={house.name}
            aria-label="House name"
            onBlur={(e) => {
              renameHouse(house.id, e.target.value);
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setRenaming(false);
              e.stopPropagation();
            }}
          />
        ) : (
          <strong title={house.name} onDoubleClick={() => setRenaming(true)}>{house.name}</strong>
        )}
        <small>Edited {ago(house.updated)}</small>
      </div>
      <button className="more" title="More" aria-label={`More for ${house.name}`} onClick={() => setMenu(!menu)}>•••</button>
      {menu && (
        <div className="menu" role="menu">
          <button onClick={pick(() => setRenaming(true))}>Rename</button>
          <button onClick={pick(() => showHouses({ view: 'versions', houseId: house.id }))}>Earlier versions…</button>
          <button onClick={pick(() => duplicateHouse(house.id))}>Make a copy</button>
          <button onClick={pick(() => downloadHouse(house.id))}>Download as a file</button>
          <hr />
          <button className="danger" onClick={pick(trash)}>Move to trash…</button>
        </div>
      )}
    </div>
  );
}

function TrashCard({ house }: { house: HouseMeta }) {
  const purge = () => {
    if (window.confirm(`Delete “${house.name}” for good?\n\nIt and all its earlier versions will be gone. This cannot be undone.`)) purgeHouse(house.id);
  };
  return (
    <div className="house trashed">
      <div className="open"><Thumb src={house.thumbnail} name={house.name} /></div>
      <div className="info">
        <strong title={house.name}>{house.name}</strong>
        <small>In the trash since {ago(house.deleted!)}</small>
      </div>
      <div className="actions">
        <button onClick={() => restoreHouse(house.id)}>Restore</button>
        <button className="danger" onClick={purge}>Delete for good…</button>
      </div>
    </div>
  );
}

function Versions({ houseId }: { houseId: string }) {
  const house = useLibrary((s) => s.houses.find((h) => h.id === houseId));
  const [versions, setVersions] = useState<VersionMeta[] | null>(null);
  useEffect(() => {
    listVersions(houseId).then(setVersions);
  }, [houseId, house?.updated]);
  if (!house) return null;
  const days = new Map<string, VersionMeta[]>();
  for (const v of versions ?? []) {
    const key = dayLabel(v.at);
    days.set(key, [...(days.get(key) ?? []), v]);
  }
  const restore = (v: VersionMeta) => {
    const when = `${time(v.at)}, ${day(v.at)}`;
    if (window.confirm(`Put “${house.name}” back the way it was at ${when}?\n\nHow it is now is kept as a version too, so you can come back to it.`)) restoreVersion(v.id);
  };
  return (
    <>
      <p className="note">
        Hearthline keeps a copy every ten minutes while you build and each time a house is opened.
        Older copies are thinned out to one an hour, then one a day, then one a month.
      </p>
      {versions && !versions.length && <p className="empty-note">No earlier versions of this house yet.</p>}
      {[...days].map(([label, list]) => (
        <section key={label}>
          <h3>{label}</h3>
          <div className="versions">
            {list.map((v) => (
              <div key={v.id} className="version">
                <Thumb src={v.thumbnail} name={v.name} />
                <div className="info">
                  <strong>{time(v.at)}</strong>
                  <small>{[v.name !== house.name ? `as “${v.name}”` : '', REASONS[v.reason]].filter(Boolean).join(', ') || '\u00a0'}</small>
                </div>
                <div className="actions">
                  <button onClick={() => restore(v)}>Go back to this</button>
                  <button onClick={() => copyVersion(v.id, day(v.at))} title="Open this version as a separate house">Copy</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/** Every house in this browser, earlier versions of each, and the trash. */
export function Houses() {
  const { dialog, houses, houseId, durable, busy, lastBackup, reminder } = useLibrary();
  const message = useStore((s) => s.message);
  const input = useRef<HTMLInputElement>(null);
  if (!dialog) return null;
  const live = houses.filter((h) => !h.deleted);
  const trashed = houses.filter((h) => h.deleted).sort((a, b) => b.deleted! - a.deleted!);
  const versionsOf = dialog.view === 'versions' ? houses.find((h) => h.id === dialog.houseId) : undefined;
  const empty = () => {
    if (window.confirm(`Delete the ${trashed.length === 1 ? 'house' : `${trashed.length} houses`} in the trash for good?\n\nThis cannot be undone.`)) emptyTrash();
  };

  return (
    <div className="modal" onPointerDown={closeHouses}>
      <section className="houses" role="dialog" aria-label="Your houses" aria-busy={busy} onPointerDown={(e) => e.stopPropagation()}>
        <header>
          {dialog.view === 'versions' ? (
            <>
              <button onClick={() => showHouses()}>← Houses</button>
              <h2>Earlier versions of {versionsOf?.name}</h2>
            </>
          ) : (
            <>
              <div className="segmented">
                <button className={dialog.view === 'houses' ? 'on' : ''} onClick={() => showHouses()}>Your houses ({live.length})</button>
                <button className={dialog.view === 'trash' ? 'on' : ''} onClick={() => showHouses({ view: 'trash' })}>Trash ({trashed.length})</button>
              </div>
              <span className="spacer" />
            </>
          )}
          <button onClick={closeHouses}>Close</button>
        </header>
        {!durable && <p className="warn">This browser is not letting Hearthline store anything, so these houses are lost when the page closes. Use “Back up all” to keep them.</p>}
        {message && <p className="warn">{message}</p>}
        {reminder !== null && dialog.view === 'houses' && (
          <p className="warn">
            {lastBackup ? `Your houses were last backed up ${reminder} days ago.` : 'Your houses have never been backed up.'} Browsers can clear what a site stores, so keep a backup file somewhere safe.
          </p>
        )}

        {dialog.view === 'houses' && (
          <>
            <div className="toolbar">
              <button className="primary" onClick={newHouse}>New house</button>
              <button onClick={newSample}>Sample house</button>
              <button onClick={() => input.current?.click()} title="Open a house file or a backup of all houses">Open file…</button>
              <span className="spacer" />
              <small className="last-backup">{lastBackup ? `Last backup ${ago(lastBackup)}` : 'Never backed up'}</small>
              <button className={reminder !== null ? 'primary' : ''} onClick={backupAll} title="Download one file with every house, to keep somewhere safe or move to another computer">Back up all</button>
              <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} />
            </div>
            <div className="grid">
              {live.map((h) => <HouseCard key={h.id} house={h} current={h.id === houseId} />)}
            </div>
          </>
        )}

        {dialog.view === 'trash' && (
          <>
            <div className="toolbar">
              <p className="note">Houses stay here until you delete them for good or empty the trash.</p>
              <span className="spacer" />
              <button className="danger" disabled={!trashed.length} onClick={empty}>Empty trash…</button>
            </div>
            {!trashed.length && <p className="empty-note">The trash is empty.</p>}
            <div className="grid">
              {trashed.map((h) => <TrashCard key={h.id} house={h} />)}
            </div>
          </>
        )}

        {dialog.view === 'versions' && <Versions houseId={dialog.houseId} />}
      </section>
    </div>
  );
}

/** A nudge to back up, shown over the scene when it has been a while. */
export function BackupReminder() {
  const { reminder, lastBackup, dialog } = useLibrary();
  const message = useStore((s) => s.message);
  if (reminder === null || dialog || message) return null;
  return (
    <div className="toast" role="status">
      {lastBackup ? `It has been ${reminder} days since your houses were backed up.` : 'Your houses have not been backed up yet.'}
      <button className="primary" onClick={backupAll}>Back up all</button>
      <button onClick={snoozeReminder}>Later</button>
    </div>
  );
}
