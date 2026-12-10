# How the house is modelled

Everything here lives in `src/model/`, free of React and three.js. The 3D scene
is built from it, but the rules (what is a room, where a door may go, whether
a stair fits, where you can walk) are all decided here and tested in Node.

The diagrams are drawn from this code by `node scripts/docs-diagrams.mjs`.

## The house

A `Project` (`types.ts`) is plain data:

```
Project
├── name, version, timeOfDay
├── floors[]            one per storey, ground first (up to 4)
│   ├── walls[]         line segments with a thickness and a finish per side
│   ├── openings[]      doors and windows, each on one wall
│   ├── items[]         furniture, by catalogue id, position and turn
│   ├── stairs[]        each leads up to the next floor
│   └── roomStyles[]    floor finishes, pinned to a point inside the room
├── roofs[]             rectangles resting on the walls of one floor
└── terrain             a height and ground-cover grid for the plot
```

Lengths are metres. Plan coordinates are `x` and `y`; in 3D, plan `y` becomes
world `z`. A storey is 2.8 m of wall on a 0.2 m slab.

## Walls form a graph; rooms are its faces

Walls are never stored overlapping or crossing. `addWall` in `walls.ts` splits
the new wall and any existing wall wherever they cross or touch, and skips
parts that run along an existing wall. So the walls always form a planar
graph: wall ends are its points, walls its edges.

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
centre), with a width, height and sill. `fitOpening` keeps it clear of the
wall's ends and of other openings, sliding it to the nearest place that fits,
or refusing it if that is more than its own width away. When a wall is split,
each opening moves to the piece it sits on, and is dropped if no piece is long
enough. `wallPieces` then cuts the wall into the solid boxes around its
openings for the 3D model.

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

Pools are furniture too; `pools.ts` turns them into rectangles that cut the
lawn and the ground-floor slab.

## Roofs

A roof is a rectangle with a ridge along its length, resting on the walls of
one floor. `roof.ts` builds gable, hip, shed and flat shapes from the pitch
and overhang; the eaves drop below the wall top by the overhang, so the slope
passes through the top of the wall. "Roof this floor automatically" covers the
bounding box of that floor's walls.

## The garden

The plot is a 60 m square with heights and a ground cover (grass, soil, gravel
or paving) at every 50 cm (`terrain.ts`). Brushes raise, lower, smooth or
flatten the heights with a soft falloff, or paint the cover. Things outdoors stand on the terrain.

The house sits at `houseLevel` above the plot's zero. Rather than move the
house, `levelledTerrain` in `ground.ts` measures the terrain from the house's
ground level, so floors, stairs, walking and furniture keep their usual
heights and only the ground moves. With `levelGround`, the ground under the
house and 0.8 m around it is level with the house, then eases back to its own
height over the next 2.2 m.

Beyond the plot, the land is not stored but worked out from it
(`surround.ts`): it starts at the height of the plot's edge, so a hill at the
edge carries on outside, then fades over about 25 m into rolling hills from a
fixed noise pattern, out to 320 m. Its grid shares the plot's edge vertices
and both take their normals from the same heights, so there is no seam.

## Walking

`walk.ts` moves a walker 25 cm across with eyes 1.62 m up. Walls stop it
except through doorways, and so does solid furniture standing on the floor.
It climbs stairs by the height of the step underfoot, changing floor at the
top and bottom, and walks out onto decks, terraces and balconies at their
height.
