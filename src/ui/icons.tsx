const PATHS: Record<string, string> = {
  logo: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
  select: 'M5 3l14 8-6 1.5L10 19z',
  wall: 'M3 5h18v14H3zM3 12h18M9 5v7M15 12v7',
  room: 'M4 4h16v16H4zM4 4l3 3M20 20l-3-3',
  door: 'M6 21V3h12v18M3 21h18M14 12h1',
  window: 'M4 4h16v16H4zM12 4v16M4 12h16',
  item: 'M4 12V8a3 3 0 013-3h10a3 3 0 013 3v4M2 12h4v4h12v-4h4v7H2z',
  paint: 'M4 4h13v6H4zM17 7h3v6h-8v3M10 16h4v5h-4z',
  stair: 'M3 21h5v-5h5v-5h5V6h3',
  roof: 'M2 13L12 4l10 9M6 12v8h12v-8',
  terrain: 'M2 19l6-10 4 6 3-4 7 8zM17 6a1.5 1.5 0 100 .1',
  delete: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6',
  redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
