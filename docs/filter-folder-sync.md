# Filter autosave and folder sync

The filter builder can write the generated `.filter` straight into the folder
Path of Exile reads. This page explains what ExileFoundry's automatic update
does, when it refuses to touch a file, and what the sync popups mean.

> Autosave here is a **verified rewrite**, not a save on every keystroke. The
> builder writes when you ask it to, and later replaces an outdated file only
> after it proves the file and the selected build still match.

## What autosave does

ExileFoundry has two kinds of folder write:

- **An explicit write.** With a folder connected, **Save build**, **Update**, or
  **Write file now** writes the current filter and records a snapshot in your
  browser.
- **A verified rewrite.** When the connected folder holds an ExileFoundry filter
  made with an older app version or older presets, the builder can replace it
  automatically. This is the "autosave" behaviour described on this page.

Path of Exile and Path of Exile 2 use the same rules: the same saved snapshot,
the same safety checks and the same **Filter synced** popup. The only difference
is the folder each game remembers.

Both writes happen locally through the browser's File System Access API. There
is no account, no upload, and no network request. The browser remembers a
folder handle, not a full path, and asks for permission again when it needs to.

## Connect the filters folder

1. Open the [filter builder](/filter.html).
2. Scroll to **Save build and filters folder**.
3. Choose **Choose folder** and select the folder the game reads.
4. If the browser asks, choose **Grant access**.
5. The connection is checked automatically. If the folder changes or write access needs attention, use **Test access** in the folder options to retry.

The panel also shows the detected OS and browser, because the folder path and
the write permission differ per platform. The browser hides the full path, so
the folder name in the panel is the only path detail it can display.

| Platform | Folder Path of Exile reads |
|---|---|
| Windows | `Documents\My Games\Path of Exile` |
| Linux / Steam / Proton | `steamapps/compatdata/238960/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile` |
| macOS or another Wine prefix | The same Windows-style path inside the prefix |

If the status says **read only**, the browser can see the folder but cannot
write to it. Fix the folder permissions on your operating system, then run
**Test access** again.

## The first write creates a snapshot

When you write the filter, ExileFoundry stores a small snapshot in your browser
next to the folder handle. It records:

- the build selection and phase,
- the exact **My rules** used,
- a hash of the file text,
- the app version, preset version, and filter format version.

The snapshot is a fingerprint, not a copy of the filter. It is what makes a
safe automatic rewrite possible: a later update must match the snapshot and the
file on disk before ExileFoundry will replace anything.

Every overwrite also keeps one `.bak` copy of the previous file. A file that
ExileFoundry did not write is never overwritten without asking, and a `.bak`
that ExileFoundry did not write is never replaced.

## When an outdated filter is updated

The builder checks the connected folder for files it wrote itself. A file is
reported as outdated when its header names an older app version, or a preset
hash that differs from the current presets.

Before rewriting it, ExileFoundry checks all of these:

1. The build did not arrive from a share code in this session.
2. The builder has no unsaved edits.
3. The stored snapshot still matches the current selection and **My rules**.
4. The file on disk still matches the snapshot's text hash.
5. The file header still matches the snapshot.
6. The write succeeds and the new header reads back as the current release.

Only then does it replace the file. If any check fails, the old file is left
alone so you can inspect the build and save it yourself. A filter written by a
newer ExileFoundry release is never replaced by an older open tab.

## What the sync popups mean

A successful automatic update appears as a green **Filter synced** popup. It
names the file and folder, and says whether the latest presets or the latest
version was applied. Success popups dismiss themselves after a few seconds.

<figure>
  <a href="./assets/filter-sync-success.png" target="_blank" rel="noreferrer noopener"><img src="./assets/filter-sync-success.png" alt="The Filter synced popup above the filters folder panel, showing that an ExileFoundry filter was updated with the latest presets." loading="lazy" /></a>
  <figcaption><strong>Filter synced.</strong> The stored snapshot, the file on disk, and the selected build all matched, so the outdated filter was rewritten in place.</figcaption>
</figure>

A stopped update appears as a red **Filter sync failed** popup. It also names
the file and folder and explains that the old file was kept. Failure popups stay
on screen until you close them, so the reason is not missed.

<figure>
  <a href="./assets/filter-sync-error.png" target="_blank" rel="noreferrer noopener"><img src="./assets/filter-sync-error.png" alt="The Filter sync failed popup above the filters folder panel, showing that the old filter was kept and the build should be checked and saved." loading="lazy" /></a>
  <figcaption><strong>Filter sync failed.</strong> The file changed outside ExileFoundry, so it was left untouched. Open the build, check it, then save the filter again.</figcaption>
</figure>

| Popup | Meaning | What to do |
|---|---|---|
| **Filter synced** | The file was proven safe and rewritten with the latest presets or version. | Nothing. The game reads the updated file the next time it loads filters. |
| **Filter sync failed** | A safety check, the folder permission, or the write failed. The old file is still there. | Check the selected build, then write the filter explicitly. If the folder is read only, fix its permissions first. |

## Outdated files and cleanup

Under the folder panel, the file table lists the `.filter` files in the folder
and marks the current filter and any ExileFoundry files it found:

- **current** — the file the builder is writing now.
- **stale** — written by an older app version.
- **old presets** — written with a different preset hash. Its row offers
  **Update**, which loads that file's own saved selection and My rules,
  regenerates the filter with the current presets and rewrites it in place; the
  usual **Filter synced** popup confirms the result.

**Remove N outdated** removes only ExileFoundry filters that are strictly older
than the current release, together with their own `.bak` copies. It never
removes the current file, a foreign file, or a file written by a newer release.
A file with the same version but a different preset hash is marked, but it is
not part of the bulk removal.

If the generated filename changes or a legacy custom filename differs, the
builder may notice that an older filename is still in the folder. It shows a reminder to download once so the game
can see the new name. It does not silently delete the old file.

## Troubleshooting

| What you see | Likely cause | Fix |
|---|---|---|
| **not connected** | No folder handle is stored, or you forgot the folder. | Choose the folder again. |
| **permission needed** | The browser kept the handle but the write grant expired. | Choose **Grant access**. |
| **read only** | The operating system blocks writes to the folder. | Fix the folder permissions, then **Test access**. |
| **test failed** | The folder was moved, deleted, or access was revoked. | Choose the folder again. |
| **Filter sync failed** after a release | The file was edited outside ExileFoundry, the selection changed, or there are unsaved edits. | Check the build, then save the filter again. The old file remains available as `.bak`. |
| **Filename changed** reminder | The generated name now differs from the file already in the folder. | Download once, then select the new file in game. |

## Browser and privacy limits

Folder writing needs a Chromium-based browser and a secure context (HTTPS or
localhost).

| Browser | Folder writing |
|---|---|
| Chrome, Chromium, Edge | Supported |
| Brave | Disabled by default; enable `brave://flags/#file-system-access-api` and relaunch |
| Firefox, Safari | Download only |

The folder handle and the write snapshot live in your browser's storage for this
site. Clearing site data forgets both, and the next visit needs the folder
chosen again. The `.bak` file is the previous version only, not a version
history, so keep your own backups if you edit filters by hand.
