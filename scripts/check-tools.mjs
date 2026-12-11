/**
 * Uses every pointer tool through real mouse events in a browser and checks
 * what each one changed: room, wall, doors, windows, furniture, dragging,
 * undo, floor and wall paint, eyedropper, stairs, roof, garden, delete.
 * Start the app with `npm run dev` first. It needs Playwright's Firefox, which
 * draws WebGL without a GPU:
 *
 *   npm i --no-save playwright-core && npx playwright-core install firefox
 *   node scripts/check-tools.mjs [http://localhost:5173/]
 *
 * On a Linux machine without a display, run it under `xvfb-run` with HEADED=1.
 */
import { firefox } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5173/';
const b = await firefox.launch({ headless: !process.env.HEADED, firefoxUserPrefs: { 'webgl.force-enabled': true } });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('dialog', (d) => d.accept());
// Software drawing is slow; keep the quality fixed so the slow-machine check stays out of the way.
await p.addInitScript(() => localStorage.getItem('hearthline.quality') || localStorage.setItem('hearthline.quality', 'high'));
await p.goto(url);
await p.waitForFunction(() => window.__hl?.three, null, { timeout: 60000 });
await p.waitForTimeout(3000);
const st = (fn) => p.evaluate(fn);
const floor = () => st(() => { const s = window.__hl.store.getState(); return s.project.floors[s.floorIndex]; });
// Screen position of a plan point on the active floor.
const at = (x, y, lift = 0) => p.evaluate(([x, y, lift]) => {
  const { camera, gl } = window.__hl.three();
  const s = window.__hl.store.getState();
  const v = camera.position.clone().set(x, 0.12 + s.floorIndex * 3 + lift, y).project(camera);
  const r = gl.domElement.getBoundingClientRect();
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}, [x, y, lift]);
const click = async (x, y, opts = {}) => { const q = await at(x, y, opts.lift ?? 0); await p.mouse.move(q.x, q.y); await p.waitForTimeout(80); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150); };
const drag = async (a, b2, opts = {}) => {
  const q = await at(...a, opts.lift ?? 0); const r = await at(...b2, opts.to ?? opts.lift ?? 0);
  await p.mouse.move(q.x, q.y); await p.mouse.down();
  for (let i = 1; i <= 8; i++) { await p.mouse.move(q.x + (r.x - q.x) * i / 8, q.y + (r.y - q.y) * i / 8); await p.waitForTimeout(40); }
  await p.mouse.up(); await p.waitForTimeout(200);
};
const key = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(150); };
let failed = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` (${extra})`}`);
};

await p.click('.topbar button:text("New")'); await p.waitForTimeout(800);
await key('1'); await p.waitForTimeout(800);

await key('r'); await drag([0, 0], [5, 4]);
let f = await floor();
check('room tool draws 4 walls', f.walls.length === 4, f.walls.length);

await key('b'); await click(2.5, 0); await click(2.5, 4);
f = await floor();
const rooms = await st(async () => { const m = await import('/src/model/rooms.ts'); const s = window.__hl.store.getState(); return m.findRooms(s.project.floors[0].walls).length; });
check('wall tool splits the room', rooms === 2, `${f.walls.length} walls, ${rooms} rooms`);
check('partition is thin', f.walls.some((w) => w.thickness < 0.15));
await key('Escape');

await key('o'); await click(1.2, 0); f = await floor();
check('door tool adds a door', f.openings.length === 1 && f.openings[0].kind === 'door');
await key('n'); await click(4, 4); f = await floor();
check('window tool adds a window', f.openings.some((o) => o.kind === 'window'));

await st(() => window.__hl.store.getState().setTool({ type: 'item', catalogId: 'armchair', variant: 0 }));
await click(1.2, 2); f = await floor();
check('furnish places an armchair', f.items.length === 1, JSON.stringify(f.items[0] && { x: f.items[0].x, y: f.items[0].y }));

await key('v');
const before = f.items[0];
await drag([before.x, before.y], [before.x + 0.6, before.y + 0.5], { lift: 0.4 });
f = await floor();
check('select tool drags it', Math.abs(f.items[0].x - before.x) > 0.3, `${before.x},${before.y} → ${f.items[0].x},${f.items[0].y}`);
await key('Control+z'); f = await floor();
check('one undo puts it back', f.items[0].x === before.x && f.items[0].y === before.y);

await st(() => window.__hl.store.getState().setTool({ type: 'paint', target: 'floor', material: 'marble' }));
await click(1, 1); f = await floor();
check('floor paint lays a finish', f.roomStyles.some((r) => r.floor === 'marble'));

await key('v');
await drag([5, 1], [6, 1], { lift: 1.4 });
f = await floor();
check('dragging a wall moves it and stretches its neighbours', f.walls.some((w) => w.a.x === 6 && w.b.x === 6), f.walls.map((w) => `${w.a.x},${w.a.y}-${w.b.x},${w.b.y}`).join(' '));

await key('k'); const item = f.items[0]; await click(item.x, item.y, { lift: 0.4 }); f = await floor();
check('delete tool removes the armchair', f.items.length === 0);

await key('u'); await click(4.5, 2); f = await floor();
let msg = await st(() => window.__hl.store.getState().message);
check('stair tool refuses a stair a wall runs through', f.stairs.length === 0 && /wall runs through/.test(msg), `${f.stairs.length} stairs ${msg}`);
const floors = await st(() => window.__hl.store.getState().project.floors.length);
check('a refused stair adds no storey', floors === 1, floors);

await key('Escape'); await key('2'); await p.waitForTimeout(600); await key('1'); await p.waitForTimeout(600);
await st(() => window.__hl.store.getState().setFloor(0));
await key('h'); await drag([-0.3, -0.3], [6.3, 4.3]);
const roofs = await st(() => window.__hl.store.getState().project.roofs.length);
check('roof tool drags a roof', roofs === 1);

await st(() => window.__hl.store.getState().setFloor(0));
await key('j'); const t0 = await st(() => window.__hl.store.getState().project.terrain.heights.reduce((a, b) => a + b, 0));
await drag([10, 6], [10, 8]);
const t1 = await st(() => window.__hl.store.getState().project.terrain.heights.reduce((a, b) => a + b, 0));
check('garden brush raises the ground', t1 > t0, `${t0.toFixed(2)} → ${t1.toFixed(2)}`);

await p.click('.topbar button:text("New")'); await p.waitForTimeout(800);
await key('1'); await p.waitForTimeout(800);
await key('r'); await drag([0, 0], [10, 8]);
f = await floor();
check('a second, larger room', f.walls.length === 4);

// Wall paint: click the top of the west wall, just inside.
await st(() => window.__hl.store.getState().setTool({ type: 'paint', target: 'wall', material: 'brickRed' }));
await click(0.05, 4, { lift: 2.8 }); f = await floor();
const west = f.walls.find((w) => w.a.x === 0 && w.b.x === 0);
check('wall paint paints one face', [west.matA, west.matB].filter((m) => m === 'brickRed').length === 1, `${west.matA}/${west.matB}`);
await p.keyboard.down('Shift'); await click(10 - 0.05, 4, { lift: 2.8 }); await p.keyboard.up('Shift'); f = await floor();
const painted = f.walls.flatMap((w) => [w.matA, w.matB]).filter((m) => m === 'brickRed').length;
check('shift-click paints the whole room', painted === 4, painted);

await key('i'); await click(0.05, 4, { lift: 2.8 });
const tool = await st(() => JSON.stringify(window.__hl.store.getState().tool));
check('eyedropper picks up the wall finish', tool.includes('brickRed'), tool);

await key('o'); await click(3, 0); f = await floor();
const door = f.openings[0];
await key('v'); await key('2'); await st(() => window.__hl.store.getState().set({ exterior: false, wallMode: 'cutaway' })); await p.waitForTimeout(1500);
await drag([3, 0], [6, 0.3], { lift: 1, to: 0 });
f = await floor();
check('dragging a door slides it along the wall', f.openings[0].offset > door.offset + 2, `${door.offset} → ${f.openings[0].offset}`);

await key('1'); await p.waitForTimeout(800);
await key('u'); await click(5, 4); f = await floor();
msg = await st(() => window.__hl.store.getState().message);
check('stair placed', f.stairs.length === 1, msg);
const floors2 = await st(() => window.__hl.store.getState().project.floors.length);
check('stair adds the storey above', floors2 === 2);
await st(() => window.__hl.store.getState().setFloor(0));
await key('v');
const s0 = (await floor()).stairs[0];
await drag([s0.x, s0.y], [s0.x - 1.5, s0.y], { lift: 0.5 });
f = await floor();
check('dragging a stair moves it', Math.abs(f.stairs[0].x - (s0.x - 1.5)) < 0.3, `${s0.x} → ${f.stairs[0].x}`);


// The house list shows a picture taken from the 3D view.
await p.click('.topbar button:text("Houses")');
await p.waitForTimeout(1500);
const pictured = await p.$$eval('.houses .house img', (imgs) => imgs.filter((i) => i.src.startsWith('data:image/jpeg')).length);
check('houses get pictures from the 3D view', pictured >= 2, pictured);

check('no errors on the page', !errs.length, errs.join('; '));
await b.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);
