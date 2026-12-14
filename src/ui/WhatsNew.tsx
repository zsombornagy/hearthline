import { Fragment, useEffect, type ReactNode } from 'react';
import { VERSION } from '../version';
import { releaseDay, RELEASES, useWhatsNew } from './changelog';

/** The little markdown the changelog uses: **bold** and `code`. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Every change, newest first, opened from the version number in the top bar. */
export function WhatsNew() {
  const { open, show } = useWhatsNew();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.code === 'Escape' && show(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, show]);
  if (!open) return null;
  return (
    <div className="modal" onPointerDown={() => show(false)}>
      <section className="keys news" role="dialog" aria-label="What's new" onPointerDown={(e) => e.stopPropagation()}>
        <header>
          <h2>What’s new</h2>
          <button onClick={() => show(false)}>Close</button>
        </header>
        <p className="note">You are on version {VERSION}.</p>
        {RELEASES.map((r) => (
          <article key={r.version}>
            <h3>
              {r.version}
              {r.date && <time dateTime={r.date}>{releaseDay(r.date)}</time>}
              {r.version === VERSION && <span className="current">this version</span>}
            </h3>
            <ul>
              {r.changes.map((c, i) => <li key={i}>{inline(c)}</li>)}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}
