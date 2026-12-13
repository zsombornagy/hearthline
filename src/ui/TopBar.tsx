import { useState } from 'react';
import { newHouse, showHouses } from '../library/commands';
import { takePhoto } from '../scene/render';
import { useStore, type ViewMode, type WallMode } from '../store/store';
import { download, fileName } from './files';
import { saveOpenHouse } from '../library/commands';
import { useWhatsNew } from './changelog';
import { Icon } from './icons';
import { COMMIT, VERSION } from '../version';

const VIEWS: [ViewMode, string][] = [['plan', 'Plan'], ['orbit', '3D'], ['walk', 'Walk']];
const WALLS: [WallMode, string][] = [['up', 'Walls up'], ['cutaway', 'Cutaway'], ['down', 'Walls down']];

const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/** Wait for the browser to show what React just drew. */
const nextPaint = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

export function TopBar() {
  const s = useStore();
  const [switching, setSwitching] = useState(false);
  const { unseen, show: showNews } = useWhatsNew();
  // The first frame in the new quality prepares its shaders and can take a
  // few seconds, blocking the page; say so first, and clear it once drawn.
  const switchQuality = async () => {
    setSwitching(true);
    await nextPaint();
    s.set({ quality: s.quality === 'high' ? 'low' : 'high' });
    await nextPaint();
    setSwitching(false);
  };
  const save = () => void saveOpenHouse();
  const photo = () => {
    const image = takePhoto();
    if (image) download(fileName(s.project.name, 'png'), image);
  };

  return (
    <header className="topbar">
      <div className="brand">
        <Icon name="logo" />
        <span>Hearthline</span>
        <button className={`build${unseen ? ' unseen' : ''}`} onClick={() => showNews(true)} title={`What's new${unseen ? ' since you last looked' : ''}${COMMIT ? ` · build ${COMMIT}` : ''}`}>
          v{VERSION}
        </button>
      </div>
      <input className="title" aria-label="House name" value={s.project.name} onChange={(e) => s.mutate((p) => ({ ...p, name: e.target.value }))} />
      <div className="group">
        <button onClick={() => showHouses()} title="All your houses, earlier versions, the trash and backups">Houses</button>
        <button onClick={newHouse} title="Start a new house. The one you have open stays in Houses.">New</button>
        <button onClick={save} title="Download this house as a file (Ctrl+S). It is also saved in this browser as you build.">Save</button>
        <button onClick={photo} title="Save a picture of the view">Photo</button>
      </div>
      <div className="group">
        <button className="icon" onClick={s.undo} disabled={!s.past.length} title="Undo (Ctrl+Z)"><Icon name="undo" /></button>
        <button className="icon" onClick={s.redo} disabled={!s.future.length} title="Redo (Ctrl+Shift+Z)"><Icon name="redo" /></button>
      </div>
      <div className="spacer" />
      <label className="time" title="Time of day">
        <Icon name="sun" />
        <input type="range" min={5} max={22} step={0.25} value={s.project.timeOfDay} onChange={(e) => s.mutate((p) => ({ ...p, timeOfDay: Number(e.target.value) }))} />
        <span>{clock(s.project.timeOfDay)}</span>
      </label>
      {s.view === 'orbit' && (
        <select aria-label="Wall display" value={s.exterior ? 'exterior' : s.wallMode} onChange={(e) => { const v = e.target.value; s.set(v === 'exterior' ? { exterior: true } : { exterior: false, wallMode: v as WallMode }); e.target.blur(); }}>
          <option value="exterior">Whole house</option>
          {WALLS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      )}
      <div className="segmented">
        {VIEWS.map(([id, name], i) => (
          <button key={id} className={s.view === id ? 'on' : ''} title={`Shortcut ${i + 1}`} onClick={(e) => { s.setView(id); e.currentTarget.blur(); }}>{name}</button>
        ))}
      </div>
      <button title="Keyboard shortcuts (?)" onClick={() => s.set({ help: !s.help })}>Keys</button>
      <button title="Soft shading, glow and a sharper picture. Turn off to save power." className={s.quality === 'high' ? 'on' : ''} disabled={switching} onClick={switchQuality}>
        {switching ? 'HQ…' : 'HQ'}
      </button>
      {switching && <div className="toast" role="status">{s.quality === 'high' ? 'Turning off HQ…' : 'Preparing HQ: soft shading and glow…'}</div>}
    </header>
  );
}
