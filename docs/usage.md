# Usage

ExileFoundry is a multi-page static application. The landing page asks which game you are playing; the catalogue for Path of Exile 1 or Path of Exile 2 opens at `builds.html?game=poe1` or `builds.html?game=poe2`, and the build tier list, filter builder, loot simulator, behaviour audit, and changelog are one navigation click away in the shared site header.

## PoB character sheet

`pob.html` is a read-only character sheet for Path of Building codes. Paste a PoE 1 (`PathOfBuilding`) or PoE 2 (`PathOfBuilding2`) export code, or use the sample build, and the page decodes it locally in the browser. It shows the passive tree, gems by socket group and the inventory sheet using the same components as the build guides.

When the code contains multiple PoB loadouts, the sheet opens on the first step and the sidebar's **Step · PoB loadout** selector switches the tree, gems, gear and counts together. The selected step is kept in the `step` query parameter; the sidebar can be collapsed to an icon rail and remembers that preference in local storage. **Copy share link** builds a link with the compressed PoB code in the URL fragment (`#pob=…`) and the current step in the query string; fragments stay in the browser and are never sent to a server. Opening a share link decodes the code locally. Codes whose tree, skill and item set titles do not align are paired by active set or list position with a warning. When the code was exported by ExileFoundry from one of our guides, the sidebar shows cards linking back to that build guide and to the build's loot filter. This is a viewer only: it does not edit the imported build or write a PoB code back.

## Build tier list

`tier-list.html?game=poe1` and `tier-list.html?game=poe2` rank published builds on three boards: **League start** (leveling and cost lead; builds with a required unique are left out), **Endgame bossing** (boss damage leads; every published build), and **SSF** (cost and survivability for self-found play; trade-only builds are left out). Each category weights the editorial 1–10 ratings with shared weights and `S+` to `C` thresholds for both games; role tags such as SSF and Bosskiller are shown on cards. Every entry links to its build guide.

## Build catalogue and guides

The catalogue lists builds from [`src/builds-poe1/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds-poe1) (filtered to `status: "verified"`) and [`src/builds-poe2/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds-poe2). Those committed guides, not prose, are the canonical published-build count. Catalogue cards display descriptive chips — such as SSF, playstyle, defence and a defining trait — alongside the editorial medal.

Opening a build guide presents:

- **Header art** — a generated 16:9 image for each build.
- **Steps and snapshots** — three roots (**Leveling / Campaign**, **Maps**, and **Endgame**) with ordered playable sub-steps, complete passive trees, transition notes, and gear/gem snapshots where available. A step without its own snapshot displays the nearest preceding step's snapshot with a clear label.
- **Passive tree and jewels** — one endgame tree pruned into each leveling step, with required jewels pinned to their sockets (selecting a jewel zooms to and pulses its socket). Pinch or scroll to zoom and drag to pan, including on touch screens.
- **Inventory sheet and Eldritch implicits** — gear rendered in game slot positions (weapons, armour, rings, belt, boots, and five flasks) with inline mods, faint slot glyphs behind empty space, and Eldritch Ember and Ichor implicits on endgame armour.
- **Gems, ascendancy, pantheon, and bandits** — gem tooltips explaining what each gem does and whether 20% quality is worthwhile, the full ascendancy graph with lab timing and effect lines, a pantheon wheel, a separate bandit section, and weighted pros and cons.
- **Path of Building and filter tools** — generate and copy a full progression share code directly in the browser for desktop Path of Building. The import opens at level 1, with later checkpoints available in the tree, skill and item-set dropdowns. Switch all three sets and adjust PoB's global character level to inspect a later checkpoint. Older authored PoE 1 guides that begin above level 1 use an empty opening state; their real checkpoint gear, gems and allocations remain unchanged. The **Build & Loot Filter** panel lets you copy the full PoB code and generate build-specific loot filters without leaving the guide. It recommends a progression phase and strictness from the active checkpoint; you can select multiple phases with one strictness. The advanced filter builder remains available for customization.
- **Prose sign-off** — each guide section publishes its sign-off state (`signed`, `auto-breadth`, `auto-retry`, or `stale`).

### Build & Loot Filter files

- Select one or more progression phases and one strictness. Download or save all the selected filters in one operation. Each phase gets its own automatically generated filename. PoE 1 uses its existing Leveling and Endgame filter phases; PoE 2 also supports Mapping separately. Your browser may ask permission to download multiple files.
- The panel keeps the **guide default** separate from **Custom filters from this guide**: live My rules and saved builds that originated from the current build appear in their own list with open, download, and save-to-folder actions.
- Choose **Copy Code** to generate and copy a fresh share code for Path of Building. PoB has no local file connection. PoE 2 also supports the game's separate native `.build` planner export.
- Open **Build & Loot Filter** immediately before the guide changelog. The loot filter and native planner use separate folder connections: use **Choose folder**, select the game's folder, grant permission if asked, then click the status chip in the **Guide preset files** row to save the files. The chip also updates the selected files manually, or downloads them if no folder is connected. On returning to the guide, ExileFoundry automatically checks previously saved files when write access is granted. A shared popup reports updates or problems; unchanged files are silent. Connecting a folder does not create a file.
- Open the folder options menu for secondary actions. **Change folder** selects a different directory; **Grant access** restores permission when the browser asks again; **Forget** removes the remembered connection without deleting anything. **Clear local files** (or the specific file type) removes only the indicated files for this guide, after confirmation, and does not disconnect the directory. Each saved filter row also has **Delete** to remove that single file and its ExileFoundry `.bak` copy after confirmation. Modified or untracked native planner files are kept. See [Filter folder sync](filter-folder-sync.md) and [PoE 2 Build Planner sync](poe2-build-planner-sync.md) for platform-specific setup.
- Automatic rewriting requires a remembered folder, granted write permission, and verification of the previous file. Previously saved custom-named filters can still be updated in place; new filter and native planner downloads and saves always use the generated filename. No files are automatically renamed or deleted.
- A plain browser download is not a connected file: the site cannot update it automatically. Folder permissions are browser- and origin-specific, and updates run while a guide is open, not while the site is closed.

## Filter builder

The filter builder (`filter.html`) generates `.filter` files client-side with no account required.

### Modes, phases, and strictness

You can build a filter in four independent modes:

| Mode | How it works | Strictness options |
|---|---|---|
| **By family** | Choose a skill archetype family (such as minion, bow, melee, Arc, totem, spectre, chaos DoT, Righteous Fire, golem, or Flicker Strike) | Soft, Strict, Uber |
| **By ascendancy** | Choose a Path of Exile ascendancy class | Soft, Strict, Uber |
| **By verified build** | Choose one of our verified guides; the filter derives from that guide's own gear | Soft, Strict, Uber |
| **From scratch** | Start from a blank hidden-all or shown-all base without a preset | Not shown (custom rules only) |

Presets support **Leveling** and **Endgame** phases and **Soft**, **Strict**, and **Uber** strictness tiers.

### What the generated filter includes

- **Build-specific base exclusions** — irrelevant bases are hidden for your archetype (for example, Necromancer hides Cloth Belt and shows Leather Belt; Caster hides Iron Ring).
- **Always-shown essentials** — quest items, Labyrinth treasure keys, and veiled items are always shown.
- **Jewels and maps** — rare jewel bases at every strictness sized by item level, cluster jewels at every rarity, one abyss jewel per family, unique maps above the tier cutoff, and Tier 16 / Nightmare maps with a large label, red star, and red beam on rare drops.
- **Economy-aware tiers** — currency, divination cards, fragments and unique bases refreshed daily at build time from poe.ninja data (PoE 2 fetches Currency, Ritual, Abyss, Breach, Delirium and Expedition exchange data). The top market tier uses 45px in both games, with the next tiers at 38px and 32px. Mirror of Kalandra, Divine Orb, Hinekora's Lock, Fracturing Orb, Chaos Orb and House of Mirrors get signature accents and beams while the rest of tier 1 stays calmer without a beam; Eldritch Embers and Ichors always show with orange and cyan minimap diamonds. Elder's Exalted Orb and Tainted Chaos Orb always show. At Strict, Orb of Transmutation, Orb of Augmentation and Regal Orb show at 32px with no alert sound or minimap icon; Uber hides them.
- **Special drop styling** — campaign-soft gear labels grow to 44px; ordinary gems, rares, uniques and maps use the 32px base while top gems, high-item-level rares, T1 fragments/cards and T16 maps stay at 45px. Awakened gems gain a cyan beam; essences, Vaal Orbs and league drops use 38px; low-level shards and Scroll of Wisdom appear only in campaign soft. Gold uses a white 22px label with a white border, a transparent background and no theme tint; its stack floor rises to 1000+ from area/monster level 75 onward.
- **PoE 2 waystones** — use the same tier bands as PoE 1 maps (T1–5 white, T6–10 yellow, T11–15 red, T16+ red star/dark red) with sizes 34px, 34px, 38px and 45px. Campaign keeps alert 2/180. Maps shows T1+ at Soft, T9+ at Strict and T15+ at Uber for every rarity. In Strict Maps, uncut skill gems below level 18 are 32px with no alert sound, minimap icon or beam.
- **PoE 2 market items** — poe.ninja Ritual, Abyss, Breach, Delirium and Expedition valuations set tier styling (for example Omens, Abyss Gazes, Breach catalysts, Delirium liquids, Expedition flux and the Expedition Logbook): tier 1 uses the 45px valuable style with alert sound and star icon, tier 2 uses 38px with alert and diamond, and tier 3 or unpriced Omens use the quiet 32px style. Existing Abyss desecration bone styles stay separate.

### Themes

Eight themes are available. **Rarity** is the base theme, and the other seven recolour it: High contrast, Muted, Catppuccin, Dracula, Nord, Solarized Dark, and Tokyo Night.

## Custom rules, saved builds, and share codes

- **My rules** — add custom rules on top of a locked preset using templates, quick chips, conflict warnings, and an item test box. Templates are marked **In preset** when the active phase and strictness already cover them. New rules inherit the active theme's category colours; the Style section previews an example drop label and lets you edit text, border, background, font size and sound. My rules follow the selection across phase and strictness changes.
- **Saved builds** — save selections locally in your browser and update them in place; one global strictness setting applies across saved builds. Saved-filter rows show their phase, strictness and current state; the exact current filename appears once in the Filters folder panel. Other folder files are listed separately as saved filters, other copies or folder-only files, with Update/Load/Delete actions. Existing local files refresh from their own stored snapshot on arrival, including custom variants and same-version style changes, without recreating files you deleted. Loading a file keeps its exact filename and restores that same file after a reload. Deleting the active saved filter asks first and leaves the open filter as an unsaved draft. The selection cards show how many saved filters each family, ascendancy or build has, counting saved builds plus connected-folder files by variant (including the guide default and custom copies), with a badge for current, older presets or needing attention.
- **Share codes** — copy or import **full-build** or **rules-only** share codes, or share the URL directly (wizard state is stored in the URL hash).

## Download, copy, and folder writing

- **Persistent filter footer** — shows the active filter name, filename, saved state, phase, strictness and custom-rule count, with Reset, Save and icon-only Download actions while editing. It distinguishes unsaved edits, a saved filter missing from the connected folder, and an open draft with no saved filter or matching folder file; Save is disabled only when unchanged content still has a saved filter or current file.

You can download the `.filter` file, copy its text, or write it directly to your Path of Exile filter folder using the File System Access API.

- **Stable filenames and headers** — official filenames are generated from your selection and cannot be changed in the builder. My-rules variants add `-custom`; each saved custom build adds a stable saved-build token (`-custom-<label>-<token>`), so the official filter and multiple custom filters never overwrite each other. Previously saved custom filenames remain available for in-place updates. The file header includes a version and preset hash.
- **Safe rewrites and backups** — connected filters are rewritten automatically only when a stored snapshot confirms the file belongs to the same build and has not been edited externally; otherwise the panel prompts you to check and save, creating `.bak` backups.
- **OS-aware hints and read/write check** — the panel displays OS-aware path hints and verifies read/write access.
- **Autosave details** — the popups, the verified rewrite checks, and the cleanup of outdated files are explained in [Filter autosave and folder sync](./filter-folder-sync.html). The PoE 2 equivalent is [PoE 2 Build Planner autosave](./poe2-build-planner-sync.html).

### Browser support for folder writing

| Browser | Folder writing support | Notes |
|---|---|---|
| Chrome, Chromium, Edge | Supported | Direct folder picker and snapshot-checked rewrites |
| Brave | Disabled by default | Open `brave://flags/#file-system-access-api`, set **File System Access API** to **Enabled**, relaunch Brave, and reload |
| Firefox, Safari | Download only | No File System Access API folder picker; use download or copy |

## Loot simulator and behaviour audit

- **Live loot preview and simulator (`filter-simulator.html`)** — the builder shows a live loot preview that restyles as you change theme, phase, or strictness. Selecting it opens the full randomized loot simulator with `Ctrl+V` item capture from the game clipboard, hover tooltips, and click alerts, always running against the exact filter being edited.
- **Behaviour audit (`filter-audit.html`)** — runs a labelled drop catalogue through the real rule matcher for every build and publishes the recorded outcomes transparently on the site.
