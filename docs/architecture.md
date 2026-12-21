# Architecture

ExileFoundry is a static multi-page application built with TypeScript, React, Tailwind CSS, and Vite. All filter generation, rule matching, and guide rendering happen client-side. The only runtime network requests are the hotlinked YouTube thumbnail images loaded by build guide gameplay video cards.

## Repository layout

| Path | Role |
|---|---|
| `src/entries/` | One browser entry per HTML page (home, filter, builds, build, simulator, audit, changelog) |
| `src/content/` | Authored site content; the release changelog data lives here |
| `src/core/` | Framework-free domain logic (no React imports allowed) |
| `src/ui/` | React UI pages and components (catalogue, guide, filter wizard, simulator, audit, shared header) |
| `src/sync/` | Client-side download, clipboard helpers, and File System Access API folder writing |
| `src/compiled-data/` | Typed accessors over compiled presets and build data |
| `src/presets/` | Editable YAML preset sources (families, ascendancies, leagues) and JSON Schemas |
| `src/builds-poe1/` | Complete JSON build guides read directly by the site, matching `src/builds-poe2/` |
| `src/builds-poe2/` | PoE 2 guide seeds and config (ascendancies, gem sources, league) |
| `src/generated/` | Committed compiled JSON for presets, economy snapshots, icons and supporting data |
| `scripts/` | YAML/JSON compilers, RePoE and poe.ninja data extractors, build verification pipeline, and schema validation |

`CHANGELOG.md` is the authored release log, `src/content/changelog.ts` is the typed accessor over its compiled `src/generated/changelog.json`, and `src/ui/download.ts` holds the download and clipboard helpers used by the builder alongside the folder-writing code in `src/sync/`.

The PoE 2 guide also exports an in-game Build Planner file (`*.build`). `src/compiled-data/poe2-build-planner.ts` builds it from the same step snapshot the page renders, `src/generated/poe2/build-planner.json` maps guide node and gem names to the pinned official ids, and `src/sync/build-files.ts` reuses the folder-writing primitives while checking the filename, author and link before writing into the game's `BuildPlanner` folder. `src/sync/build-planner-sync.ts` rewrites a previously written file only when its stored hash still matches the file on disk, mirroring the filter snapshot contract.

PoE 1 share codes are generated on demand in the browser from the canonical compiled guide, without stored per-guide codes, code hashes or `.pob` delivery files. Each authored checkpoint is exported as its own passive tree, skill set and item set, retaining the actual snapshot allocations, equipment, flask and gem configuration and supported quest choices. The first sets and global character level start at level 1; guides whose first authored checkpoint is later get an empty opening state without fabricated allocations or gear. PoB has one global character level, not a separate character level on each set, so checkpoint labels identify the level to select when switching sets. Source evidence is kept separately from generated delivery codes. The export can be round-tripped locally with `npm run pob:check:poe1` using the pinned PoB1 v2.69.0 runtime. Guide edits require no export regeneration or public paste upload.

PoE 2 share codes are generated on demand in the browser, never stored in guide JSON. A lazy-loaded shared serializer uses compact identifier/classification metadata pinned to PoB2 v0.26.0; native CompressionStream deflate + URL-safe base64 produces the code without network or backend. The same generator is used by offline tests and the optional pinned headless importer. Only a deliberate PoB2 metadata pin refresh requires `npm run pob:metadata:refresh:poe2`; guide changes need no regeneration. Exports use the canonical checkpoint (actual allocations, not the level-one opening-route preview), with the first tree, skill and item sets active. Exact named equipment targets are serialized using the pinned PoB2 base and unique data; unresolved generic targets remain in the export notes. The official and pinned PoB2 graphs can differ even for identical node IDs. The exporter never adds connector allocations to compensate; the browser includes reviewed known importer discrepancies in the exported notes; the headless verifier rejects unexpected losses or allocations. The website point count excludes the free class start and decorative nodes.

Inside `src/core/`, domain responsibilities are split into focused modules:

- `archetypes/` — archetype types, validator, and curated matrix.
- `filter/` — rule model, presets, emitter, validator, generator, and tests.
- `preview/` — first-match rule matcher and sample items.
- `audit/` — behaviour audit drop catalogue and report generator.
- `data/` — generated base types, class registry, economy accessors, and overrides.
- `rules/` — custom rules, keys, templates, and rules-only share codes.
- `share/` — full-build share-code encoding and decoding.
- `demo/` — pasted-item clipboard parser for the loot simulator.
- `builds/` — build types, checkpoint snapshots, authored progression and tree-route validation.
- `games/` — per-game capability contracts and adapters.

## Filter engine constraints

Two Path of Exile constraints shape the filter architecture:

- **Filters cannot match mod rolls** — `.filter` blocks match item properties (`BaseType`, `Class`, `Rarity`, `ItemLevel`, `DropLevel`, `AreaLevel`, `Sockets`, `LinkedSockets`, `SocketGroup`, `Quality`, `StackSize`, `HasExplicitMod`, `HasEnchantment`, `Corrupted`, `Mirrored`, and influence flags), not rolled item affixes. Archetypes therefore select base types, item classes, and tags.
- **No character-level condition** — leveling progression is inferred from `AreaLevel` rather than character level.
- **Build profiles follow authored Inventory** — each build filter phase derives its slot-based base/item-class/defence focus from the shared per-step `gear` snapshots for both games; phases or slots without Inventory fall back to the family/ascendancy profile. One shared profile generator compiles `src/generated/<game>/filter-builds.json`; game-specific filter engines still emit their own rules.

## Multi-page build and state

ExileFoundry uses a multi-page Vite build rather than a client-side router:

- `index.html` — game chooser for Path of Exile 1 and Path of Exile 2 (legacy `index.html#<state>` filter links forward to `filter.html`).
- `builds.html` — verified build catalogue, selected by `?game=poe1` or `?game=poe2`.
- `tier-list.html` — shared build tier list for league start, endgame bossing, and SSF, selected by `?game=poe1` or `?game=poe2`.
- `pob.html` — read-only Path of Building character sheet. `src/core/pob/` decodes the pasted zlib/base64 code and parses PoE 1 or PoE 2 XML into aligned steps; `src/ui/pob/` maps them onto the shared tree, gem and inventory components.
- `build.html` — shared build guide shell. The build emits `/build/<game>/<id>.html` for every guide with its own title, description, canonical URL and Open Graph/Twitter cover metadata so link unfurlers see the build; legacy `build.html#build=<id>` links forward to the static guide URL.
- `filter.html` — the shared build-specific loot filter builder; the query/hash selects the game and only its data and engine adapter differ.
- `filter-simulator.html` — randomized loot simulator.
- `filter-audit.html` — published behaviour audit report (`noindex` in production, excluded from `sitemap.xml`).
- `changelog.html` — release history.

Wizard and filter state live in the URL hash, making every filter configuration directly shareable without a backend. Build-time environment variables (`DEPLOY_ENV`) control production canonical links and `sitemap.xml` versus development `noindex` and `DevBanner` output.

## Core invariants

- **Framework-free domain (`src/core/`)** — `src/core/` must never import React. This keeps the filter engine, rule matcher, and build validators testable in Node without a DOM.
- **Deterministic filter emit** — for fixed inputs (app version, format version, preset hash, and economy snapshot), `emit` produces byte-identical output with stable section/rule ordering, LF line endings, and ASCII-only characters (asserted in tests).
- **`BaseType` registry safety net** — Path of Exile rejects an entire `.filter` file if a single `BaseType` name is unknown. Every base name emitted by ExileFoundry must exist in [`src/core/data/known-base-types.json`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/data/known-base-types.json), derived from pinned RePoE exports and reviewed extra/removed lists. Unique item names are never placed in `BaseType` conditions.
- **Filesystem sync instead of OAuth** — because official Path of Exile OAuth registration is closed to new applications, folder writing uses the browser's File System Access API with snapshot verification and `.bak` backups rather than account upload.
- **Committed generated data** — presets, base-type registries and economy snapshots are committed in the repository so builds and deploys never depend on external network availability.
- **Authored sources are schema-validated** — presets are YAML and build guides are JSON, all validated with Ajv at compile time; the browser imports build guides directly.

See Architecture plan for the design rationale behind these constraints, and Deployment for how production and development environments are built.
