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
| `src/library` | Every house in the browser. `library.ts` is the logic, `db.ts` the IndexedDB tables, `session.ts` connects the open house to it (autosave, versions, pictures), and `commands.ts` has what the Houses window does. |
| `src/scene` | The 3D scene. `House.tsx` turns floors into meshes, `builders.ts` builds walls, openings, stairs and roofs, `Overlays.tsx` draws previews and selection outlines, `Cameras.tsx` the three cameras, and `pointer/` turns mouse input into edits. |
| `src/catalog` | Furniture: `catalog.ts` lists every piece with its size and colours, `models/` builds them from boxes and cylinders with the helpers in `kit.ts`. |
| `src/materials` | Floor, wall, roof and ground finishes: photographed textures from `public/assets`, and patterns painted in code. |
| `src/ui` | The panels around the scene, the Houses window, and the keyboard. |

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
before it in `past` and undone ones in `future` (80 steps).

| Call | Use |
| --- | --- |
| `commit(fn)` | A change that is one undo step: a click, a button |
| `checkpoint()` then `mutate(fn)` | A drag or a slider: one undo step for many changes |
| `commitFloor` / `mutateFloor` | The same, for the active floor |
| `replace(project)` | Open another house, with a fresh history |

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
or changing tool just redraws.

Why a short stretch of frames rather than exactly one frame per change: some
results arrive a little later with no event to wait for (a texture decoding,
a mesh mounted after the commit, the shadow pass catching up). Things that
animate, such as camera moves and walls lowering in cutaway, call `wake` every
frame while they move, so they draw for as long as they last and then stop.

Rooms are worked out from the walls (`findRooms`) and kept per walls array
in a `WeakMap`, so the house, the overlays, picking and walking share one
result and nothing is stored in the project. The project is never changed in
place, which is what makes the cache safe; the shared result is frozen.

Picking tests only visible objects and skips anything tagged
`userData.noPick`, such as the land beyond the plot.
Furniture models merge their meshes by material (`catalog/merge.ts`), so a
chair is a few draw calls rather than dozens.

## Pointer tools

`scene/pointer/` splits pointer handling into:

- `picking.ts`: what is under the pointer, as a plan point on the active floor
  or terrain, or as a tagged object.
- `preview.ts`: the ghost each tool shows before you click.
- `drag.ts`: moving selected furniture, stairs, roofs, openings and walls.
- `Controller.tsx`: the events, and what a click does with each tool.

What a click actually changes is in the model (`model/edits.ts`,
`model/walls.ts`, `model/storeys.ts`), where it is tested.

## Keys

`ui/keymap.ts` lists every action with its default keys; people can rebind
them in the `?` window and the choices are kept in localStorage.
`ui/shortcuts.ts` runs the actions. Labels in the toolbar and hints ask the
keymap for the current key, so they follow rebinding.

## Tests

`npm test` runs the unit tests in Node with Vitest: the model (walls, rooms,
stairs, snapping, placement, house files), the store and editing actions, the
house library and session against an in-memory store, and the furniture
catalogue. `scripts/check-tools.mjs` covers the 3D side: it drives the running app in
Firefox with real mouse events, uses every building tool (rooms, walls, doors,
windows, furniture, dragging and undo, paint, eyedropper, stairs, roofs,
garden, delete) and checks what each changed in the house, and that the house
list gets pictures from the 3D view. Run it after changing anything in
`scene/`; how to set it up is at the top of the file.

`scripts/docs-screenshots.mjs` drives the app in a browser to take the
pictures of the Houses window in these docs.

## Adding things

**A piece of furniture.** Write a builder in the matching file in
`catalog/models/` (or a new file, added to `catalog/builders.ts`), then list it
in `catalog/catalog.ts` with its name, category, size in metres
`[width, height, depth]`, colours and how it mounts (floor, wall, ceiling, on a
surface, or rug).

**A finish.** Add it to `MATERIALS` in `materials/materials.ts` with a pattern
from `textures.ts`. For a photographed texture, add the Poly Haven asset to
`scripts/fetch-assets.mjs` and run `npm run assets`.

**A change to the house format.** See
[storage.md](storage.md#the-house-format-project): bump the version and add an
upgrade step, so every saved house still opens.

## Releasing

Each change bumps the version in `package.json` and gets a line in
`CHANGELOG.md`; the version shows next to the name in the top bar. Pushing to
`main` tests, builds and publishes the site to GitHub Pages.
