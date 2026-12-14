# How Hearthline stores houses

There is no server and no account: every house lives in the browser it was
made in. Browsers keep each website's storage apart, and each browser has its
own, so houses made in Safari are not visible in Chrome, nor on another
computer. To move houses, use **Houses → Back up all** and open the file
elsewhere with **Houses → Open file…**.

The code is in `src/library/`:

| File | What it does |
| --- | --- |
| `db.ts` | The four IndexedDB tables, and an in-memory stand-in with the same interface that the tests use |
| `library.ts` | Everything done to stored houses: list, create, save, rename, copy, versions, trash, backups, bringing in the old single house |
| `retention.ts` | Which earlier versions to keep as they get older |
| `reminder.ts` | When to suggest a backup |
| `session.ts` | Connects the open house in the editor to the library: starting up, autosaving, pictures, switching houses |
| `commands.ts` | What each button in the Houses window does |

Format versions are in `src/model/migrate.ts`, and the checks on a house as
it is read in `src/model/project.ts`. How all this looks to people is in
[the guide](guide.md#your-houses).

## The house library (IndexedDB)

Database `hearthline`, IndexedDB version `DB_VERSION` (now 2), five object
stores, each keyed by `id`. Version 2 (0.7.0) added `pictures`; opening the
database creates any store that is missing, so a version 1 database keeps its
houses.

| Store | One row per | Fields |
| --- | --- | --- |
| `houses` | house | `id`, `name`, `created`, `updated`, `opened`, `deleted?`, `thumbnail?`, `format` |
| `houseData` | house | `id` (the house id), `json`: the house as JSON text |
| `versions` | earlier version | `id`, `houseId`, `at`, `reason`, `name`, `thumbnail?` |
| `versionData` | earlier version | `id` (the version id), `json`: the house as JSON text |
| `pictures` | picture of the person's own | `id`, `name`, `size`, `width`, `height`, `type`, `bytes`, `added`; see [Pictures](#pictures) |

Times are milliseconds since 1970. The list rows (`houses`, `versions`) are
kept apart from the house data, which can be a megabyte with the terrain, so
the Houses window opens by reading only the small rows. `updated` is the last
change to the house itself; `opened` the last time it was opened, which
decides which house to reopen. `format` is the `version` of the stored house
(see below), so an upgrade can find old houses without reading them.

`thumbnail` is a 320×200 JPEG data URL cropped from the middle of the 3D view.
It is taken three seconds after a house opens (once the scene has drawn it),
at most every 20 seconds while editing, when another house is opened, and
when the Houses window opens. Versions copy the house's picture at the time,
so the version list shows what each one looked like.

localStorage keeps only small preferences:

| Key | Holds |
| --- | --- |
| `hearthline.current` | id of the house to reopen |
| `hearthline.quality` | `high` or `low` |
| `hearthline.lastBackup` | when Back up all last downloaded a file |
| `hearthline.backupSnoozed` | when the backup reminder was put off with Later |
| `hearthline.keys.v1` | rebound keys |
| `hearthline.inspectorPlace` | where the Inspector was moved and how big it was made: its gap to the nearer side (`x`, with `fromRight`) and to the top (`y`), and `w`, `h`, in pixels |
| `hearthline.seenVersion` | the version whose changes were last opened in What's new |
| `hearthline.project.v1` | the single house saved by versions before 0.3.0; read once, then left alone as a spare copy |
| `hearthline.project.v1.imported` | id of the house it became, so it is brought in only once |

### Starting up

`boot` in `session.ts` runs before the app is first drawn:

1. It opens the IndexedDB database. If the browser refuses (some private
   windows do), it carries on with an in-memory store and says that houses
   will be lost on reload, so people know to use Save.
2. It brings in the house kept by versions before 0.3.0 under
   `hearthline.project.v1`, as a new house in the list. The old key is left
   in place as a spare copy, and `hearthline.project.v1.imported` records
   that it was done. If the old house cannot be read, the marker is not set,
   so a fixed version of the app tries again on the next visit.
3. It reopens the house named in `hearthline.current`; if that is gone, the
   house opened most recently; and on the very first visit, the sample house.
4. It asks the browser to keep the storage (see Saving) and starts an hourly
   check for the backup reminder, for tabs left open for days.

### Saving

Every change to the house in the editor marks it as needing a save. The save
happens 0.6 s after the last change, so a drag is written once when it stops
rather than sixty times a second, and straight away when the tab is hidden or
closed (`pagehide` and `visibilitychange`), so closing the tab mid-edit loses
nothing.

A save that finds the stored JSON unchanged writes nothing and keeps
`updated` as it was, so merely opening a house does not make it look edited.
If a write fails, because storage is full or unavailable, the change stays
marked as unsaved and a message suggests **Back up all**.

All library work goes through one queue (`serial` in `session.ts`): each step
waits for the one before. So when you switch houses, the pending save of the
house you are leaving is finished before the next one is loaded, and a slow
save can never land on top of the wrong house.

Two tabs showing the same house would overwrite each other's changes. Tabs
tell each other what they saved over `BroadcastChannel('hearthline')`; a tab
that hears another tab saved the house it is showing warns once to edit it in
one tab only.

The page asks the browser to keep its storage (`navigator.storage.persist()`),
which stops Chrome and Firefox clearing it when the disk runs short. Even so,
Safari deletes a site's storage after seven days without a visit unless the
site was added to the Dock or Home Screen, which is one more reason to back
up. So once a house has changes that are more than a week old and not in a
backup, a reminder offers **Back up all**; **Later** puts it off for three
days (`src/library/reminder.ts`).

### Versions

A version is a full copy of the house, with its name and picture at the
time. One is kept:

- when a house is opened (`opened`);
- while it changes, at most every ten minutes (`auto`);
- just before going back to an earlier version (`before-restore`), so going
  back can itself be undone.

**Copy** on a version makes it a separate house, named after the original
with the version's date, and leaves the original alone.

A version identical to the newest one is not stored again, so opening a house
a hundred times without changing it adds nothing.

Older versions are thinned out each time one is added (`versionsToPrune` in
`src/library/retention.ts`). The 10 newest are always kept. Beyond those,
versions are grouped by how old they are: under two days old, by the hour;
under 90 days, by the day; older, by the month. In each group only the last
version is kept. So after a long afternoon of building there is one version
per hour of it; a month later, one for that day; next year, one for that
month. A house edited every day for a year keeps about 160 versions.

### Trash

Moving a house to the trash only sets `deleted`; the house and its versions
stay as they were. Nothing is removed until the person chooses **Delete for
good** on that house or **Empty trash**. Both ask first, and the library
refuses to remove a house that is not in the trash, whatever calls it.
Removing a house removes its versions too.

Restoring a house from the trash numbers its name ("Cottage 2") if another
house has taken the name in the meantime, so the list never shows two houses
with one name.

## The house format (`Project`)

A house is one JSON object, described by `Project` in `src/model/types.ts`:
floors with their walls, openings, furniture, stairs and room finishes; roofs;
the terrain grid; time of day; the house level. [model.md](model.md#the-house)
explains each part. It carries a format number in `version`.

| Version | From | Change |
| --- | --- | --- |
| 1 | 0.3.0 | The first numbered format |
| 2 | 0.3.2 | `houseLevel` (metres above the plot's zero) and `levelGround`; version 1 houses get 0 and `true`, which is how they always looked |

Every house passes through `checkProject` (`src/model/project.ts`) when it is
opened from the library, a file, a backup or a version. It does two things:

1. **Upgrade.** `migrateProject` runs the steps in `STEPS` one after another,
   from the house's version up to `PROJECT_VERSION`, so a version 1 house
   becomes version 2 and so on. Upgraded houses are saved back in the new
   format the next time they change. A house with a higher `version` than the
   code knows is refused with a request to reload (an old tab meeting a house
   saved by a newer one), and is never overwritten.
2. **Check.** Every record (walls, openings, furniture, stairs, room
   finishes, roofs, terrain) is checked field by field against the shapes in
   `SHAPES`: numbers are finite, sizes positive, kinds and shapes one of the
   known values, ids strings. A malformed house is refused with a message
   naming what is wrong, such as "broken roof (type)", and is never repaired
   into something else. A missing name or time of day is filled in, as old
   files sometimes lacked them.

When the shape changes in a way older code could not read, or older files
would be read wrongly:

1. Bump `PROJECT_VERSION` in `src/model/migrate.ts`.
2. Add a step to `STEPS` that turns a house of the previous version into the
   new one and sets `version`. Version 2's step is the example:
   ```ts
   1: (d) => ({ ...d, version: 2, houseLevel: 0, levelGround: true }),
   ```
3. Check the new fields in `checkProject`.
4. Add a test that an old house still opens, and a row to the table above.

A new optional field that means the same as before when it is missing (as
`Stair.shape` does: missing means straight, or `surroundings`: green hills) needs no new version, only an
`optional(...)` entry in `SHAPES`.

## Files

**House file** (`*.house.json`, from Save or Ctrl+S): the `Project` object
itself, exactly as above, plus a `pictures` list with the pictures of the
person's own that the house uses (written as in a backup, below), left out
when there are none. Opening the file takes the list off before the house is
checked. Files from before 0.3.0 are plain projects too, and open the same
way.

**Backup** (`Hearthline-backup-YYYY-MM-DD.json`, from Back up all): every
house, the trash included, without earlier versions.

```json
{
  "app": "hearthline",
  "kind": "backup",
  "format": 1,
  "exported": "2026-12-09T10:00:00.000Z",
  "houses": [
    { "id": "h_…", "name": "Maple Cottage", "created": 0, "updated": 0, "deleted": 0, "thumbnail": "data:image/jpeg;base64,…", "project": { "version": 2, "…": "…" } }
  ],
  "pictures": [
    { "id": "p2f10dc148edf6887", "name": "Our drawing", "size": 1, "width": 1024, "height": 768, "added": 0, "data": "data:image/jpeg;base64,…" }
  ]
}
```

`pictures` holds every picture, used or not, and is left out when there are
none. It came in 0.7.0 without a new `format`: older versions open such a
backup and ignore the pictures.

`format` is the backup envelope's own version (`BACKUP_FORMAT`), separate
from each house's `version`.

Opening a backup adds its houses without ever replacing one. For each house:

- **Already here, unchanged** (same id, same content): skipped. The name is
  left out of the comparison, since this browser may have numbered it.
- **Already here, changed** (same id, different content): added as a new
  house beside the one here, so neither copy is lost.
- **Not here:** added with its own id, dates, picture and trash state. If a
  house of the same name exists, the newcomer is numbered.
- **Unreadable** (fails `checkProject`): left out and counted; the others
  still come in.

Pictures come in before the houses, so the houses open with them. One
already here (same id) is skipped; one whose image does not hash to its id,
or that is not a JPEG, PNG or WebP data URL, is left out.

So opening the same backup twice adds nothing the second time, and opening an
old backup after more work never undoes that work.

## Pictures

The person's own pictures, used as textures (`library/pictures.ts`), are kept
in the `pictures` store, one row per picture:

| Field | Holds |
| --- | --- |
| `id` | `p` and the first 16 hex digits of the SHA-256 of `bytes`, so the same picture is kept once |
| `name` | From the file name; can be changed |
| `size` | Metres the picture covers across when laid on a surface, 0.05 to 10; 1 to start with |
| `width`, `height` | Pixels |
| `type` | MIME type of `bytes`: `image/jpeg` for pictures added in the app |
| `bytes` | The image, as an `ArrayBuffer` (not base64, which is a third larger) |
| `added` | When it was added |

A picture is shrunk to at most 1024 pixels across and stored as JPEG at 86%
quality when it is added (`library/myPictures.ts`), so a phone photo of
several megabytes becomes about 100–300 KB; transparent parts become white.
Houses only name a picture, as the finish `picture:<id>` of a furniture part,
so versions and saves stay small however many pieces use it.

Deleting a picture removes only its row. Houses still name it, and show the
part as it was built until a picture with the same id comes back, from a
file or a backup.

## Ideas this layout leaves room for

- **Sync between browsers** (planned for later). Houses have stable ids and
  `updated` times, and every house is one JSON blob, so they map onto files in
  a cloud folder. With Google sign-in, Google Drive's hidden app folder
  (`drive.appdata` scope) can hold one file per house plus a small index, with
  no server of our own; it needs a Google Cloud OAuth client id for the site's
  address. On sync, the newer `updated` wins and the other side is kept as a
  version, so a conflict never loses work.
- **Backups with history.** The backup envelope can grow an optional
  `versions` list per house; older readers ignore it.
- **A village.** The outline of the ground floor, the storey count and the
  roofs are enough to draw a simple model of each house, so a village view can
  be built from the stored houses without storing anything new.
