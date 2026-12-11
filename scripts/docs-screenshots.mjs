/**
 * Takes the pictures of the Houses window in docs/images. Start the app with
 * `npm run dev` first; it needs Playwright and a Chromium:
 *
 *   npm i --no-save playwright-core
 *   CHROMIUM=/path/to/chromium node scripts/docs-screenshots.mjs [http://localhost:5173/]
 *
 * The 3D view is left out, so this works without a GPU, and the house
 * pictures are taken from the renders already in docs/.
 */
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5173/';
const out = new URL('../docs/images', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
await page.route(/\/src\/scene\/Scene\.tsx/, (route) => route.fulfill({ contentType: 'text/javascript', body: "import { useStore } from '/src/store/store.ts'; window.__hl = { store: useStore }; export function Scene() { return null; }" }));
await page.clock.install({ time: new Date('2026-12-01T09:00:00') });
await page.goto(url);
await page.waitForSelector('.topbar');
await page.evaluate(async () => { await new Promise((r) => { const q = indexedDB.deleteDatabase('hearthline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.clear(); localStorage.setItem('hearthline.quality', 'high'); });
await page.reload(); await page.waitForSelector('.topbar'); await page.clock.runFor(500);

// Build a small library with pictures taken from the renders in docs/.
await page.evaluate(async () => {
  const s = await import('/src/library/session.ts');
  const thumb = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 200;
      const sx = img.width * 0.07, sy = img.height * 0.1, sw = img.width * 0.86, sh = img.height * 0.78;
      const k = Math.max(320 / sw, 200 / sh); const w = 320 / k; const h = 200 / k;
      c.getContext('2d').drawImage(img, sx + (sw - w) / 2, sy + (sh - h) / 2, w, h, 0, 0, 320, 200);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.src = src;
  });
  const lib = s.library();
  const sample = s.currentId();
  const store = window.__hl.store;
  const base = store.getState().project;
  await lib.touch(sample, { thumbnail: await thumb('/docs/exterior.jpg') });
  const houses = [['Treehouse HQ', '/docs/upstairs.jpg'], ["Leo's castle", '/docs/cutaway.jpg'], ['Lake cabin', '/docs/evening.jpg']];
  for (const [name, img] of houses) await lib.create({ ...base, name }, { thumbnail: await thumb(img) });
  const old = await lib.create({ ...base, name: 'First try' }, { thumbnail: await thumb('/docs/walk.jpg') });
  await lib.trash(old.id);
  window.__thumb = thumb;
});
const steps = [['2026-12-03T17:40:00', '/docs/upstairs.jpg', 'opened'], ['2026-12-07T10:15:00', '/docs/cutaway.jpg', 'auto'], ['2026-12-08T18:05:00', '/docs/exterior.jpg', 'auto'], ['2026-12-09T15:10:00', '/docs/evening.jpg', 'opened'], ['2026-12-09T15:50:00', '/docs/walk.jpg', 'auto']];
for (const [i, [when, img, reason]] of steps.entries()) {
  await page.clock.setSystemTime(new Date(when));
  await page.evaluate(async ([i, img, reason]) => {
    const s = await import('/src/library/session.ts');
    const lib = s.library();
    const castle = (await lib.list()).find((h) => h.name === "Leo's castle");
    const base = await lib.load(castle.id);
    await lib.save(castle.id, { ...base, timeOfDay: 8 + i });
    await lib.touch(castle.id, { thumbnail: await window.__thumb(img) });
    await lib.addVersion(castle.id, reason);
  }, [i, img, reason]);
}
await page.clock.setSystemTime(new Date('2026-12-09T16:20:00'));
await page.evaluate(async () => { const s = await import('/src/library/session.ts'); await s.refresh(); });

const shot = async (name) => {
  await page.clock.runFor(300);
  const box = await page.locator('.houses').boundingBox();
  const bottom = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.houses > *, .houses .grid > *, .houses .versions > *, .houses section, .house .menu')].map((e) => e.getBoundingClientRect().bottom)));
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82, clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, bottom - box.y + 24) } });
};
await page.click('.topbar button:text("Houses")');
await page.waitForSelector('.houses .house');
await shot('houses');
await page.locator('.house', { hasText: "Leo's castle" }).locator('.more').click();
await page.clock.runFor(200);
await shot('houses-menu');
await page.click('text=Earlier versions…');
await page.waitForSelector('.version');
await page.clock.runFor(1000);
await page.waitForTimeout(500);
await shot('versions');
await page.click('.houses button:text("← Houses")');
await page.click('.houses button:has-text("Trash (")');
await shot('trash');
await page.click('.houses button:text("Close")');
await page.clock.setSystemTime(new Date('2026-12-20T10:00:00'));
await page.evaluate(async () => { const s = await import('/src/library/session.ts'); await s.refresh(); });
await page.clock.runFor(300);
await page.screenshot({ path: `${out}/reminder.jpg`, type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 1280, height: 130 } });
if (errors.length) console.error(errors);
else console.log(`Wrote the pictures to ${out}`);
await browser.close();
