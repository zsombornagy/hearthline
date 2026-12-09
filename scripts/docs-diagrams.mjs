/**
 * Draws the diagrams in docs/model.md from the model code itself, so they show
 * what the app really does.
 *
 *   node scripts/docs-diagrams.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (path) => server.ssrLoadModule(path);
const { sampleProject } = await load('/src/model/sample.ts');
const { findRooms } = await load('/src/model/rooms.ts');
const { wallCorners } = await load('/src/model/walls.ts');
const { stairLayout, STAIR_SHAPES } = await load('/src/model/stairs.ts');
const { addWall } = await load('/src/model/walls.ts');
const { createFloor } = await load('/src/model/project.ts');
const { OUTER_WALL } = await load('/src/model/edits.ts');

const OUT = new URL('../docs/images/', import.meta.url);
const ink = '#2b2a27';
const accent = '#e2ac5a';
const fills = ['#e8dcc4', '#d6e3cf', '#d3dde8', '#ecd3cf', '#e3d7ea', '#f0e6c0'];
const font = 'font-family="Inter, system-ui, sans-serif"';

/** An SVG fitting `bounds` (plan metres) into `width` pixels, y down as in plan. */
function canvas(bounds, width, pad = 30, scale) {
  const [x0, y0, x1, y1] = bounds;
  const k = scale ?? (width - pad * 2) / (x1 - x0);
  const height = Math.round((y1 - y0) * k + pad * 2);
  const X = (x) => (pad + (x - x0) * k).toFixed(1);
  const Y = (y) => (pad + (y - y0) * k).toFixed(1);
  const pts = (poly) => poly.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ');
  const parts = [];
  return {
    k,
    X,
    Y,
    poly: (poly, attrs) => parts.push(`<polygon points="${pts(poly)}" ${attrs}/>`),
    line: (a, b, attrs) => parts.push(`<line x1="${X(a.x)}" y1="${Y(a.y)}" x2="${X(b.x)}" y2="${Y(b.y)}" ${attrs}/>`),
    text: (p, s, attrs = '') => parts.push(`<text x="${X(p.x)}" y="${Y(p.y)}" ${font} text-anchor="middle" ${attrs}>${s}</text>`),
    raw: (s) => parts.push(s),
    svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fbfaf7"/>${parts.join('')}</svg>\n`,
  };
}

const boundsOf = (points, margin = 0.5) => [
  Math.min(...points.map((p) => p.x)) - margin,
  Math.min(...points.map((p) => p.y)) - margin,
  Math.max(...points.map((p) => p.x)) + margin,
  Math.max(...points.map((p) => p.y)) + margin,
];

// Rooms: the sample house's ground floor, walls as mitred outlines, each room a face of the wall graph.
{
  const floor = sampleProject().floors[0];
  const rooms = findRooms(floor.walls);
  const c = canvas(boundsOf(floor.walls.flatMap((w) => [w.a, w.b]), 0.6), 720);
  rooms.forEach((r, i) => c.poly(r.polygon, `fill="${fills[i % fills.length]}" stroke="none"`));
  for (const w of floor.walls) {
    const k = wallCorners(floor.walls, w);
    c.poly([k.aL, k.bL, k.bR, k.aR], `fill="#7d7a73" stroke="${ink}" stroke-width="0.6"`);
  }
  for (const w of floor.walls) c.line(w.a, w.b, `stroke="${accent}" stroke-width="1.2" stroke-dasharray="3 3"`);
  const ends = new Map();
  for (const w of floor.walls) for (const p of [w.a, w.b]) ends.set(`${p.x},${p.y}`, p);
  for (const p of ends.values()) c.raw(`<circle cx="${c.X(p.x)}" cy="${c.Y(p.y)}" r="3.5" fill="${accent}" stroke="${ink}" stroke-width="0.8"/>`);
  rooms.forEach((r) => c.text(r.inner, `${r.area.toFixed(1)} m²`, `font-size="15" fill="${ink}"`));
  await writeFile(new URL('rooms.svg', OUT), c.svg());
}

// Walls split each other: two walls drawn across one another become four.
{
  let f = createFloor(0);
  f = addWall(f, { x: 0, y: 1 }, { x: 4, y: 1 }, OUTER_WALL);
  const before = f.walls.length;
  f = addWall(f, { x: 2, y: -0.5 }, { x: 2, y: 2.5 }, OUTER_WALL);
  const c = canvas([-0.6, -1.0, 4.6, 3.0], 420);
  const strong = ['#c9a25e', '#6b9a5b', '#5b7fa8', '#b5655a'];
  f.walls.forEach((w, i) => c.line(w.a, w.b, `stroke="${strong[i % strong.length]}" stroke-width="12" stroke-linecap="butt" opacity="0.85"`));
  f.walls.forEach((w) => c.line(w.a, w.b, `stroke="${ink}" stroke-width="1"`));
  for (const w of f.walls) for (const p of [w.a, w.b]) c.raw(`<circle cx="${c.X(p.x)}" cy="${c.Y(p.y)}" r="4" fill="${accent}" stroke="${ink}"/>`);
  c.text({ x: 2, y: 2.85 }, `${before} + 1 drawn → ${f.walls.length} walls`, `font-size="14" fill="${ink}"`);
  await writeFile(new URL('wall-split.svg', OUT), c.svg());
}

// Stairs: every shape's steps, the floor opening above, and where you step off.
{
  const width = 1;
  const layouts = STAIR_SHAPES.map((s) => ({ ...s, layout: stairLayout({ width, shape: s.id, mirror: false }) }));
  const cell = 260;
  const parts = [];
  let x = 0;
  const pointsOf = (layout) => [...layout.outline, ...layout.steps.flatMap((s) => s.poly)];
  // One scale for all four, so their sizes compare.
  const scale = Math.min(...layouts.map(({ layout }) => {
    const [x0, , x1] = boundsOf(pointsOf(layout), 0.7);
    return (cell - 48) / (x1 - x0);
  }), 48);
  for (const { name, layout } of layouts) {
    const [x0, y0, x1, y1] = boundsOf(pointsOf(layout), 0.7);
    // Centred in its column.
    const c = canvas([x0 - ((cell - 48) / scale - (x1 - x0)) / 2, y0, x1, y1], cell, 24, scale);
    c.poly(layout.outline, `fill="#fff3dc" stroke="${accent}" stroke-width="2" stroke-dasharray="5 4"`);
    layout.steps.forEach((s, i) => {
      const shade = Math.round(235 - (i / layout.steps.length) * 110);
      c.poly(s.poly, `fill="${s.landing ? '#cfd8c4' : `rgb(${shade},${shade - 8},${shade - 20})`}" stroke="${ink}" stroke-width="0.8"`);
    });
    const a = layout.outline[layout.arrival];
    const b = layout.outline[(layout.arrival + 1) % layout.outline.length];
    c.line(a, b, `stroke="#3a7d44" stroke-width="5"`);
    const { at, dir } = layout.bottom;
    c.line({ x: at.x - dir.x * 0.45, y: at.y - dir.y * 0.45 }, at, `stroke="${ink}" stroke-width="2" marker-end="url(#arrow)"`);
    const svg = c.svg();
    const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
    const h = Number(svg.match(/height="(\d+)"/)[1]);
    parts.push({ x, inner, h, name });
    x += cell;
  }
  const H = Math.max(...parts.map((p) => p.h)) + 30;
  const body = parts
    .map((p) => `<g transform="translate(${p.x},0)">${p.inner}<text x="${cell / 2}" y="${H - 10}" ${font} font-size="15" text-anchor="middle" fill="${ink}">${p.name}</text></g>`)
    .join('');
  const defs = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${ink}"/></marker></defs>`;
  await writeFile(new URL('stairs.svg', OUT), `<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="${H}" viewBox="0 0 ${x} ${H}"><rect width="100%" height="100%" fill="#fbfaf7"/>${defs}${body}</svg>\n`);
}

await server.close();
console.log('Wrote docs/images/rooms.svg, wall-split.svg and stairs.svg');
