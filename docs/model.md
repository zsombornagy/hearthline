# How the house is modelled

Everything here lives in `src/model/`, free of React and three.js. The 3D scene
is built from it, but the rules (what is a room, where a door may go, whether
a stair fits, where you can walk) are all decided here and tested in Node.

The diagrams are drawn from this code by `node scripts/docs-diagrams.mjs`.

## The house

A `Project` (`types.ts`) is plain data:

```
Project
├── name, version       the house's name and its format version (storage.md)
├── timeOfDay           hour of the day, for the sun and the lamps
├── surroundings        what lies beyond the plot, by name; missing means green hills
├── houseLevel          how far the house sits above the plot's zero, in metres
├── levelGround         whether the ground is levelled to meet the house
├── floors[]            one per storey, ground first (up to 4)
│   ├── walls[]         line segments with a thickness and a finish, tint and texture layout per side
│   ├── openings[]      doors and windows, each on one wall
│   ├── items[]         furniture, by catalogue id, position and turn
│   ├── stairs[]        each leads up to the next floor
│   └── roomStyles[]    floor finish, tint and texture layout, pinned to a point inside the room
├── roofs[]             rectangles resting on the walls of one floor
└── terrain             a height and ground-cover grid for the plot
```

Lengths are metres and angles radians, except a roof's pitch, in degrees.
Plan coordinates are `x` and `y`; in 3D, plan `y` becomes world `z` and
heights are `y`. A storey is 2.8 m of wall on a 0.2 m slab, so floors are 3 m
apart, and the ground floor stands 12 cm above the ground.

Everything is plain JSON-ready data with string ids, so a house saves as it is
and an edit is a function from one house to the next (see
[architecture.md](architecture.md#state-and-undo)). Things that can be worked
out from the walls, such as rooms, are not stored.

## Walls form a graph; rooms are its faces

Walls are never stored overlapping or crossing. `addWall` in `walls.ts` splits
the new wall and any existing wall wherever they cross or touch, and skips
parts that run along an existing wall. So the walls always form a planar
graph: wall ends are its points, walls its edges.

Small tolerances keep the graph clean. Wall ends are rounded to the
millimetre; an end within 1 cm of another wall counts as touching it, so it
splits that wall there; pieces shorter than 2 cm left by a split are dropped;
and a wall shorter than 20 cm is not drawn at all.

![Two walls drawn across each other become four](images/wall-split.svg)

Rooms are not stored. `findRooms` in `rooms.ts` works them out from the walls
whenever they change:

1. Drop walls with a free end, repeatedly, since a dead end cannot bound a room.
2. At each point, sort the walls leaving it by angle.
3. Walk round each face: arrive at a point, leave by the next wall clockwise.
   Each loop that turns the positive way is a room.
4. A room entirely inside another becomes a hole in it, so a free-standing
   room inside a hall still leaves the hall its floor.

![The sample house's ground floor: walls, their ends, and the rooms found between them](images/rooms.svg)

Rooms are needed all the time: to draw floors, to tell indoors from outdoors
when placing a tree or walking, to pick a room under the pointer. Rather than
store them and keep them in step with the walls, `findRooms` remembers its
answer for each walls array in a `WeakMap`. A floor's walls array is only
replaced when a wall changes, so every part of the app asking about the same
walls shares one result, and the browser forgets it when that array is no
longer used. The result is frozen, since it is shared.

Because a room is found rather than stored, its floor finish cannot hang off
an id. A `roomStyle` pins a finish to a point inside the room instead, and the
room takes the newest style whose point it contains. When walls change,
`keepFloors` gives each new room the finish of the room it was cut from.
Selections name a room by its inner point (`roomId`).

Wall corners are mitred: `wallCorners` meets each side of a wall with the
matching side of its neighbour at that end, so thick walls join cleanly
at any angle.

## Drawing and moving walls

`snapping.ts` decides where a click lands while drawing: an existing wall
end within 30 cm wins; otherwise a straight line from the previous corner
(0°, 45°, 90°, within 6°) or the 25 cm grid; and near a wall, the point moves
onto it. Holding Alt skips all of this.

`edits.ts` holds what the building tools do with those points: a wall drawn
inside a room is a thin partition, a room drawn as a rectangle is four walls,
and painting a wall face can spread to the whole room the face looks into.

Dragging a wall (`wallDrag.ts`) moves it and every wall continuing it in a
straight line. Walls joined to the run stretch to follow, so rooms stay
closed; openings on stretched walls keep their distance from the fixed end. A
move that would squash a wall to nothing is refused.

## Doors and windows

An opening is a position along one wall (`offset` from wall end `a` to its
centre), with a width, height and sill (the height of its bottom edge above
the floor; 0 for doors). Its `style` names one of the 27 door and window
designs in `openings.ts`, which decide its frame, glazing and leaves; `flip`
swaps the side a door opens to.

`fitOpening` keeps an opening clear of the wall's ends (8 cm plus half the
wall's thickness, so it never cuts into the corner of the wall it meets) and
of other openings, sliding it to the nearest place that fits, or refusing it
if that is more than its own width away. When a wall is split, each opening
moves to the piece it sits on, and is dropped if no piece is long enough.

For the 3D model, `wallPieces` cuts the wall into the solid boxes around its
openings: a full-height box between openings, and above and below each one a
box for the lintel and, for windows, the wall under the sill.

### Doors from above

`entrance.ts` reads the doors for the plan view and walk mode. A door is to
the outside when its wall has a room on one side only, and that tells which
way is out. The main entrance is a front-door style in an outside wall if
there is one, else the widest outside door that is not a garage door. Its plan
symbol is drawn from the same hinge sides as the 3D leaves: each leaf open at
a right angle into side A of the wall, with the quarter circle its edge
sweeps; sliding, pocket, barn and garage doors get a line along the opening
instead. Walk mode starts 4.5 m outside the main entrance, facing it.

## Stairs

Every staircase rises one storey in 16 steps. `stairs.ts` describes each
shape once, in the stair's own frame, and that one layout drives everything
else: the 3D model, the hole in the floor above, the railings, the fit check,
the plan symbol and walking up it.

![The four shapes: steps light to dark going up, landings green, the arrow where you step on, the green edge where you step off](images/stairs.svg)

A stair fits (`stairProblem`) when no wall runs through it on either floor,
there is room to step on at the bottom and off at the top, the top arrives
inside a room upstairs, and it does not overlap another stair. Changing a
stair that fits so that it no longer does is nudged against nearby walls
first, and refused if that is not enough.

Upstairs, the opening is cut out of the floor (`clip.ts` subtracts convex
pieces from the room's floor) and guarded with railings on every side except
where you step off. Stretches along a wall get no railing; each side can also
be switched on or off by hand.

Placing a stair on the top floor adds a storey above it. A new storey
(`storeys.ts`) starts with copies of the outer walls below, so it has a floor
straight away, and roofs on the old top floor move up onto it.

## Furniture

Each catalogue entry has a size and says how it mounts. `placement.ts` turns
the pointer position into a placement:

| Mount | Placed |
| --- | --- |
| floor | On a 5 cm grid; pieces bigger than 40 cm back onto a wall within reach, facing into the room |
| wall | On the face of the nearest wall, facing out, at its usual height |
| surface | On top of whatever table, counter or shelf is under it |
| ceiling | Hanging from the ceiling |
| rug | Flat on the floor, under everything else |

Pieces marked `resizable` (rugs, the play mat, the football pitches) can carry
their own `size: [width, depth]`; `sizeOf(item, def)` in `placement.ts` gives
the size to use everywhere, and the scene stretches the model to it.

Pools are furniture too; `pools.ts` turns them into rectangles that cut the
lawn and the ground-floor slab.

An item can give single parts a look of their own in `parts`, by part id: a
`color`, a `finish`, a texture `layout`, or any of them. A layout holds
`size` (times the usual size, 0.25 to 4), `turn` (degrees), `shift` (across
and up, in repeats, 0 to 1) and `repeat` (`repeat`, `mirror` or `once`); what
is as it comes is left out, and `tidyLayout` in `model/looks.ts` rounds the
values so a slider drag makes few distinct textures. A layout on a part
without a texture is ignored. Walls (`layoutA`, `layoutB`, one per face) and
room floors (`layout` on a room style) use the same layout, but there `once`
is treated as `repeat`, as a wall or floor has no single side for a picture to
cover. Painting keeps a face's or room's layout, and a divided room's halves
keep it too (`keepFloors`). A finish `picture:<id>` is one of the person's
own pictures (see [storage.md](storage.md#pictures)); while that picture is
not in the browser the part looks as it was built. Models do not list their parts; `catalog/parts.ts`
works them out. It tells meshes apart by material, and the bigger ones by shape
too, so a table's top and legs are two parts of the same wood. An id is made of
the material, its colour (`main` for the piece's own) and the size in
centimetres, such as `wood-main-4x95x180`, so it does not depend on the order a
model is built in. A part id or finish the app does not know is ignored, so
changing a model's size can drop a part's look but never breaks a house.

## Roofs

A roof is a rectangle, turned by `rot`, resting on top of the walls of one
floor (`floorIndex`). Its ridge runs along its `width`; to turn the ridge the other way, swap width and depth or turn the roof. `roof.ts`
works out the sloped surfaces and the upright gable ends for each type:

| Type | Shape |
| --- | --- |
| gable | Two slopes meeting at the ridge, with upright triangular gable ends |
| hip | Four slopes: the ends slope too, so the ridge is shorter than the roof |
| shed | One slope, high along one long side, with the walls filled up to meet it |
| flat | A slab just above the walls |

`pitch` is the slope in degrees, so a steeper roof is taller. The eaves reach
out by `overhang` past the walls and drop by as much as the slope falls over
that distance, so the roof surface passes exactly through the top edge of the
walls. "Roof this floor automatically" covers the bounding box of that
floor's walls; an L-shaped house needs one roof per wing, as roofs do not
merge into one another.

## The garden

The plot is a 60 m square centred on the plan's origin, stored as a grid of
121 × 121 points, one every 50 cm (`terrain.ts`). Each point has a height
(kept between −3 m and 6 m) and a ground cover: grass, soil, gravel or
paving. Between points, heights are blended (bilinear), and the 3D ground
blends the covers' textures by how much of each the nearby points have, so
paths have soft edges.

A brush stroke changes every point within its radius, most at the centre and
fading smoothly to nothing at the edge (a cosine falloff). Raise and lower add
or take away height; smooth moves each point towards the average of its
neighbours; flatten pulls points towards the house's level; surface sets the
cover. In-ground pools are cut out of the lawn in the ground's shader rather
than out of the grid, so a pool can be moved without touching the terrain.

Furniture outdoors on the ground floor (trees, fences, garden chairs) stands
on the terrain at its position; indoors, things stand on the floor.

The house sits at `houseLevel` above the plot's zero. Rather than move the
house, `levelledTerrain` in `ground.ts` measures the terrain from the house's
ground level, so floors, stairs, walking and furniture keep their usual
heights and only the ground moves. With `levelGround`, the ground under the
house and 0.8 m around it is level with the house, then eases back to its own
height over the next 2.2 m.

Beyond the plot, the land is not stored but worked out from it
(`surround.ts`): it starts at the height of the plot's edge, so a hill at the
edge carries on outside, then fades over about 25 m into the shape of the
chosen surroundings, out to 320 m. Where there is water, land next to a hole
dug at the edge climbs back above it within 1.5 m. Walking, plants and
furniture use `drawnHeight`, the height of the triangles on screen, rather
than the exact shape, which can be metres off at a crest. `places.ts` describes each one with
functions of the position: the height of the land, its ground colours, where
there is water and what grows there. Everything comes from a fixed noise
pattern, so it is the same every time and only the name is saved. To add one,
add an entry to `PLACES`; its tests check that it meets the plot's edge and
keeps water off the plot. Its grid shares the plot's edge vertices
and both take their normals from the same heights, so there is no seam.

## Walking

`walk.ts` moves a walker 50 cm wide (a 25 cm radius) with eyes 1.62 m above
whatever it stands on. Each step works out where the walker can go, rather
than letting it pass through and pushing it back:

- **Walls** push the walker back to its radius from their faces. A door is
  the only way through: the walker may cross a wall where a door is, with
  25 cm to spare on each side, so you walk through the middle of the doorway
  rather than clipping its frame. Windows do not count.
- **Furniture** standing on the floor blocks the walker the same way, by its
  footprint. Rugs, things on tables, and pieces on walls or ceilings do not,
  nor does anything raised more than 1 m, and a few floor pieces such as a
  swim ring are marked not solid in the catalogue.
- **Stairs**: stepping onto the bottom step starts climbing that stair. While
  on it, the walker's height follows the step underfoot, and walls beside the
  stair still stop it, on both floors once its head is above the ceiling. It
  cannot step off the side, where the railings are, or rise more than 35 cm
  in one step, which is what stops it walking up over a banister. At the top
  edge it arrives on the floor above; walking off the bottom, it is back on
  the floor below.
- **Outdoors**, the walker follows the terrain, and steps up onto decks,
  terraces and balconies up to 55 cm above it, walking on their tops.

### Sitting, lying and swinging

Catalogue entries can have a `seat` (`seats.ts`): the seat or mattress height,
the places across the piece (a three-seat sofa has three), how far forward of
the middle, and whether you lie down or swing. `seatInFront` takes the pieces
whose edge is within 90 cm of the walker and picks the place that is nearest,
favouring the one you are looking at. Sitting puts the eyes 72 cm above the
seat, a little back from its middle, facing the way the piece faces; lying puts
them 14 cm above the mattress at the pillow end, looking up. On a swing the
eyes ride the rope, swinging further over the first few seconds. The walker
itself stays where it stood, so getting up puts you back there.

### Footballs

`ball.ts` rolls a ball: rolling resistance and drag slow it to a stop, it
bounces off walls (passing through doors, as the walker does), off solid
furniture by its footprint, and off the edge of the plot outdoors. Walking into
a ball kicks it the way you are going, harder when running. A ball that enters
a goal (`footballGoal`, `miniGoal`) through its mouth scores, and the net
holds it; from the side or behind, the net turns it back.

`scene/ballPlay.ts` runs this each walk-mode frame in small steps, moves and
spins the ball's mesh directly, and when it stops writes its new place into the
house with `mutate`, so it stays there without an undo step of its own.
