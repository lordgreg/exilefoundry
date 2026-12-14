# PoE 2 Build Planner autosave

A Path of Exile 2 guide can be exported as one local `.build` file. When the
Build Planner folder is connected, ExileFoundry writes that file directly into
the folder the game watches, and can update a file it wrote earlier.

> Autosave here is a **verified rewrite**, not a save on every keystroke. The
> first file is always written on request. Later automatic updates only replace
> a file that ExileFoundry wrote and that still matches its stored snapshot.

## What the `.build` file does

One `.build` file covers the whole guide. It carries level intervals for
passives, ascendancy points, skills, supports, and gear hints, so the game can
show the advice that applies to your current level. It does not change your
character; the game reads the file as a plan.

The Build Planner folder is separate from the filters folder. ExileFoundry
remembers each folder independently, so connecting one never changes the other.

## Before you connect the folder

1. Open a PoE 2 guide from the [build catalogue](/builds.html).
2. Scroll to the **Build Planner** section.
3. Choose **Choose folder**.
4. Select the `BuildPlanner` folder inside your Path of Exile 2 documents
   directory.
5. Click **Permission needed** if the browser requires renewed access.
6. After selecting a folder or granting access, wait for **read/write OK**.

| Platform | BuildPlanner folder |
|---|---|
| Windows | `%userprofile%\Documents\My Games\Path of Exile 2\BuildPlanner` |
| Linux / Steam / Proton | `steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/My Documents/My Games/Path of Exile 2/BuildPlanner` |

Create the `BuildPlanner` folder if it does not exist yet. The browser hides the
full path, so the panel can only show the folder name it was given.

ExileFoundry cannot confirm that the folder you picked is the game's real
`BuildPlanner` folder. It can test that the folder is readable and writable, but
the path is your choice. If the game does not show the build, check the path
first.

## Write the first copy

Click the **Not saved locally** status in the Build Planner row. ExileFoundry
validates the generated file name and JSON one more time before writing, then:

- writes `exilefoundry-<guide-id>.build`,
- keeps the previous contents as `.build.bak` when a file already existed,
- stores a snapshot with the file name and a hash of the exact text it wrote.

The status is **Up to date** once the saved file matches the guide, or **Update
required** when the generated content differs. Click the status to write the
current export. ExileFoundry always uses the generated file name, so it can
reliably match the file to the guide.

**Download .build** saves a separate copy through the browser. Downloads do not
create or update a snapshot, so they never enable an automatic rewrite.

## When the file is updated automatically

ExileFoundry tries an automatic update when a guide page is open and the
BuildPlanner folder is connected. It only acts on a file it wrote before, and
only when all of these are true:

1. A stored snapshot exists for that file.
2. The file is still present in the folder.
3. The file still matches the snapshot's text hash.
4. The folder permission is granted.
5. The guide now produces different text.

The new bytes are written through the same validated writer, with a `.bak` copy.
ExileFoundry then reads the file back to confirm the write and stores the new
hash. If a check fails, the existing file is left untouched.

The snapshot is why autosave does not overwrite a file you edited by hand, a
file that was renamed or moved, or a file ExileFoundry has never written.

## What the sync popups mean

A successful automatic update appears as a green **Build Planner synced** popup.
It names the file and folder and says it was updated for the current guide.
Success popups dismiss themselves after a few seconds.

<figure>
  <a href="./assets/poe2-sync-success.png" target="_blank" rel="noreferrer noopener"><img src="./assets/poe2-sync-success.png" alt="The Build Planner synced popup above the Build Planner folder panel, showing that a .build file was updated for the guide." loading="lazy" /></a>
  <figcaption><strong>Build Planner synced.</strong> The stored snapshot matched the file on disk, the guide produced newer content, and the file was rewritten for this guide.</figcaption>
</figure>

A stopped update appears as a red **Build Planner sync failed** popup. It stays
on screen until you close it, so the reason is not missed.

<figure>
  <a href="./assets/poe2-sync-error.png" target="_blank" rel="noreferrer noopener"><img src="./assets/poe2-sync-error.png" alt="The Build Planner sync failed popup above the Build Planner folder panel, showing that the file changed outside ExileFoundry and was left untouched." loading="lazy" /></a>
  <figcaption><strong>Build Planner sync failed.</strong> The file changed outside ExileFoundry, so the old file was kept and the update was not applied.</figcaption>
</figure>

| Popup detail | Meaning | What to do |
|---|---|---|
| **Grant folder write access… the sync retries automatically** | The folder is connected but the browser has not granted write permission. | Click **Permission needed**. The automatic update retries after the permission changes. |
| **The file changed outside ExileFoundry…** | The bytes no longer match the snapshot, so replacing it could lose your edit. | Inspect the file, then click **Needs attention** when you are ready and confirm the replacement if prompted. |
| **The previous file is no longer in the folder…** | It was moved, renamed, or deleted. | Click **Not saved locally** to save the generated file again. |
| **The existing file was kept** after a write error | The folder could not be written, or the write could not be verified. | Fix the folder permissions, use **Test access** if shown, then save again. |

When no snapshot exists, the automatic update stays silent. That is deliberate:
ExileFoundry does not create a Build Planner file just because a guide page was
opened. The first copy always needs an explicit save.

## Updating after a guide changes

Guides are authored and updated over time. When a newer guide revision produces
different content, click **Update required**, or let the verified automatic
update run while the page is open. Both paths keep the previous file as `.bak`.

If you keep your own copy, use **Download .build** and compare its content before
replacing it. A modified or untracked file is not overwritten automatically.
You can use **Clear local .build** in the folder actions to remove a saved file
that still matches ExileFoundry's snapshot; the folder and backups are kept.

## Troubleshooting

| What you see | Likely cause | Fix |
|---|---|---|
| **not connected** | No BuildPlanner folder handle is stored, or you forgot the folder. | Choose the folder again. |
| **permission needed** | The browser kept the handle but the write grant expired. | Click **Permission needed** to grant access again. |
| **permission granted** | The remembered folder's browser permission is still granted. | No action is needed; verified automatic sync runs when applicable. |
| **read only** | The operating system blocks writes to the Path of Exile 2 folder. | Fix the folder permissions on your OS, then use **Test access** if shown. |
| The game does not show the build | The chosen folder may not be the game's `BuildPlanner` folder, or the file name is unexpected. | Check the Windows or Linux path above, then save the file again. |
| **Build Planner sync failed** | The file changed outside ExileFoundry, was removed, or the write failed. | Check the folder, then click the displayed file status to save or update. |

## Browser and privacy limits

Folder writing needs a Chromium-based browser and a secure context (HTTPS or
localhost).

| Browser | Folder writing |
|---|---|
| Chrome, Chromium, Edge | Supported |
| Brave | Disabled by default; enable `brave://flags/#file-system-access-api` and relaunch |
| Firefox, Safari | Download only |

The folder handle and Build Planner snapshot live in your browser's storage for
this site. Clearing site data forgets the folder, the snapshot, and the next
automatic update. The `.bak` file is only the previous version, so keep your own
backup if you maintain several builds by hand.
