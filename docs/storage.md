# How Hearthline stores houses

Everything is kept in the browser, per site: houses made on
`zsombornagy.github.io` in Safari are not visible in Chrome or on another
computer. To move houses, use **Houses → Back up all** and open the file
elsewhere with **Houses → Open file…**.

The code is in `src/library/`: `db.ts` (the tables), `library.ts` (houses,
versions, trash, backups), `retention.ts` (which versions to keep),
`reminder.ts` (when to suggest a backup), `session.ts` (autosaving the open
house) and `commands.ts` (what the Houses window does). Format versions are in
`src/model/migrate.ts`. How it looks to people is in [the guide](guide.md#your-houses).

## The house library (IndexedDB)

Database `hearthline`, IndexedDB version `DB_VERSION` (now 1), four object
stores, each keyed by `id`:

| Store | One row per | Fields |
| --- | --- | --- |
| `houses` | house | `id`, `name`, `created`, `updated`, `opened`, `deleted?`, `thumbnail?`, `format` |
| `houseData` | house | `id` (the house id), `json`: the house as JSON text |
| `versions` | earlier version | `id`, `houseId`, `at`, `reason`, `name`, `thumbnail?` |
| `versionData` | earlier version | `id` (the version id), `json`: the house as JSON text |

Times are milliseconds since 1970. The list rows are kept apart from the house
data so the Houses window opens without reading every house. `thumbnail` is a
320×200 JPEG data URL of the 3D view, taken at most every 20 seconds while
editing, when the house is left, and when the Houses window opens. `format` is
the `version` of the stored house (see below).

localStorage keeps only small preferences:

| Key | Holds |
| --- | --- |
| `hearthline.current` | id of the house to reopen |
| `hearthline.quality` | `high` or `low` |
| `hearthline.lastBackup` | when Back up all last downloaded a file |
| `hearthline.backupSnoozed` | when the backup reminder was put off with Later |
| `hearthline.keys.v1` | rebound keys |
| `hearthline.project.v1` | the single house saved by versions before 0.3.0; read once, then left alone as a spare copy |
| `hearthline.project.v1.imported` | id of the house it became, so it is brought in only once |

### Saving

Each change is written 0.6 s after the last edit, and straight away when the
tab is hidden or closed. A write that finds the stored JSON unchanged does
nothing. Writes go one at a time, so switching houses never overtakes a save.
Tabs tell each other what they saved (`BroadcastChannel('hearthline')`); a tab
showing the same house warns that the two will overwrite each other.

The page asks the browser to keep its storage (`navigator.storage.persist()`).
Even so, Safari deletes a site's storage after seven days without a visit
unless the site was added to the Dock or Home Screen, which is one more reason
to back up. So once a house has changes that are more than a week old and not
in a backup, a reminder offers **Back up all**; **Later** puts it off for three
days (`src/library/reminder.ts`).

### Versions

A version is a full copy of the house. One is kept:

- when a house is opened (`opened`), if it differs from its newest version;
- every ten minutes while it changes (`auto`);
- just before going back to an earlier version (`before-restore`), so going
  back can itself be undone.

Older versions are thinned out (`src/library/retention.ts`): the 10 newest are
always kept, then the last of each hour for two days, the last of each day for
90 days, and the last of each month for good. A house edited for a year keeps
about 160 versions.

### Trash

Moving a house to the trash only sets `deleted`. Nothing is removed until the
person chooses **Delete for good** on that house or **Empty trash**; both ask
first, and only houses already in the trash can be removed. Removing a house
removes its versions too.

## The house format (`Project`)

A house is one JSON object, described by `Project` in `src/model/types.ts`:
floors with their walls, openings, furniture, stairs and room finishes; roofs;
the terrain grid; time of day; the house level. It carries a format number
in `version`.

| Version | From | Change |
| --- | --- | --- |
| 1 | 0.3.0 | The first numbered format |
| 2 | 0.3.2 | `houseLevel` (metres above the plot's zero) and `levelGround`; version 1 houses get 0 and `true`, which is how they always looked |

When the shape changes in a way older code could not read, or older files
would be read wrongly:

1. Bump `PROJECT_VERSION` in `src/model/migrate.ts`.
2. Add a step to `STEPS` that turns a house of the previous version into the
   new one, and sets `version`.
3. Add a test that an old house still opens.

Every house passes through `checkProject` (`src/model/project.ts`) when it
is opened from the library, a file, a backup or a version. It first upgrades
it with `migrateProject`, so old houses are upgraded as they are read and
saved back in the new format, then checks every record (walls, openings,
furniture, stairs, room finishes, roofs, terrain) field by field against the
shapes in `SHAPES`. A malformed house is refused with a message naming what is
wrong, never repaired into something else. A house with a higher `version` than
the code knows is refused with a request to reload, and is never overwritten.

Optional fields that default sensibly when missing (as `Stair.shape` does)
need no new version.

## Files

**House file** (`*.house.json`, from Save or Ctrl+S): the `Project` object
itself, exactly as above. Older files are plain projects too.

**Backup** (`Hearthline-backup-YYYY-MM-DD.json`, from Back up all): every
house, the trash included, without earlier versions.

```json
{
  "app": "hearthline",
  "kind": "backup",
  "format": 1,
  "exported": "2026-12-09T10:00:00.000Z",
  "houses": [
    { "id": "h_…", "name": "Maple Cottage", "created": 0, "updated": 0, "deleted": 0, "thumbnail": "data:image/jpeg;base64,…", "project": { "version": 1, "…": "…" } }
  ]
}
```

Opening a backup adds its houses without replacing any: a house whose id is
already here with the same content is skipped, and one that differs comes in
as a separate house. `format` is the backup envelope's own version
(`BACKUP_FORMAT`), separate from each house's `version`.

## Ideas this layout leaves room for

- **Sync between browsers** (planned for later). Houses have stable ids and `updated` times, and
  every house is one JSON blob, so they map onto files in a cloud folder. With
  Google sign-in, Google Drive's hidden app folder (`drive.appdata` scope) can
  hold one file per house plus a small index, with no server of our own; it
  needs a Google Cloud OAuth client id for the site's address. On sync, the
  newer `updated` wins and the other side is kept as a version, so a conflict
  never loses work.
- **Backups with history.** The backup envelope can grow an optional
  `versions` list per house; older readers ignore it.
- **A village.** The outline of the ground floor, the storey count and the
  roofs are enough to draw a simple model of each house, so a village view can
  be built from the stored houses without storing anything new.
