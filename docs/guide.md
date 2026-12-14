# Using Hearthline

A walk through everything the app does, in the order you would use it. Press
`?` in the app at any time for the full list of keys.

![The sample house](exterior.jpg)

## The screen

While Hearthline starts, a bar shows how far loading has got, under the
version number. The first visit
takes longest; after that most of it comes from the browser's cache. If
starting fails, the loading screen says why and offers **Reload**.

- **Top bar:** your houses, saving, undo, the time of day, how walls are shown,
  and the three views. Click the version number next to the name to see
  **what's new**; an orange dot on it means there are changes you have not
  looked at yet.
- **Left rail:** the building tools. Each shows its key underneath.
- **Left panel:** the choices for the tool you picked, such as furniture or
  finishes.
- **Right panel (the Inspector):** the settings of whatever you selected.
  Drag the bar along its top to move it, and either bottom corner to resize
  it; double-click the bar to put it back. It is remembered from the nearer
  side, so a panel left by the right edge stays there in a bigger or smaller
  window; a window too small for it only moves or shrinks it until there is
  room again.
- **Bottom right:** the floors. `+` adds a storey on top, `−` removes the top one.
- **Bottom middle:** a hint for the current tool, naming its keys.

## Views

| View | Key | For |
| --- | --- | --- |
| Plan | `1` | Drawing from straight above, with room areas, stair arrows and door swings |
| 3D | `2` | Building and furnishing, with the camera free to orbit |
| Walk | `3` | Walking through at eye height, opening doors as you reach them |

In plan view each door shows its leaf and the arc it swings through. Doors to
the outside are drawn in orange, and the main entrance has an arrow and an
**Entrance** label: a front door if there is one, otherwise the widest outside
door.

Walk mode starts outside the main entrance, facing it, and the next time
carries on from wherever you left off in that house. In walk mode the mouse
only looks around: clicks never take you out of it, only `Esc` does.

Walk up to a TV, monitor, laptop, retro computer, arcade machine or racing
seat and its screen comes on with a little show: a cartoon or a bouncing logo
on TVs, code typing itself on monitors, pong on the retro computers, space
invaders in the arcade, and a road rushing past on the racing seat.

In walk mode you can also sit down. Walk up to a chair, sofa, stool, bench,
beanbag or even the toilet and press `Space` to sit on it, facing the way it
faces; on a bed, daybed or sun lounger, `Space` lies you down looking up at
the ceiling. On a swing set, `Space` sits you on a swing and you swing back
and forth, higher and higher. The line at the bottom says what `Space` will
do. `Space` again, or a step, gets you up.

Walk into a football to kick it; running (`Shift`) kicks harder. It rolls,
slows down, bounces off walls and furniture and goes through open doorways.
Kick it into a goal's mouth and the net catches it: **GOAL!** The ball stays
where it stopped.

`T` switches between plan and 3D. In 3D, the walls can be **up**, **cut away**
(the walls between you and the room drop to stubs), **down**, or you can see the
**whole house** with its roof; `Home` and `End` step through these.

| Cutaway | Walking |
| --- | --- |
| ![Cutaway view](cutaway.jpg) | ![Walk view](walk.jpg) |

## Building

**Room** (`R`): drag a rectangle; four walls go up and the floor appears.
A room drawn inside another gets thin partition walls.

**Wall** (`B`): click to start, click for each corner. Ending on an existing
wall finishes the run; right-click or `Esc` stops anywhere. Walls snap to wall
ends, the quarter-metre grid and straight 0°, 45° and 90° lines; hold `Alt` to
place freely (or press `X` to turn snapping off).

Wherever walls close into a loop, that loop is a room with a floor. Walls
that cross split each other, so drawing a line through a room makes two rooms.

**Doors** (`O`) and **Windows** (`N`): pick a style from the pictures, point at
a wall and click.
They keep clear of corners and of each other. Select one to resize it, swap a
door's hinge side, or recolour its frame and leaf.

**Stairs** (`U`): pick a shape (straight, L, U or spiral), then click to place.
The stair turns red where it does not fit: it needs room to step on at the
bottom, room to step off at the top, and no walls in the way. Placing a stair
on the top floor adds the storey above it. Stairs cut their own opening in the
floor above and put railings round it, leaving them off along walls.

**Roof** (`H`): "Roof this floor automatically" covers the whole floor, or drag
a rectangle for one section; use one section per wing of an L-shaped house.
Select a roof to change it to gable, hip, shed or flat, and to set its pitch,
overhang and covering.

## Finishing

**Paint** (`P` for walls, `F` for floors): pick a finish and click. A wall has
two faces and each is painted separately; Shift-click paints every wall of the
room. Drag across rooms to floor several at once. Any wall face, floor, piece
of furniture, door or railing can also be given a tint from its panel.

Select a wall or a room to lay its texture differently. Each wall face with a
pattern shows **Face 1 texture** and **Face 2 texture**, and a room shows
**Floor texture**. They work like the furniture texture settings below:
**Pattern size**, then under **More** **Turn**, **Shift across**, **Shift up**,
and **Repeat** or **Mirror**. Turn cladding upright, lay planks the other way,
or line tiles up with a wall. Plain paints have no pattern, so they show none.
Painting a wall face or room with another finish keeps its settings.

The **Football pitch** floor finish draws one pitch filling the room, its
long side along the room's longer side, with stripes and full markings.

**Eyedropper** (`I`): click a floor, wall or piece of furniture to pick up its
finish or the piece itself.

## Furnishing

**Furnish** (`M`): 250 pieces in 19 categories, with a search box. Click
to place. Large pieces back onto the nearest wall, wall pieces such as
paintings and TVs hang on the wall you point at (the wall TVs are in Living,
beside the TV unit), and small things such as
lamps and vases stand on tables. `Z` and `C` turn the piece, `=` and `-` cycle
its colours, and `9` and `0` raise or lower it.

Select a piece to change how it looks. The dots at the top are its ready-made
colours and **Custom colour** sets any other for the whole piece. **Parts** lists
what it is made of, such as Legs, Top, Cushions, Arms or Wood; point at one and
it lights up on the piece. Click a part to give it a colour of its own and one
of 16 finishes, from wood, metal and leather to stripes, stars, glass and
glowing. Leaves and other patterned parts take a colour only. A dot marks the
parts you have changed, and **Reset all parts** puts them back. Screens and
pool water are not parts and stay as they are.

A part with a texture (wood, fabric, stripes and so on) also shows **Pattern
size**, from a quarter to four times the usual size. **More** opens the rest:
**Turn** (the ↻ 90° button turns it a quarter), **Shift across** and **Shift
up** to line a stripe up with an edge, and how the texture repeats. **Repeat**
tiles it, **Mirror** flips every other tile so seams do not show, and
**Once** lays it over each side of the part a single time, stretched to fit;
the size then says how much of the side it covers. **Reset** puts the
texture back as it came.

### Your own pictures

Below the finishes, **My pictures** holds pictures you add yourself. **Add
picture** opens a JPEG, PNG or WebP (a drawing, a photo of fabric or tiles)
and lays it on the part straight away. It shows in its own colours; give the
part a colour too and the picture is tinted with it. For a picture that
should appear once, such as a drawing on a table top, choose **More → Once**.

Pictures are made at most 1024 pixels across when they come in, which keeps
them small, and stay in this browser: nothing is uploaded. **Manage** opens
My pictures, where you can rename one, say how many metres it covers across
(1 m to start with; 0.3 m makes tiles 30 cm wide), or delete it. Deleting
asks first and names the houses that use it; their parts go back to how they
were.

Rugs, play mats and the football pitches can be resized: select one and drag
its **Width** and **Depth** sliders, from 40% to 250% of the usual size.

`Ctrl+C`, `Ctrl+X` and `Ctrl+V` copy, cut and paste furniture, its colours included; `Ctrl+D`
duplicates it.

![Upstairs](upstairs.jpg)

## Garden

**Garden** (`J`): raise, lower, smooth or flatten the ground, or surface it with
soil, gravel or paving. `[` and `]` change the brush size. Flatten pulls the
ground towards the house's level.

**Surroundings** in the same panel sets what lies beyond the plot: green hills,
meadow, forest, mountains, beach, lakeside, riverside, wheat field, swamp,
desert or snow. The sea, lake and river are behind the house of a new plan.
Snow also covers the lawn on your plot; soil, gravel and paving stay clear.
From the outside, trees between you and the house make way so it stays in
view. In walk mode you can walk out into the land and wade into the water.

![Four of the surroundings: forest, mountains, beach and snow](surroundings.jpg)

Under **House** in the same panel, **Level** moves the whole house up or down
against the garden, from 3 m dug in to 6 m up. **Sit on the ground** sets it to
the height of the ground under it. With **Level the ground around the house**
on, the ground meets the house and slopes back to the garden around it, so a
dug-in house sits in a hollow and a raised one on a mound. Turn it off to
leave the ground as it is: the house can then be half buried or float.

Trees, hedges, fences, pools, decks and terraces are in Furnish → Garden and
Pools. In-ground pools cut through the lawn. A deck or terrace can be sunk
into the ground: drag its height slider below zero (or press 0) until its top
is as low as you want, down to just above the grass. That is handy when a
raised deck stands taller than a house that sits low. **Reset the garden** makes the
ground flat grass again; it can be undone.

Furnish → Football has a full-size garden goal with a net, a mini goal that
also suits a bedroom, balls, corner flags, a 14 × 9 m pitch with mown stripes
and markings (resizable), a pitch rug for indoors (resizable too) and a table
football. In walk mode the balls can be kicked into the goals.

Beyond the plot, the countryside carries on from the plot's edge: a hill you
raise at the edge continues outside and settles into gentle rolling hills.

## Light

The sun slider in the top bar sets the time of day; `L` switches between day
and night. At night the lamps you placed light the rooms.

![Evening](evening.jpg)

**HQ** turns on soft shading, glow and sharper edges. Turn it off on a slow
computer. Switching takes a moment while the graphics card prepares, and the
button says so meanwhile. On a computer that draws slowly, Hearthline turns
HQ off by itself the first time and says so; press HQ to turn it back on.
Once you have pressed HQ either way, it leaves your choice alone.

If the app feels slow somewhere, press `` ` `` (the key left of `1`) to show
the frame rate in the corner: frames per second, the slowest frame, and how
much is being drawn. "idle" means nothing is being redrawn, which is normal
when nothing moves.

## Your houses

Everything is saved in the browser as you build: there is no Save button to
remember. **Houses** in the top bar lists every house you have made, with a
picture of each.

![Your houses](images/houses.jpg)

- **New house**, **Sample house** and **Open file…** each start another house.
  They never replace the one you had open, which stays in the list.
- Click a house to open it. Its picture updates as you build. Undo only goes
  back within the house you have open; switching houses starts a fresh undo
  history, and earlier versions cover the rest.
- The **•••** menu on a house renames it (or double-click its name), shows its
  earlier versions, copies it, downloads it as a file, or moves it to the trash.

![The menu on a house](images/houses-menu.jpg)

### Earlier versions

Hearthline keeps a copy of each house every ten minutes while you build, and
each time a house is opened. Recent copies are kept closely, older ones thinned
out: the last of each hour for two days, the last of each day for three
months, and the last of each month for good.

Open them from **•••** → **Earlier versions…** on a house. They are grouped by
day, newest first, each with a picture of how the house looked.

**Go back to this** puts the house back the way it was. What it was just before
is kept as a version too, so going back can itself be undone. **Copy** opens the
old version as a separate house instead.

![Earlier versions](images/versions.jpg)

### Trash

Moving a house to the trash asks first. Houses stay in the trash until you
choose **Delete for good** on one, or **Empty trash**; both ask again and
cannot be undone. **Restore** brings a house back.

![Trash](images/trash.jpg)

### Files and backups

- **Save** (`Ctrl+S`) downloads the open house as a `.house.json` file, with
  the pictures of your own it uses.
- **Back up all** downloads one file with every house, including the trash,
  and all your pictures.
- **Open file…** opens a house file as a new house, or adds every house in a
  backup file. Houses already here are skipped, and changed ones come in beside
  the originals, so opening a backup never overwrites anything. Pictures in
  the file that are already here are skipped.

Houses live in this browser only. To take them to another computer or browser,
back up and open the file there.

Browsers can clear what a website stores: Safari does after a week without a
visit, unless the site is in the Dock. Once you have a week of changes that are
not in a backup, a reminder offers to back up. **Later** puts it off for three
days.

![The backup reminder](images/reminder.jpg)

## Saving pictures

**Photo** saves the current view as a PNG.
