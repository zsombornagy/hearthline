# How Hearthline is put together

A single-page app: React for the panels, three.js through react-three-fiber
for the scene, Zustand for state. There is no server; houses are kept in the
browser (see [storage.md](storage.md)).

## Layers

```mermaid
flowchart TD
  UI["ui/ — panels, top bar, Houses window, keys"]
  Scene["scene/ — 3D views, cameras, lighting, pointer tools"]
  Store["store/ — the open house, undo history, editing actions"]
  Library["library/ — every house, versions, trash, backups"]
  Model["model/ — the house and all the geometry, no 3D or React"]
  Catalog["catalog/ and materials/ — furniture models and finishes"]

  UI --> Store
  UI --> Library
  Scene --> Store
  Scene --> Catalog
  Library --> Store
  Store --> Model
  Scene --> Model
  Library --> Model
```

Arrows point at what a layer uses. Nothing in `model/` knows about React,
three.js or the browser, so it is all unit-tested in Node.

| Folder | What is there |
| --- | --- |
| `src/model` | The house format (`types.ts`) and everything computed from it: the wall graph, rooms, openings, stairs, roofs, terrain, furniture placement, walking. Upgrades for old files are in `migrate.ts`. See [model.md](model.md). |
| `src/store` | `store.ts` holds the open house, its undo history, the active tool, view and selection. `actions.ts` has the edits that more than one place uses: delete, turn, duplicate, copy and paste, stairs. |
| `src/library` | Every house in the browser. `library.ts` is the logic, `db.ts` the IndexedDB tables, `session.ts` connects the open house to it (autosave, versions, pictures), `commands.ts` has what the Houses window does, and `retention.ts` and `reminder.ts` decide which versions to keep and when to suggest a backup. |
| `src/scene` | The 3D scene. `House.tsx` turns floors into meshes, `builders.ts` builds walls, openings, stairs and roofs, `Overlays.tsx` draws previews and selection outlines, `Cameras.tsx` the three cameras, and `pointer/` turns mouse input into edits. |
| `src/catalog` | Furniture: `catalog.ts` lists every piece with its size and colours, `models/` builds them from boxes and cylinders with the helpers in `kit.ts`. |
| `src/materials` | Floor, wall, roof and ground finishes: photographed textures from `public/assets`, and patterns painted in code. |
| `src/ui` | The panels around the scene, the Houses window, and the keyboard. The Inspector sits in `PlacedPanel.tsx`, which moves and resizes it; `panelPlace.ts` keeps where, from the nearer side, and fits it into smaller windows without changing what is saved. |

## Starting up

`index.html` holds a loading screen in plain HTML and CSS, with a small script
that draws the bar, so it shows before the 2 MB of scripts arrive. Its
version number is written into the page when it is built (`%APP_VERSION%`,
replaced by a small plugin in `vite.config.ts`). The script
offers `window.hearthlineBoot`: `step(at, upTo, label)` moves the bar to `at`
and lets it creep towards `upTo` until the next step, `done()` fades it out
and `fail(message)` shows the message and a **Reload** button. Errors and
rejected promises before `done()` count as a failed start.

`main.tsx` reports each step: the texture list, then the app's parts (loaded
in parallel, a step each), opening the house (`boot` in `session.ts`) and the
person's pictures. After the app is first drawn it waits for the textures,
counted by three.js's `DefaultLoadingManager`, for at most 12 seconds.
`scene/Pacer.tsx` passes the manager's events on, so both can listen.

## One change, start to finish

Say someone drags a sofa.

1. `scene/pointer/Controller.tsx` gets the pointer events. `picking.ts` casts a
   ray and finds the sofa: every 3D object carries a `userData.pick` tag naming
   what it is.
2. On the first movement, the store takes an undo **checkpoint**. Each move
   after that calls `drag.ts`, which uses `model/placement.ts` to work out
   where the sofa goes and replaces it in the floor with **`mutateFloor`**.
3. The store holds a new `Project` object. Everything in it is immutable, so
   parts that did not change are the same objects as before.
4. React components select just the part they show. The other floors, walls
   and items are unchanged objects, so they do not rebuild; only the sofa moves.
5. The scene is drawn on demand: the store change calls `wake()` in
   `scene/render.ts`, which draws frames for a moment and then stops.
6. The library session notices the project changed and saves it 0.6 seconds
   after the last change, keeping a version every ten minutes.

## State and undo

`store.ts` keeps the open house as one immutable `Project`, with the states
before it in `past` and undone ones in `future` (80 steps). Nothing in a
project is ever changed in place: an edit builds a new project that shares
every unchanged part with the old one. That makes undo cheap (`past` holds
whole projects, but they share almost all their objects), lets React skip
everything whose object did not change, and lets caches key on objects (see
rooms below).

There are two ways to change the house, depending on whether the change is
one step or many:

| Call | Use |
| --- | --- |
| `commit(fn)` | A change that is one undo step: a click, a button |
| `checkpoint()` then `mutate(fn)` | A drag or a slider: one undo step for many changes |
| `commitFloor` / `mutateFloor` | The same, for the active floor |
| `replace(project)` | Open another house, with a fresh history |

A click is one call:

```ts
commitFloor((f) => addRectangleRoom(f, a, b)); // undo removes the room
```

A drag or a slider changes the house dozens of times but should undo in one
step, so it saves the starting state once and then changes without
recording:

```ts
checkpoint();                                          // when the drag starts moving
mutate((p) => ({ ...p, houseLevel: 1.2 }));            // on every move
```

When walls change, `commitFloor` carries each room's floor finish over to the
rooms that replaced it (`keepFloors` in `model/rooms.ts`), so splitting a room
does not lose its flooring.

Things that belong to the browser rather than the house, such as the HQ
setting and rebound keys, are kept in localStorage, not in the project.

## Drawing on demand

`Canvas` runs with `frameloop="demand"`: nothing is drawn while nothing changes,
so an idle tab uses no power. Anything that changes the picture calls
`wake(ms, shadows)`; `Pacer.tsx` keeps drawing until that time has passed, and
only refreshes the shadow maps when something that casts shadows moved. A
store change counts as moving shadows only when it touches the house, the
floor shown, the view, the wall display or the quality; selecting something
or changing tool just redraws. A change to nothing but the ground (a brush
step) does not count either, as the ground only receives shadows; the stroke
redraws them once when the mouse is released.

Why a short stretch of frames rather than exactly one frame per change: some
results arrive a little later with no event to wait for (a texture decoding,
a mesh mounted after the commit, the shadow pass catching up). Things that
animate, such as camera moves and walls lowering in cutaway, call `wake` every
frame while they move, so they draw for as long as they last and then stop.

The land around the plot is only rebuilt when the heights along the plot's
edge change (`edgeKey` in `Ground.tsx`). It used to be rebuilt on every
brush step inside the plot, about 30 ms each, which made the garden tools
sluggish.

`Atmosphere` is memoised. The scene around it re-renders on every change to
the house, and each re-render made drei's `Environment` draw its six cube
faces and blur them again, on every brush step and every edit.

Pointer moves are handled at most once per animation frame (`Controller.tsx`
keeps the latest event and handles it in `requestAnimationFrame`; a press or
release handles any waiting move first). A mouse reports moves far faster
than a slow machine draws.

The ground's mesh replaces its `raycast` with `rayToTerrain`
(`model/terrain.ts`), which walks the height grid in half-cell steps and
narrows the crossing down, instead of testing its 29,000 triangles: about
0.05 ms instead of 3 ms per pointer move. A test checks it against three.js's
own triangle test.

On a slow computer the app drops to the faster look by itself, once
(`watchSpeed` in `Pacer.tsx`). Only while the high quality is the default
nobody chose: after the first six seconds it samples the gaps between frames
drawn back to back, and if the median of 40 is slower than 1/12 s it switches
to low, saves that like a choice, and says so. Once a quality is saved, by
the HQ button or this check, it never runs again. The browser check scripts
save a quality first, as software drawing would trip it.

Rooms are worked out from the walls (`findRooms`) and kept per walls array
in a `WeakMap`, so the house, the overlays, picking and walking share one
result and nothing is stored in the project. The project is never changed in
place, which is what makes the cache safe; the shared result is frozen.

To find what is slow, `` ` `` shows a readout (`scene/Stats.tsx`): frames per
second, the slowest frame, draw calls and triangles per whole frame (shadow
maps and HQ effects included), and whether shadows are being redrawn. It
reads "idle" when nothing is drawn; a readout that stays busy while nothing
moves points at something waking the scene for no reason.

The number of lamps that can light the scene is fixed at 8 in both
qualities. three.js builds the number of lights into every shader, so a
different count per quality used to recompile every material when switching
HQ, freezing the page for seconds.

Picking tests only visible objects and skips anything tagged
`userData.noPick`, such as the land beyond the plot, which has tens of
thousands of triangles and can never be clicked.

Furniture models are built from many small boxes and cylinders, then merged
(`catalog/merge.ts`): parts sharing a material become one mesh, so a chair is
a few draw calls rather than dozens. Parts that cast or receive shadows
differently, are hidden, or are drawn in a set order are kept apart, and so is
any named group that moves on its own, such as a door leaf. Only a piece with
parts of its own look is merged part by part. Merged shapes are kept once per
piece and shared by all its colours, which differ only in materials
(`catalog/coloured.ts`), so dragging in the colour picker does not pile up
copies in memory.

A texture layout (`laidOut` in `materials/layout.ts`) is a copy of a
material whose textures are copies with their own repeat, turn, offset and
wrapping. Copies of a texture share its image (`texture.source`), so the
image goes to the graphics card once. Both are cached by layout. Part meshes
carry two extra sets of UVs made when the model is first labelled: `metric`,
in metres, for finishes, and `fit`, 0 to 1 across each side of a box, for
**Once**. Both read the right way round from the front, the right and above.
Walls and room floors take their finish through `laidSurface`, which lays out
the shared finish material the same way. Their UVs are already in metres
(along the wall and up it; across the plan for floors).

The person's own pictures are kept by the library (`library/pictures.ts`,
`library/myPictures.ts`) and drawn by `materials/pictures.ts`, which keeps one
texture per picture, sized in metres by the picture's `size`. `main.tsx`
loads them before the first drawing. Pieces using a picture are built again
when the pictures change (`useMyPictures().version`).

What grows around the plot (`scene/Scenery.tsx`) is one instanced mesh per
kind of plant: at most six extra draw calls and about 140,000 triangles in
the wheat field, half that in the faster look. Green hills, the default, adds
nothing. The plants follow only the heights along the plot's edge, so brush
strokes inside the garden leave them alone. Their shader shrinks those between
the camera and the plot, except in walk mode.

## Pointer tools

`scene/pointer/` splits pointer handling into:

- `picking.ts`: what is under the pointer. It casts a ray from the camera
  through the pointer and answers three kinds of question: the plan point on
  the active floor's level (or on the terrain, outdoors on the ground floor);
  the nearest tagged object, where the innermost tag wins so a door is picked
  before the wall it is in; and the room under the pointer, ignoring anything
  standing in it.
- `preview.ts`: the ghost each tool shows before you click: the wall about to
  be drawn, the piece about to be placed, the stair in red where it would not
  fit. Ghosts live in their own small store (`scene/ghost.ts`), so moving the
  pointer redraws the preview without touching the house or its history.
- `drag.ts`: moving selected furniture, stairs, roofs, openings and walls.
  Each kind of object knows how it follows the pointer; furniture, for
  instance, goes through `model/placement.ts` again so it still backs onto
  walls and stands on tables while dragged.
- `Controller.tsx`: the pointer events, and what a click does with each tool.

A press only becomes a drag after the pointer has moved 5 pixels, so a click
with a slightly shaky hand selects rather than nudges. The undo checkpoint is
taken at that moment, not on the press, so a plain click adds nothing to the
history. A right click without dragging cancels: it stops a wall run or a
rectangle, and otherwise goes back to the Select tool; a right drag orbits the
camera as usual.

What a click actually changes is in the model (`model/edits.ts`,
`model/walls.ts`, `model/storeys.ts`), where it is tested in Node. The
controller only works out where the click was and which edit to call.

## Keys

`ui/keymap.ts` lists every action once (`ACTIONS`): its id, label, group and
default keys. Keys are stored by physical position (`KeyZ`, `Digit9`), so the
layout is the same on any keyboard language. People can rebind any action in
the keys window (the **Keys** button, or `?`); only the changes are kept, in
localStorage under `hearthline.keys.v1`, so new actions in later versions get
their default keys.

`ui/shortcuts.ts` runs the actions. It ignores keys while you type in a text
field, and while the Houses window is open it only listens for `Esc`. Movement
keys (`WASD`, `Q`, `E`) are not actions that fire once: the keymap keeps a set
of keys held down (`held`), and the cameras read it every frame.

`Space` sits down in walk mode (the **Walk** group). The walking camera puts
its sit-or-get-up function into `scene/walkControls.ts` while it is in use,
along with the hint line naming the seat in front of you.

Labels in the toolbar, the hints at the bottom and the furniture panel ask the
keymap for the current key (`keyFor`), so they follow rebinding.

## Tests

`npm test` runs the unit tests in Node with Vitest: the model (walls, rooms,
stairs, snapping, placement, house files), the store and editing actions, the
house library and session against an in-memory store, and the furniture
catalogue. `scripts/check-tools.mjs` covers the 3D side: it drives the running app in
Firefox with real mouse events, uses every building tool (rooms, walls, doors,
windows, furniture, dragging and undo, paint, eyedropper, stairs, roofs,
garden, delete) and checks what each changed in the house, and that the house
list gets pictures from the 3D view. Run it after changing anything in
`scene/`:

```bash
npm run dev                                   # in one terminal
npm i --no-save playwright-core && npx playwright-core install firefox
node scripts/check-tools.mjs                  # prints ok or FAIL per check
```

It uses Firefox because Playwright's Firefox draws WebGL without a graphics
card, which also makes it work on a server; there, run it under `xvfb-run`
with `HEADED=1`.

Two more scripts make the pictures in these docs:
`scripts/docs-screenshots.mjs` photographs the Houses window in a running app,
and `scripts/docs-diagrams.mjs` draws the wall, room and stair diagrams in
[model.md](model.md) from the model code itself, so they show what the code
really does.

## Adding things

**A piece of furniture.** Write a builder in the matching file in
`catalog/models/` (or a new file, added to `catalog/builders.ts`), then list it
in `catalog/catalog.ts` with its name, category, size in metres
`[width, height, depth]`, colours and how it mounts (floor, wall, ceiling, on a
surface, or rug).

Build it from the material helpers in `catalog/kit.ts`, chosen by what the
part is made of; each is tinted by the colour passed in, so the colour options
work the same with any of them:

| Helper | For | Surface |
| --- | --- | --- |
| `wood` | Solid or veneered wood | Grain, with faint pores in the relief |
| `fabric` | Upholstery, cushions, curtains | A fine weave |
| `pile` | Rugs and carpets | Dense, deep tufts |
| `painted` | Painted cabinets, kids' furniture, painted metal | A faint orange peel and uneven sheen |
| `metal` | Steel, brass, chrome | Fine brushed scratches in the highlights |
| `stoneTop` | Worktops | A seamless marble slab, or another finish by id |
| `matte` | Plastic, enamel, glaze, printed pictures | None: plain colour |
| `ceramic`, `glass`, `glow` | Sanitaryware, glazing, lamps | Glossy, clear, lit |

The surfaces are patterns drawn in code (`materials/textures.ts`), so they
add no downloads.

A screen goes on with `addScreen(kit, w, h, at, screenMaterial(channel, idle))`
from `catalog/screens.ts`, and the piece's id goes in `SCREEN_ITEMS`. Away
from walk mode a screen shows its idle glow (or dark glass); walking within
10 m of it plays its channel: `tv`, `desktop`, `retro`, `arcade` or `racing`.
Each channel is one small canvas drawn about twelve times a second by
`scene/ScreenShow.tsx` and shared by every screen showing it, and only a frame
per picture is drawn, so a TV playing does not keep the scene drawing flat
out.

**A finish.** Add it to `MATERIALS` in `materials/materials.ts` with a pattern
from `textures.ts`. For a photographed texture, add the Poly Haven asset to
`scripts/fetch-assets.mjs` and run `npm run assets`.

**A change to the house format.** See
[storage.md](storage.md#the-house-format-project): bump the version and add an
upgrade step, so every saved house still opens.

## Releasing

Each change bumps the version in `package.json` and gets a line in
`CHANGELOG.md`; the version shows next to the name in the top bar, so anyone
can tell which version they are using. Clicking it opens the "What's new"
window (`ui/WhatsNew.tsx`), which shows `CHANGELOG.md` itself, bundled at
build time (`ui/changelog.ts` imports it with `?raw` and splits it at each
`## version` heading). Only bullet points, `**bold**` and `` `code` `` are
drawn, so keep entries to those. A dot on the version marks a version whose
changes this browser has not opened yet (`hearthline.seenVersion` in
localStorage). Each heading carries the day the version came out,
`## 0.8.0 — 2026-12-14`, which the window shows in the browser's own date
format. A test checks that the changelog's newest entry is the version in
`package.json` and that every entry is dated, newest first, so a bump without
an entry fails the build. Pushing to `main` runs the GitHub
Actions workflow in `.github/workflows/deploy.yml`: it installs, runs the unit
tests, builds, and publishes `dist/` to GitHub Pages. A failing test stops the
release. Deploys run one at a time: two at once once left the site with empty
files. A deploy can also be started by hand from the Actions tab.

If the house format changed, remember that an open tab of the old version
refuses houses saved by the new one and asks to reload (see
[storage.md](storage.md#the-house-format-project)).
