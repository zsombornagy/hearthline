# Hearthline

A house builder and interior designer that runs in the browser. Draw rooms,
add doors and windows, furnish up to four storeys, roof the house, shape the
garden, then walk through it.

**[Try the live demo](https://zsombornagy.github.io/hearthline/)**

![The sample house](docs/exterior.jpg)

| Cutaway building view | Upper floor |
| --- | --- |
| ![Cutaway](docs/cutaway.jpg) | ![Upstairs](docs/upstairs.jpg) |

| First-person walk-through | Evening lighting |
| --- | --- |
| ![Walk mode](docs/walk.jpg) | ![Evening](docs/evening.jpg) |

## Features

- **Building:** room and wall tools with snapping to wall ends, the grid and straight 0°/45°/90° lines; drag a wall to move it and the walls joined to it stretch along
- **Doors and windows:** 27 styles, including arched, round, barn, pocket, sliding and garage doors; resizable, sliding along walls
- **Finishes:** 63 photographed and generated floor, wall, roof and ground materials with normal and roughness maps
- **Colours:** tint any wall side or floor, and recolour furniture, whole or part by part with 16 finishes or your own pictures, sized, turned and repeated as you like, door leaves, frames and handrails with a palette or a free colour picker
- **Furnishing:** 250 items in 19 categories with colour options, from living, dining and bedroom furniture to kids' rooms for every age, plants, music and rehearsal gear, craft workshops (pottery wheel, kiln, loom), gaming and retro computers, football (goals, balls, a garden pitch, a pitch rug and table football); wall snapping, things to hang on walls (TVs, art, shelves) and stacking on tables
- **Pools, terraces and balconies:** in-ground pools that cut the lawn or the floor, hot tubs, decks and stone terraces, and balconies hung on any storey that you can walk out onto
- **Multiple floors:** straight, L, U and spiral staircases with open or closed steps and post, spindle, cable, glass or solid railings; railings on each side can be switched on or off and are left off along walls automatically; stairs snap to walls, check that they fit, and cut and rail their own openings in the floor above
- **Roofs:** gable, hip, shed and flat, with adjustable pitch and overhang
- **Garden:** terrain sculpting, ground surfaces, planting and outdoor furniture; set the house's level to dig it in or raise it, and choose the surroundings: hills, meadow, forest, mountains, beach, lake, river, wheat field, swamp, desert or snow
- **Views:** top-down plan with room areas, 3D with wall cutaway, and first-person walking with collision, stairs and opening doors; sit on chairs and sofas, lie on beds, swing on the swing set and kick footballs into goals
- **Lighting:** time of day, sun shadows, working lamps, ambient occlusion and bloom
- **Houses:** keep as many houses as you like, each autosaved in the browser with a picture; go back to earlier versions from minutes, days or months ago; a trash you have to empty yourself; download one house or back up all of them in one file ([how they are stored](docs/storage.md))
- **Projects:** undo and redo, JSON house files and PNG snapshots; the version is shown next to the title and changes are listed in [CHANGELOG.md](CHANGELOG.md)

Many textures are CC0 scans from [Poly Haven](https://polyhaven.com)
([credits](public/assets/CREDITS.md)). All furniture models and the remaining
textures are generated in code.

## Run it

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

`npm test` runs the unit tests and `npm run build` type-checks and builds into `dist/`.
`npm run assets` downloads the textures again.

## Controls

The keys follow The Sims 4 and inZOI where they agree. Press `?` in the app for
the full list; every key can be rebound there, and your choices are remembered.

| Action | Keys |
| --- | --- |
| Move camera / faster | `W` `A` `S` `D` or arrows / hold `Shift` |
| Lower / raise camera | `Q` / `E` |
| Orbit / pan / zoom | right-drag / middle-drag / scroll |
| Select, room, wall | `V`, `R`, `B` |
| Door, window | `O`, `N` |
| Floor finish, wall paint | `F`, `P` |
| Furnish, stairs, roof, garden | `M`, `U`, `H`, `J` |
| Demolish, eyedropper | `K`, `I` |
| Plan / 3D / walk | `T` toggles plan and 3D; `1`, `2`, `3` |
| Floor up / down | `Page Up` / `Page Down` |
| Walls up / down | `Home` / `End` |
| Grid, snapping, day or night | `G`, `X`, `L` |
| Show the frame rate | `` ` `` |
| Rotate | `Z` / `C` or `,` / `.` |
| Raise / lower an item | `9` / `0` |
| Stair width or brush size | `]` / `[` |
| Next / previous colour | `=` / `-` |
| Mirror a staircase | `Shift+F` |
| Place or drag without snapping | hold `Alt` |
| Copy, cut, paste, duplicate | `Ctrl/Cmd+C`, `X`, `V`, `D` |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Y` or `Ctrl/Cmd+Shift+Z` |
| Save to a file | `Ctrl/Cmd+S` |
| Delete / cancel | `Delete` or `Backspace` / `Esc` |

## Documentation

- [Using Hearthline](docs/guide.md): every tool, and keeping your houses safe
- [How it is put together](docs/architecture.md): layers, how a change flows through them, undo, drawing on demand, pointer tools, keys, tests, releasing
- [How the house is modelled](docs/model.md): walls, rooms, doors and windows, stairs, furniture, roofs, the garden, walking
- [How houses are stored](docs/storage.md): the browser database, autosave, versions, trash, file formats and upgrading them

## How it is put together

React, TypeScript, Vite, Three.js (react-three-fiber) and Zustand.

| Folder | Contents |
| --- | --- |
| `src/model` | Framework-free logic: wall graph, room detection, openings, stairs, roofs, terrain, walking, save format and its upgrades |
| `src/scene` | 3D geometry, lighting and cameras; `pointer/` turns mouse input into edits |
| `src/catalog` | Furniture definitions and procedural models |
| `src/materials` | PBR materials, photographed and procedural |
| `src/store` | Application state and history |
| `src/library` | The houses kept in the browser: versions, trash, backups ([format](docs/storage.md)) |
| `src/ui` | Panels and toolbar |

Walls form a planar graph: new walls split existing ones where they meet, and
rooms are the bounded faces of that graph.

The scene is redrawn only when something changes, shadow maps are refreshed only
when a caster moves, and each model's meshes are merged by material.

## Deploying to GitHub Pages

In the repository, set **Settings → Pages → Source** to **GitHub Actions**.
Each push to `main` then tests, builds and publishes the site.

## Limitations and ideas

- Mouse and keyboard only; no touch controls yet
- Every staircase rises exactly one storey in 16 steps
- Roof sections are rectangles and do not merge into one another
- Could add scanned furniture models and HDRI skies

The full list is in [docs/ideas.md](docs/ideas.md).

## Licence

MIT, see [LICENSE](LICENSE).
