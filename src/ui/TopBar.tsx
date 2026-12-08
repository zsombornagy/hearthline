import { useRef } from 'react';
import { parseProject } from '../model/project';
import { sampleProject } from '../model/sample';
import { takePhoto } from '../scene/render';
import { useStore, type ViewMode, type WallMode } from '../store/store';
import { download, fileName, saveHouse } from './files';
import { Icon } from './icons';
import { COMMIT, VERSION } from '../version';

const VIEWS: [ViewMode, string][] = [['plan', 'Plan'], ['orbit', '3D'], ['walk', 'Walk']];
const WALLS: [WallMode, string][] = [['up', 'Walls up'], ['cutaway', 'Cutaway'], ['down', 'Walls down']];

const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function TopBar() {
  const s = useStore();
  const input = useRef<HTMLInputElement>(null);

  const open = async (file: File) => {
    try {
      if (file.size > 20_000_000) throw new Error('That file is too large to be a house file.');
      s.load(parseProject(await file.text()));
      s.set({ message: '' });
    } catch (e) {
      s.set({ message: (e as Error).message });
    }
  };
  const save = () => saveHouse(s.project, s.project.name);
  const photo = () => {
    const image = takePhoto();
    if (image) download(fileName(s.project.name, 'png'), image);
  };
  const replace = (what: string, run: () => void) => {
    if (window.confirm(`${what} This replaces the current house (you can still undo).`)) run();
  };

  return (
    <header className="topbar">
      <div className="brand">
        <Icon name="logo" />
        <span>Hearthline</span>
        <small className="version" title={COMMIT ? `Build ${COMMIT}` : undefined}>v{VERSION}</small>
      </div>
      <input className="title" aria-label="House name" value={s.project.name} onChange={(e) => s.mutate((p) => ({ ...p, name: e.target.value }))} />
      <div className="group">
        <button onClick={() => replace('Start an empty plot?', s.newProject)}>New</button>
        <button onClick={() => replace('Load the sample house?', () => s.load(sampleProject()))}>Sample</button>
        <button onClick={() => input.current?.click()}>Open</button>
        <button onClick={save}>Save</button>
        <button onClick={photo} title="Save a picture of the view">Photo</button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); e.target.value = ''; }} />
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
      <button title="Soft shading, glow, sharper picture and more lamps. Turn off to save power." className={s.quality === 'high' ? 'on' : ''} onClick={() => s.set({ quality: s.quality === 'high' ? 'low' : 'high' })}>HQ</button>
    </header>
  );
}
