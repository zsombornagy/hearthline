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

- **Building:** room and wall tools with snapping, automatic wall joints and room detection
- **Doors and windows:** 11 styles, resizable, sliding along walls
- **Finishes:** photographed and generated floor, wall and roof materials with normal and roughness maps
- **Furnishing:** more than 50 items with colour options; wall snapping and stacking on tables
- **Multiple floors:** straight, L, U and spiral staircases with open or closed steps and post, glass or solid sides; they snap to walls, check that they fit, and cut and rail their own openings in the floor above
- **Roofs:** gable, hip, shed and flat, with adjustable pitch and overhang
- **Garden:** terrain sculpting, ground surfaces, planting and outdoor furniture
- **Views:** top-down plan with room areas, 3D with wall cutaway, and first-person walking with collision, stairs and opening doors
- **Lighting:** time of day, sun shadows, working lamps, ambient occlusion and bloom
- **Projects:** undo and redo, browser autosave, JSON save files and PNG snapshots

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

| Action | Input |
| --- | --- |
| Orbit / pan / zoom | Right-drag / middle-drag or WASD / scroll |
| Plan, 3D, walk | `1`, `2`, `3` |
| Rotate | `R` (`Shift+R` reverses) |
| Mirror a staircase | `F` |
| Duplicate / delete | `Ctrl/Cmd+D` / `Delete` |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` |
| Change floor | `Page Up` / `Page Down` |
| Place without snapping | Hold `Alt` |

## How it is put together

React, TypeScript, Vite, Three.js (react-three-fiber) and Zustand.

| Folder | Contents |
| --- | --- |
| `src/model` | Framework-free logic: wall graph, room detection, openings, stairs, roofs, terrain, walking, save format |
| `src/scene` | 3D geometry, lighting, cameras and pointer tools |
| `src/catalog` | Furniture definitions and procedural models |
| `src/materials` | PBR materials, photographed and procedural |
| `src/store` | Application state and history |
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

## Licence

MIT, see [LICENSE](LICENSE).
