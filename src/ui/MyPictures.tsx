import { useEffect, useRef, useState } from 'react';
import { addPictures, deletePicture, housesUsing, renamePicture, resizePicture, useMyPictures, type PictureMeta } from '../library/myPictures';
import { pictureFinish, PICTURE_SIZES } from '../library/pictures';

/** A button that opens the file picker for pictures, and reports the ids of those added. */
export function AddPictures({ onAdded, children, className }: { onAdded?: (ids: string[]) => void; children: React.ReactNode; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={className} onClick={() => input.current?.click()}>{children}</button>
      <input
        ref={input} type="file" accept="image/*" multiple hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) onAdded?.(await addPictures(files));
        }}
      />
    </>
  );
}

const thumb = (p: PictureMeta) => ({ background: `#fff url("${p.url}") center / cover` });

/** The person's pictures as finishes for a part, with a way to add more. */
export function PictureSwatches({ value, onPick }: { value?: string; onPick: (finish: string) => void }) {
  const list = useMyPictures((s) => s.list);
  return (
    <>
      <h3 className="with-action">
        My pictures
        {list.length > 0 && <button className="mini" onClick={() => useMyPictures.setState({ managing: true })}>Manage</button>}
      </h3>
      <div className="swatches">
        {list.map((p) => (
          <button key={p.id} className={value === pictureFinish(p.id) ? 'on' : ''} title={p.name} onClick={() => onPick(pictureFinish(p.id))}>
            <i style={thumb(p)} />
            <span>{p.name}</span>
          </button>
        ))}
        <AddPictures className="add-picture" onAdded={(ids) => ids[0] && onPick(pictureFinish(ids[0]))}>
          <i>+</i>
          <span>Add picture</span>
        </AddPictures>
      </div>
    </>
  );
}

function PictureCard({ p }: { p: PictureMeta }) {
  const [name, setName] = useState(p.name);
  const [size, setSize] = useState(String(p.size));
  useEffect(() => setName(p.name), [p.name]);
  useEffect(() => setSize(String(p.size)), [p.size]);
  const remove = async () => {
    const used = await housesUsing(p.id);
    const where = used.length ? `It is used in ${used.join(', ')}; those parts will go back to how they were. ` : '';
    if (confirm(`Delete the picture “${p.name}”? ${where}This cannot be undone.`)) await deletePicture(p.id);
  };
  const saveSize = () => {
    const n = Number(size.replace(',', '.'));
    if (Number.isFinite(n) && n > 0 && n !== p.size) void resizePicture(p.id, n);
    else setSize(String(p.size));
  };
  return (
    <div className="picture">
      <div className="image" style={thumb(p)} />
      <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== p.name && renamePicture(p.id, name)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <label>
        Covers
        <input type="number" min={PICTURE_SIZES.min} max={PICTURE_SIZES.max} step={0.05} value={size} onChange={(e) => setSize(e.target.value)} onBlur={saveSize} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        m across
      </label>
      <small>{p.width} × {p.height} pixels</small>
      <button className="danger" onClick={remove}>Delete</button>
    </div>
  );
}

/** The window listing the person's pictures. */
export function MyPictures() {
  const { list, managing } = useMyPictures();
  const close = () => useMyPictures.setState({ managing: false });
  useEffect(() => {
    if (!managing) return;
    const esc = (e: KeyboardEvent) => e.code === 'Escape' && close();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [managing]);
  if (!managing) return null;
  return (
    <div className="modal" onPointerDown={close}>
      <section className="keys pictures" role="dialog" aria-label="My pictures" onPointerDown={(e) => e.stopPropagation()}>
        <header>
          <h2>My pictures</h2>
          <AddPictures>Add pictures</AddPictures>
          <button onClick={close}>Close</button>
        </header>
        <p className="note">
          Pictures stay in this browser; nothing is uploaded. They go into Back up all, and into a house’s file when the house uses them.
          “Covers” is how wide one picture is when it is laid on a part; the texture’s size slider makes it bigger or smaller from there.
        </p>
        <div className="picture-grid">
          {list.map((p) => <PictureCard key={p.id} p={p} />)}
          {!list.length && <p>No pictures yet.</p>}
        </div>
      </section>
    </div>
  );
}
