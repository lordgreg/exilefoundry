# ExileFoundry — Plan

## Build Generation v3 — binding policy (2026-12-05)

Applies to PoE1 and PoE2. This owner-approved policy supersedes every conflicting GATE, calibrated floor, gate grade, GO/FIX/STOP review and publication requirement in earlier sections and historical plans.

- Measure to improve, not to block. Remove performance/progression GATEs and gate-derived scores from active generation, review, compilation and UI. Preserve historical evidence; migrate existing guide advice into prioritized "What to work on next" recommendations.
- PoB/PoB2 measure actual configurations and compare promising alternative passive routes, supports and equipment at comparable levels, budgets and settings. Select based on intended playstyle, damage (appropriate DPS/DoT/minion metric), life and relevant defenses, cost and usability. Bound experiments to useful alternatives; no exhaustive optimization or mandatory numeric floors.
- Each meaningful step explains next allocations, skill/support upgrades, attributes, gear priorities, resistances and ascendancy trials. Recommendations are not prerequisites for advancing. Explain actual equip/use prerequisites separately.
- Retain technical correctness: valid codes, legal connected allocations and point budgets, compatible skills/supports, actual requirements, Spirit/reservation, exact evidence binding, game/patch isolation and honest measurements. Correct demonstrably impossible configurations; mark unknown acquisition facts and offer alternatives. Never fabricate evidence.
- Review independently once: prioritized concrete correctness findings, optimization suggestions, practical progression and editorial ratings with evidence and uncertainty. No blanket GO/FIX/STOP based on performance or incomplete acquisition research. Fix material errors and remeasure affected configurations.
- Development and human acceptance may proceed with explicitly labeled uncertainty. Preserve draft isolation, explicit owner publication authorization, licensing, patch pinning and artifact integrity; do not silently publish existing drafts. Publication is not conditional on arbitrary performance floors or exhaustive evidence of every acquisition detail.
- PoE2 remains 0.5.0 / PoB2 v0.23.1. Preserve Spark Chronomancer and #257 catalogue, major notable per two-point award where legal, accepted UI and viewport behavior.
- Migration must cover both games' schemas, compiler/verification, scoring, skills, generated data, UI and tests. Do not merely rename gates or add a replacement certification framework. Keep compatibility only as needed for migration; preserve original historical reports. No unrelated asset/filter changes.
- Until runtime migration is complete, legacy gate enforcement may still exist in code. Do not bypass it by fabricating passing results; complete migration before resuming catalogue generation.

### v3 progression, notes and passive tree contract

- Exactly three ROOT phases in both games: Leveling / Campaign, Maps, Endgame. ROOTs organize navigation, not artificial measured checkpoints. Each contains meaningful playable substeps; at least five total excluding ROOTs, normally 8–12 where useful. No padding to reach a count. Include a measured level-100 final realistic min-max / best-in-slot setup using the legal point budget; distinguish aspirational gear from starter requirements.
- Create substeps for meaningful skill unlocks/swaps, build-enabling ascendancy or equipment, core mapping setup, defensive transitions, major upgrades and endgame optimization. Use patch-supported level or acquisition conditions; do not imply trade-dependent items unlock automatically at a level.
- Each playable substep is a complete character snapshot: tree, ascendancy, skills/supports, equipment, requirements, PoB/PoB2 configuration and measured damage/life/relevant defenses, transition rationale and prioritized next actions. Keep measured checkpoints distinct from player-facing steps; no arbitrary performance thresholds.
- Passive tree progression is the primary guide feature. Every substep displays its complete tree and the ordered legal allocation delta from the previous step, including refunds/reallocations, keystones/masteries and weapon-set points where applicable. Explain unchanged trees explicitly. Validate connected intermediate allocations, point budgets, actual requirements and ascendancy major-notable-per-two-point award. Use meaningful node names and distinguish previous/new/refunded allocations visually; preserve existing markers, tooltips, legends, zoom, viewport and scroll. Compare useful alternative paths in PoB at equivalent budgets and configurations, considering leveling smoothness and respec costs.
- Inspect and reuse existing notes types, authoring, rendering, formatting and PoB export behavior before changing them. Preserve step-level transition notes and contextual component notes; migrate former gate advice into prioritized What to work on next guidance. Avoid duplicated notes or a parallel notes framework. Preserve full-journey PoB export behavior where supported.
- Inspect existing point-by-point controls first; reuse or minimally extend them if useful for following ordered allocations. Do not build a second tree renderer or make a new interactive control a prerequisite for guide delivery.
- Use Spark as the first v3 reference implementation, with desktop/mobile review by the owner before expanding the catalogue. Migrate existing PoE1 guides with stable IDs/links where feasible. Test three-phase navigation, minimum meaningful steps, selected-step synchronization, notes preservation, ordered tree transitions, unchanged trees, respecs, viewport persistence and exact PoB evidence. No automatic publication.




## Reset v2 — historical PoE 2 delivery policy (2026-12-04)

Historical context only; the binding cross-game v3 policy above and post-consolidation execution below supersede conflicting gate and scheduling instructions. Preserve completed work and release safeguards.

- KISS: reuse existing shared UI, game adapters, extractors, workflows, schemas and validators. Implement the smallest complete slice tied to its issue. Do not create a separate skill-document validator or speculative framework.
- Completed: #70 generator/reviewer and #71 shared website/navigation. Remaining: #69 game data/lifecycle, #67 essential correctness, #74 first production guide, #258 catalogue expansion, #259 filters/page, #112 permitted assets, #122 asset UI, #135 tree visuals/performance, #233/#234 filter fixes.
- **Asset work is an active parallel reset-v2 track, not a post-guide polish phase:** #112 under asset epic #111 owns permitted PoE1/PoE2 asset provenance, versioned registry/refresh and fallbacks. Start its source/operation permission matrix and permitted metadata/export integration alongside #69 patch facts, future PoE2 build generation (#70/#74) and filter work; do not make every new build or filter independently download artwork. Reuse shared stable game/patch/asset IDs and existing pipelines. #122 integrates only permitted assets into shared gem/gear/tooltip UI; #135 owns tree graphics/performance. Coordinate interfaces while keeping file ownership and PR scopes separate.
- **Delivery sequence:** (1) source rights and stable-ID mapping with neutral placeholders; (2) permitted official exports/metadata and legitimate documented image references when each operation is cleared; (3) reuse across guide stages, catalogue, skill/support and equipment views; (4) validate both games, refresh failure and browser appearance. Loot filter correctness and generation do not depend on image availability; the narrowly approved poe.ninja economy tier use must not be interpreted as image permission. Never use wiki content licenses as automatic grants for GGG-owned artwork. Maintain source-specific display/hotlink/cache/convert/redistribute decisions in docs/ASSET-LICENSING.md and keep unapproved art out of public releases.
- **Current operational priority:** #251 merged and accepted as draft; #256 fixed post-merge CI. Follow the post-consolidation priorities below. Keep #112 open until its source-and-operation acceptance conditions are met.
- Pin PoE 2 to 0.5.0 / PoB2 v0.23.1 until explicit new patch approval and validation. Spark is a local development fixture, never automatically promoted.
- Use meaningful major checkpoints and transition instructions, stable IDs, exact PoB inputs/measurements, realistic level, gear, gem/support, attributes, Spirit, tree connectivity, ordinary/ascendancy/weapon-set/quest points and respec evidence. Critical unknowns block production. No invented metrics or availability. Broad threshold calibration and comparative route experiments are deferred (#68); do not weaken existing hard verification, signing or publication gates.
- One independent guide review with GO/FIX/STOP; fix material findings and recheck affected evidence, not repetitive review cycles. Keep rating policy and editorial ratings separate from measured facts.
- Reuse existing workflows: daily economy, weekly facts/assets/tree, manual patch dispatch and relevant PR checks. Fail safely, preserve prior good data, separate games, deterministic scratch outputs and independent stale delisting.
- Use only source-specific permitted assets; retain licensing gate and provenance. No game resource extraction or competitor scraping.
- Optional orchestration: only when genuinely useful, split independent tasks with clear file ownership, one integrator and one verification pass. Do not duplicate work or spawn review loops.

## Post-consolidation execution (2026-12-05)

Delivery mechanics are fixed by the
[permanent delivery policy (#282)](./AGENTS.md#permanent-delivery-policy-282-2026-12-05) in
AGENTS.md: `develop` is the integration and DEV branch, `master` is the
production baseline, and only an owner-authorized `v*` tag deploys production.

The three-window schedule is retired: #268, #269, #270 and #271 are merged.
Follow the current issue-by-issue priorities and evidence in
[docs/RESET-V2-OPENCODE.md](./docs/RESET-V2-OPENCODE.md), not the historical
overnight plan. The integrated baseline does not authorize production
publication or close outstanding issues. The remaining order is recorded in
[§8 Remaining delivery order](#remaining-delivery-order-282): assets and guide
experience first, filter website optimisation second, then game data,
essential correctness and the Spark reference guide. #229 and #258 remain
deferred until Spark reference acceptance. Preserve the approved catalogue
below/in PLAN-BUILDS.md, and the v3 contract above. Use the live Project and
AGENTS.md status policy.



Build-specific loot filters in three clicks. Path of Exile 1 is shipped;
Path of Exile 2 is approved for phased support, not yet available.

Pick a family, an ascendancy or a meta build, then levelling or endgame, and
download a `.filter`. No account or general-purpose filter editor.

---

## 1. Positioning

FilterBlade already has "Auto-Adjust for build", but it requires a PoE login
and a character import, and it is a general filter editor. ExileFoundry competes
on **time to a working filter**, not on features.

| | FilterBlade | ExileFoundry |
|---|---|---|
| Account required | yes, for build adjust and sync | no |
| Input | character import or manual | 3 clicks |
| Scope | full editor + simulator | opinionated generator |
| Runtime | backend + database | static, GitHub Pages |

### Non-goals

- PoE 1 Ruthless and SSF-specific filter tuning
- A general filter editor with import/round-trip
- i18n
- Runtime calls to poe.ninja or pathofexile.com from the browser
- Monetisation of any kind

### 1.1 Multi-game architecture decision

**Approved, not implemented** ([#47](https://github.com/lordgreg/exilefoundry/issues/47),
Phase 0 of [#41](https://github.com/lordgreg/exilefoundry/issues/41)). This
decision supersedes the earlier PoE 2 non-goal. ExileFoundry remains one
repository and one static site at `https://exilefoundry.app/`. The shipped
filter and guide pipelines are PoE 1 only.

- **Share the framework-free core, not game assumptions.** Game adapters
  supply the selected game's capabilities and rules. Validate and emit
  against those capabilities. An unsupported filter rule must fail closed:
  reject it or leave the entire rule out with a notice, never drop a condition
  to make the rule emit. Do not fall back to PoE 1 for PoE 2.
- **Keep game inputs and outputs independent.** Each game has its own data and
  registries, presets, patch facts and generated artifacts. Economy refresh
  and build verification are independent per game; one game's snapshot,
  patch facts or verification cannot stand in for the other's.
- **Ship PoE 2 filters before guides.** Filter delivery depends on its own
  data and filter validation, not on Path of Building 2 feasibility. A
  [#50](https://github.com/lordgreg/exilefoundry/issues/50) NO-GO blocks
  verified PoE 2 guides only. The guide publication contract is in
  [PLAN-BUILDS.md §4.1](./PLAN-BUILDS.md#41-poe-2-guide-verification).
- **Preserve PoE 1 compatibility.** Existing URL hashes (including legacy
  links) still resolve to PoE 1; full-build and rules-only codes still import
  with their existing meaning. Saved builds, selection-keyed My rules and
  folder-sync state (directory handles and write snapshots) remain usable and
  isolated from PoE 2. Existing filter file names keep their shape — name,
  phase and strictness, never the version — so an in-game selection survives
  releases, and files written under the earlier legacy names are still
  recognised and updated in place (see
  [docs/REBRANDING.md](./docs/REBRANDING.md)). For fixed inputs, including app
  version, format version and preset/economy data, the emitted PoE 1 filter
  bytes must not change beyond the brand lines. This does not freeze output
  across legitimate PoE 1 preset or economy changes.
- **Keep runtime local.** No client runtime network calls or automated
  requests to GGG APIs for either game, including in CI. Folder sync stays
  local; neither game requires an account.

Phase 0 records these constraints only. Adapter interfaces, routes, storage
formats and artifact paths are not decided here. The filter mechanics, data
paths, test details and roadmap below describe the PoE 1 baseline, not a PoE 2
specification.

---

## 2. Constraints that shaped the design

### 2.1 Filters cannot match mod rolls

A `.filter` block matches item properties: `BaseType`, `Class`, `Rarity`,
`ItemLevel`, `DropLevel`, `AreaLevel`, `Sockets`, `LinkedSockets`,
`SocketGroup`, `Quality`, `StackSize`, `HasExplicitMod`, `HasEnchantment`,
`Corrupted`, `Mirrored`, and influence flags. It cannot ask "does this wand have
+1 to minion gems".

Consequences:

- Archetypes select **base types, item classes and tags**, not rolled stats.
- `HasExplicitMod` needs exact internal mod names and breaks between patches.
  Use it only where verified; `keyMods` is documentation, not a rule source.
- "Minion wand" means *bases tagged `weapon_can_roll_minion_modifiers`*, not
  "wands that rolled a minion mod".
- There is no character-level condition either. Leveling stages key on
  `AreaLevel` — the area the item dropped in — and the endgame map cutoff waits
  until the area of its own tier (T11 is 78), so progression is inferred from
  the drop instead of the character sheet.

### 2.2 OAuth is frozen; sync means the filesystem

- The official API supports `POST /item-filter` with scope `account:item_filter`.
- GGG's docs: **"We are currently unable to process new applications."**
  New OAuth clients cannot be registered.
- Web apps must be **confidential clients** (server-held secret, registered
  HTTPS domain). GitHub Pages can never perform the token exchange.
- Public clients (PKCE) must redirect to `127.0.0.1`, so a hosted web app cannot
  use that route either.
- FilterBlade's sync works because its confidential client predates the freeze.
  We cannot borrow its credentials.

Therefore sync is **local folder sync**: the File System Access API writes the
PoE 1 filter straight into `Documents/My Games/Path of Exile`. OAuth upload is
out of scope under the no-GGG-API decision in §1.1.

### 2.3 poe.ninja: economy yes, builds no

- Builds/profiles API is explicitly closed to third parties (load and privacy
  reasons). The curated archetype matrix is the only lawful route.
- Reading the public builds pages by hand and summarising the top skills is
  fine; automated fetching is not. The GGG ladder alternative needs an OAuth
  client, and registration is frozen.
- Economy endpoints are a supported public surface:
  - `GET /poe1/api/economy/leagues`
  - `GET /poe1/api/economy/stash/current/currency/overview?league=&type=Currency|Fragment`
  - `GET /poe1/api/economy/stash/current/item/overview?league=&type=…`
- Rules we must follow: conditional requests (ETag), ~15 min upstream refresh,
  descriptive User-Agent with contact, no aggressive polling, proxy/cache on
  our side, no stability guarantee.
- A GitHub Actions cron is the "own backend": fetch, compute tiers, commit,
  deploy. Users never call the API.

### 2.4 Base item data

The source is the maintained RePoE export, not the frozen `brather1ng/RePoE`
repository (no pushes since 2022):

- `repoe-fork/repoe` holds the parser and schema; `repoe-fork/repoe-fork.github.io`
  holds the generated data that the extractor reads.
- The export is pinned to one commit of the data repository and recorded in
  `base-types.json`'s meta, so a run is reproducible. Bump the pin deliberately
  and review the diff.
- Exported `base_items.json` trimmed to `name`, `itemClass`, `tags`, `dropLevel`,
  `width`, `height`. Committed so builds are offline and reproducible. Refresh
  with `npm run extract:repoe` (`REPOE_REF=<commit>` overrides the pin).

The same extractor writes `known-base-types.json`, the registry of every name
the game accepts in a `BaseType` condition. Only item classes the filter
language knows (`class-map.json`) are admitted, so the export's internal
placeholder classes (`HiddenItem`, `RemovedItem`, `GhostItem`, ...) never enter
the registry and a typo still fails the build. A small reviewed supplement,
`base-types-extra.json`, covers names the export lags on. Bases the live game
has dropped or renamed (`Gauche Gloves`, `Serpent Wand`) are listed in the
reviewed `base-types-removed.json` and stripped from both the data and the
registry. Every generated filter is validated against this registry in CI, and
so is every name in the economy tiers: a tier list the registry cannot write
would make the game refuse the whole filter.

### 2.5 Versioning

Filters must be identifiable once they leave the browser, because the in-game
dropdown only shows the file name.

- `package.json` version is injected at build time as `__APP_VERSION__`
  (Vite `define`); the UI shows the same value.
- `FILTER_FORMAT_VERSION` in `src/core/filter/version.ts` tracks the emitted
  structure. Bump it when a consumer must notice a change.
- Header: `# ExileFoundry <app version> - filter format <n>` plus
  `# Presets: <preset hash>`.
- File name: `exilefoundry-<name>-<phase>-<strictness>.filter`; the version is
  deliberately **not** in the name, so the in-game selection survives releases.
  Legacy `buildpath-` and `filterpath-` names are only read, never written.
- The header is the source of truth for staleness. Directory sync reads the
  preset hash and app version of the current file and tells the user it is
  outdated; Save rewrites it (keeping a `.bak`). An automatic rewrite happens
  only from a verified per-file snapshot stored next to the directory handle:
  the builder must still hold the exact selection and My rules the file was
  written with, the file must still hash to what ExileFoundry wrote, and the
  header must read back as expected. Anything else is reported for the user to
  check and save.
- Saved builds and imported codes carry the preset hash at creation time; an
  older hash produces a refresh notice while the preview regenerates.
- Goldens pin `dev`; a separate test pins `9.9.9` to cover the header and the
  stable file name.

### 2.6 Client validation: the `BaseType` namespace

The game validates every name in every `BaseType` condition and **rejects the
whole filter** on the first unknown one. Two consequences:

- Unique item names are not base types. `BaseType "Aegis Aurora"` aborts the
  filter; filters reference `Champion Kite Shield` instead. High-value uniques
  are highlighted by base type; the rest share one generic rule.
- Currency and divination card names *are* base types, so they can be listed
  directly. poe.ninja's item overview exposes a `baseType` field for uniques,
  which the refresh script uses to turn prices into valid filter rules.

`known-base-types.json` plus the CI test is the safety net. One typo fails the
build instead of the user's filter.

### 2.7 Lessons that shaped the design

| What happened | Durable fix |
|---|---|
| OAuth registration frozen, so no account upload | Local folder sync; no automated API calls |
| poe.ninja builds API closed | Curated matrix, economy data only |
| Filter put in `steamapps/common/Path of Exile/filters` and not listed | Correct path is `Documents/My Games/Path of Exile` inside the Proton prefix |
| Dropdown looked populated but only had online filters | `OnlineFilters/` is a separate source; local files are files |
| `BaseType "Aegis Aurora"` made the client reject the entire filter | Generic unique rule + BaseType registry test |
| RePoE missing `Fracturing Orb`, `Hinekora's Lock` | Reviewed supplement merged into the registry |
| RePoE has no `int_shield` tag | Intersect broader tags with `Class` (e.g. `int_armour` + `Shields`) |
| Non-ASCII text in comments is pointless risk | Filters are ASCII-only, asserted in tests |
| Reported leaks (normal gloves, magic axe, low magic armour) | All four items were from an **online filter still selected** (`item_filter` in `production_Config.ini` pointed at `OnlineFilters/PVzj7BcL`), not ExileFoundry. Added matcher fixtures proving ExileFoundry hides them and surfaced the exact in-game name |
| Client caches the filter list after a file changes | Reopen the dropdown or restart; documented in install steps |
| "changelog" did nothing | The link used a hash route inside an app that owns the hash. The changelog is now a separate `changelog.html` Vite entry |
| Pages workflow used Node 20-era actions | Action majors kept current (`checkout@v7`, etc.) |
| A filter that parses can still be functionally wrong | In-game smoke test is part of the definition of done |

### 2.8 Verifying which filter the game is running

The dropdown mixes local files and online filters, so "the filter loaded" does
not prove the right one is selected.

- The selected local filter appears as `exilefoundry-...filter` in the in-game
  dropdown; the header, not the filename, carries the version and preset hash.
- Online filters live in `OnlineFilters/` under
  `Documents/My Games/Path of Exile` and use opaque IDs. `item_filter=<id>` in
  `production_Config.ini` identifies the active one.
- Items already on the ground may keep labels from the previously active filter
  until they are re-rendered.
- The site shows the exact in-game name next to Download; use it as the check.

### 2.9 Build selection modes

Selection is **three independent modes**, not a cascade. Tabs at the top; phase,
strictness are common below in every mode; all filter sections are always
included, and advanced rules can override or hide anything.

1. **Family (A)** — `caster`, `minion`, `bow`, `melee`, `hybrid`. No class or
   skill. The profile comes from the family preset:
   - caster — int; wand/sceptre + ES or spirit shield; ES or ES/EV armour.
   - minion — int; minion wand + minion shield; armour/ES.
   - bow — dex; bow + quiver; evasion.
   - melee — str or str/dex; one- or two-hander + shield; armour.
   - hybrid — dex/int; claw/dagger + shield; evasion/ES.
2. **Ascendancy (B)** — a flat list grouped by class. The ascendancy preset
   gains a `defaultFamily` / default loadout: Necromancer → minion, Deadeye →
   bow, Juggernaut → melee, Occultist → caster, Trickster → hybrid.
3. **Meta build (C)** — the selected league's snapshot skills grouped by family
   or by seed weight, then ascendancy. The family is derived from the skill.
   Snapshots stay manual.

The **league is chosen first**, above the mode tabs; the current league is
preselected and Standard is the fallback. It drives the meta snapshots.

Resolution:

- A: `profile(family)`.
- B: `profile(ascendancy.defaultFamily)` with the ascendancy's armour,
  attributes and exception overrides.
- C: `profile(skill.family)` with the skill's weapon/offhand overrides and the
  ascendancy's armour/attributes.

Common:

- Phase and strictness apply in every mode; sections are always included.
- File names are stable across releases:
  - `exilefoundry-family-<family>-<lev|end>-<strictness>.filter`
  - `exilefoundry-<ascendancy>-<lev|end>-<strictness>.filter`
  - `exilefoundry-<skill>-<ascendancy>-<lev|end>-<strictness>.filter`
- URL: `#mode=family|ascendancy|meta&...`.
- Old cascade links and the 12 interim links resolve to the closest mode.

Data:

- All presets are YAML under `src/presets/`, compiled to JSON at build time and
  validated with a JSON Schema. The browser never parses YAML.
- `families.yaml`, `ascendancies.yaml` (with `defaultFamily`), and
  `leagues/<league>.yaml` snapshots.
- Every snapshot declares `provenance: seed` or `provenance: captured`. Seed
  snapshots use curated skill weights and placeholder ascendancy splits; the UI
  labels them as placeholders. A manual capture flips the field to `captured`.
- Capture is **manual** from poe.ninja's public builds pages because the builds
  API is closed to third parties. Reading the pages and summarising the top
  skills is the intended escape hatch; automated fetching is not.
- Capture windows: within the first 48 hours of a league and after the first
  balance patch; monthly as a backstop. Twenty entries take roughly 15-20
  minutes.
- Skill names are validated against RePoE's `gems.json`; `meta:add` offers that
  list, so the curator selects a gem instead of typing a name. Popularity,
  classes and ascendancies remain human-curated.
- A local CLI (`npm run meta:add`) appends or edits a skill; changes land
  through a PR. A validation Action checks meta PRs, and a monthly reminder
  opens an issue.
- The selector shows "Curated seed updated \<date\>" for seed snapshots and
  labels weights as `seed weight`; captured snapshots show "Captured \<date\>"
  and measured percentages instead.

### 2.10 Advanced rules

The preset is **locked and never cloned**. Users add rules on top of it.

- **My rules first** — custom rules are evaluated before every preset rule, so a
  copied preset rule overrides it until the copy is disabled or deleted.
- **Copy, not clone** — copy one preset rule or a whole section into My rules.
  The preset stays visible and untouched.
- **Rule editor** — action, classes, base types, rarity, item level range,
  sockets, links, quality, stack size, map tier, `Continue`, comment and style.
  Rules can be enabled, reordered by drag or buttons, duplicated and deleted.
- **Always-on alerts** — quest items always show with the default alert, even
  in From Scratch hide-all. Chaos, Exalted, Divine and Mirror use the built-in
  `ShChaos`/`ShExalted`/`ShDivine`/`ShMirror` voice lines.
- **Templates** — uniques, 6-links, T15+ maps, quality gems, top currency, top
  divination cards, ilvl 80+ rares, and hide normal/magic gear. Templates the
  current preset already covers show an “In preset” badge; clicking still adds
  a copy so styling can be overridden.
- **Warnings and search** — catch-all rules that shadow later rules are flagged;
  identical rules are flagged; preset rules are searchable.
- **Item test** — paste one item to see which custom or preset rule decides it.
- **Sharing** — full-build codes carry selection + My rules; rules-only codes
  carry just My rules.
- **Saved builds** — store selection + My rules only. Presets regenerate from
  the latest data. Old whole-set clones are discarded.

### 2.11 Filter identity, filenames and folder writing

- **One identity** — the builder and the loot simulator show the exact filename
  being edited. The build name travels in the share hash, so the loot simulator
  never shows a stale filter.
- **Filename pattern** — `exilefoundry-<name>-<phase>-<strictness>.filter`. The
  version and preset hash live in the header. From Scratch collapses
  phase/strictness into `hide-all` or `show-all`.
- **Automatic name** — an empty name resolves from the selection: family id,
  ascendancy id, `<skill>-<ascendancy>`, or `custom`. A typed name is slugified
  and applies immediately.
- **Folder guidance** — the browser detects Windows, Linux/Proton or macOS and
  shows the matching folder first. The other platform stays behind a disclosure.
- **Custom folder** — a reference path field stores the location you paste; the
  native picker still grants access, and a temporary write proves read/write
  access. When the stored handle still has permission after a refresh, the
  read/write check runs automatically on load, so no manual "Test access" step
  is needed. Failures show a copyable `chmod u+w` hint on Linux or
  folder-permission steps on Windows. Browsers never expose the absolute path.
- **Download** — when a folder is connected, Download writes there first, asks
  before overwriting and falls back to a browser download.
- **Outdated notice** — on load, a stale connected filter is rewritten
  automatically when a verified snapshot proves it is the same build and the
  file is untouched; otherwise the panel reports it and Save rewrites it with
  the latest presets (keeping a `.bak`). See 2.5. Saved builds and imported
  codes with an older preset hash show a refresh notice.
- **Stale cleanup** — when the connected folder holds stale ExileFoundry
  filters, the sync panel offers a confirmed "Remove N outdated" action that
  deletes those files and their own `.bak` copies. Ownership means an
  `exilefoundry-` name, or a legacy `buildpath-`/`filterpath-` name, and a
  matching header in the leading comment block — the current brand or a legacy
  BuildPath/FilterPath one; the current file, newer or unrecognised versions,
  and a `.bak` ExileFoundry did not write are never touched, and neither are
  unrelated files.
- **Saved builds** — loading marks a build as active; its row gets `Update`,
  which overwrites name, selection and My rules. Top-level Save creates a copy.

### 2.12 Visitor feedback is GitHub reactions, baked

The site stays static and makes no runtime network calls, so a visitor vote
cannot be an on-site button that posts to a counter. Feedback is instead a
👍/👎 reaction on a per-build GitHub issue:

- One labelled issue per verified build (`guide-feedback`), created by the
  refresh script; the issue body carries a hidden build marker and a link to the
  guide.
- The `refresh-feedback.yml` Action (daily, 05:37 UTC) reads the reactions and
  commits `src/generated/feedback.json` to its `automation/refresh-feedback`
  branch; the build page only reads that file.
- Votes are **feedback, not a ranking**: they never change the catalogue order
  or the editorial ratings, and every page that shows them says so.
- Voting needs a GitHub account and is public; ExileFoundry stores nothing about
  the visitor. The panel shows the last count change, not a live total.

This is the same "GitHub Actions is the own backend" pattern as the economy
tiers, and it keeps the no-account, no-analytics promise for using the site.

---

## 3. Stack

- React 19 + Vite 8 + TypeScript 5.9, Tailwind 4
- Multi-page Vite build: catalogue (`index.html`, `builds.html`), guide
  (`build.html`), builder (`filter.html`), changelog (`changelog.html`), loot
  simulator (`demo.html`) and behaviour audit (`filter-audit.html`)
- YAML presets compiled to JSON by a build script; JSON Schema validation with
  Ajv. No YAML parser in the browser.
- Vitest for unit and golden-file tests
- GitHub Pages via Actions at `https://exilefoundry.app/` (base `/`)
- No router: wizard state lives in the URL hash (shareable links for free)
- No secrets in the client, ever

---

## 4. Layout

```
src/
  core/                  no React imports
    archetypes/
      types.ts           Archetype and SlotSpec
      validate.ts        runtime validation
      data/matrix.ts     legacy twelve curated builds (old links + goldens)
      index.ts           registry
    rules/               custom rules, keys, templates, coverage, share codes
    filter/
      types.ts           rule model, styles
      presets.ts         leveling/endgame x strictness
      emit.ts            deterministic .filter serializer
      validate.ts        syntax validator
      version.ts         filter format version
      generate.ts        config -> filter text
      junk.ts            hides for irrelevant gear
      name.ts            file name and slug
      themes.ts          color themes
      classes.ts         RePoE item class -> filter Class
      rules/             gear, currency, gems, maps, uniques, league
      __golden__/        representative generated filters
    data/
      base-types.json    generated, committed
      known-base-types.json  every valid BaseType, generated
      known-classes.json     every valid Class, generated
      class-map.json         RePoE item class -> filter Class (reviewed)
      equipment-classes.json gear, flasks and jewels the slots resolve from (reviewed)
      base-types-extra.json  reviewed supplement for RePoE gaps
      base-types-removed.json  reviewed removals for dropped/renamed bases
      resolve.ts         slot spec -> base types
    preview/
      match.ts           first-match evaluation, Continue support
      samples.ts         reported leaks + representative drops
    audit/
      cases.ts           labelled drop catalog (one or more per category)
      report.ts          selection x case matrix + rule provenance
    demo/
      parse-item.ts      parses pasted in-game item text
    share/
      codec.ts           share-code encode and decode
  meta/                  accessors over the compiled presets
    ascendancies.ts      lookup and rank helpers
    families.ts          lookup helpers
    resolve.ts           selection -> BuildProfile
    types.ts             Family, Skill, Ascendancy, BuildSelection
    skill-names.json     gem-name catalog from RePoE
    skill-names-extra.json  reviewed supplement for translated gem names
  presets/               YAML sources
    families.yaml
    ascendancies.yaml
    ascendancies.expected.ts  reviewed ladder registry (id/name/class)
    economy-overrides.yaml
    leagues/             per-league skill snapshots
    schema/              JSON Schema for the YAML
  generated/             compiled presets + economy, committed
  sync/                  download | clipboard | fileSystem
    handles.ts           IndexedDB storage for directory handles
    fileSystem.ts        pick, list, read, write
    platform.ts          OS detection and folder hints
  ui/                    wizard, loot simulator, URL state
    Changelog.tsx        release history page
    TestsPage.tsx        behaviour audit page (filter-audit.html)
    Wizard.tsx           builder shell
    demo/                loot simulator
    rules/               locked pane and rule editor
    presets/             saved-build storage
    save/                folder connect and save panel
  changelog.ts           release and commit data for the site
scripts/
  build-presets.mjs      YAML -> JSON + schema validation
  extract-repoe.mjs
  meta-add.mjs           manual league snapshot editor
  refresh-economy.mjs
```

Unit tests sit next to the code (`*.test.ts`).

### Data model

`Archetype` (see `src/core/archetypes/types.ts`):

```jsonc
{
  "id": "necro-minions",
  "name": "Necromancer Minions",
  "class": "Witch",
  "ascendancy": "Necromancer",
  "summary": "…",
  "leveling": true,
  "verifiedFor": "Covens",
  "slots": {
    "weapon": {
      "itemClasses": ["Wand"],
      "tags": ["weapon_can_roll_minion_modifiers"]
    },
    "offhand": {
      "itemClasses": ["Shield"],
      "tags": ["focus_can_roll_minion_modifiers"]
    },
    "body": {
      "itemClasses": ["Body Armour"],
      "tags": ["int_armour"],
      "defence": ["armour", "energy-shield"]
    }
  },
  "attributes": ["int"],
  "keyMods": ["+1 to Level of all Minion Skill Gems"],
  "skills": ["Summon Skeletons", "Raise Zombie", "Raise Spectre"]
}
```

Every slot must resolve to real bases through `bases`, `tags` or `itemClasses`.
A resolution test runs against `base-types.json`, so a tag typo fails CI instead
of producing an empty rule.

`economy.json`:

```jsonc
{
  "league": { "id": "covens", "name": "Covens" },
  "fetchedAt": "2026-11-21T06:00:00Z",
  "source": "poe.ninja",
  "tiers": {
    "currency": { "Divine Orb": 1, "Chaos Orb": 2 },
    "uniqueBase": { "Leather Belt": 1, "Heavy Belt": 1 }
  }
}
```

Unique prices arrive keyed by unique name, but filter rules need the **base
type**. The refresh script maps each unique to poe.ninja's `baseType` field and
tiers the base types; unique names remain UI labels only.

`src/presets/economy-overrides.yaml` maps a base type (or currency/card name)
to a forced tier and always wins over the fetched value.

---

## 5. Testing

- Unit: archetype validation, tag resolution against base data, tiering, emit
- Version: header pinned at `9.9.9`; stable file name asserted; preset hash parsed
- BaseType registry: every name in every generated filter must exist in
  `known-base-types.json`; unique item names are explicitly rejected
- Golden: full filter output per archetype/preset, diffed as text
- Syntax: a small parser that checks every block's conditions and actions
- Preview matcher: first-match-wins, `Continue`, and hidden gear
- Meta: schema, league/family filtering, profile resolution, compatibility adapter
- Presets: YAML compilation, JSON Schema validity, mode resolution, default
  loadouts, legacy links
- Preset audit: every family, ascendancy and meta build across all
  phase/strictness combinations is checked for unused-class, wrong-base and
  4-link gear leaks
- Custom rules: custom-first ordering, share-code compression, scratch base,
  templates
- Sync: mock directory handle; permission, backup, overwrite and no-delete paths
- Economy: refresh script run against fixture JSON, schema failure path tested
- Ascendancy registry: `ascendancies.yaml` matches the reviewed expected list
  (id/name/class); every `defaultFamily` is a real family; every
  `defenceTags`/`shieldTags`/`jewelTag` resolves to at least one base
- Behaviour audit: every selection x case matrix has an assertion, not just a
  fixture replay (see 5.1)
- CI runs `npm test` before every build

### 5.1 Behaviour audit

The `BaseType` and golden tests prove a filter *parses* and stays
byte-stable. They do not prove the preset *decides correctly* for every kind
of drop. The behaviour audit runs the real matcher (`evaluateRules`) over a
structured case catalog for **every** selection at every phase and strictness,
and turns the outcome into a report a human can read. It answers three
questions.

1. **Are the ascendancies correct?** The ladder list is hand-maintained and
   has no RePoE source. Mirror the `BaseType` pattern: a reviewed
   `src/presets/ascendancies.expected.ts` (id, name, class) is the source of
   truth, and a test asserts `ascendancies.yaml` matches it exactly. New or
   removed league ascendancies then fail the build until the expected list is
   reviewed, instead of silently shipping a wrong class or family.
2. **Do the predefined rules cover every kind of drop?** A
   `src/core/audit/cases.ts` catalog with one or more labelled cases per
   category: scrolls, orbs per tier, fragments, divination cards, maps across
   tiers, normal/magic/rare gear per class and slot base, flasks, gems
   (quality 0 and 20), jewels, uniques, quest items, plus the four reported
   leaks. Each case records the expected outcome per strictness, so the audit
   asserts intent rather than only replaying fixtures.
3. **Show or hide, and where does it come from?** The matrix becomes a report:
   rows are presets (`family:*`, `ascendancy:*`, `meta:*`), columns are cases.
   Each cell is shown/hidden **plus provenance** — the deciding rule's
   `section`, `id`, `comment` and its 1-based line range in the emitted
   `.filter`. "Shown by default (no rule matched)" is a distinct state from
   "shown by rule", so the visibility default can never mask a real decision.

Mechanism — one source of truth:

- `src/core/audit/report.ts` builds a serialisable report from `compileFilter`
  + `evaluateRules`. Framework-free, no network, deterministic order.
- The tests are the gate; the report is the data. `coverage-audit.test.ts`
  keeps its invariants, `src/core/audit/report.test.ts` asserts the catalog has
  an expected outcome for every case, and `src/core/audit/golden.test.ts` diffs
  the behaviour golden.
- `filter-audit.html` (a fourth Vite entry, like `changelog.html`) renders the same
  report. Presets collapse by default; each cell names the rule and the
  emitted line, so a screenshot in a bug report points straight at the source.
  The page header carries the app version and preset hash, tying a report to
  one release.
- A **behaviour golden** (`__golden__/audit-summary`) pins the compact
  `selection -> case -> shown|hidden + rule id` summary, so an unintended rule
  reorder appears as a reviewable diff instead of a silent behaviour change.
  Regenerate it with `AUDIT_WRITE=1 npm test` once a diff is confirmed correct;
  the committed golden is what the suite diffs against.

Deployment: generate the report at build time and deploy it as part of the
Pages site. It is a view over `src/core`, so it stays offline
and always matches the deployed version, and a cell can be deep-linked from an
issue. The same generator also runs in the required `ci.yml` workflow (`Core validation`
job) and uploads `filter-audit.html` as an artifact, so a pre-merge report exists
without a second site. Only the behaviour golden is
committed; the full report is not (too noisy).

---

## 6. Conventions

- `src/core` must not import React
- Emit output is deterministic: stable section and rule order, LF line endings
- Filters are ASCII-only
- Never use a unique item name in a `BaseType` condition
- No network in the browser
- No secrets, no analytics
- Conventional Commits
- On every release: bump `package.json`, add the release to
  `src/changelog.ts` and `CHANGELOG.md`, merge to `master` by promotion PR, then
  push an owner-authorized `v<version>` tag; the tag triggers the release and
  the production deploy.
- The poe.ninja skill snapshot is captured by hand with `meta:add`; never scrape
  the builds API
- Meta changes land by PR; the `Required validation` check must pass
- Presets are YAML sources; compiled JSON is committed and validated
- The behaviour audit page renders the same `src/core` report the tests assert;
  its data is never hand-written
- My rules are keyed by selection; presets always regenerate from the latest
  preset version
- Preserve PoE 1 links, codes, storage and filter output as specified in §1.1
- Every archetype carries `verifiedFor`; bump it when checked against a league
- Disclaimer stays visible: *"This product isn't affiliated with or endorsed by
  Grinding Gear Games in any way."*

---

## 7. Risks

| Risk | Mitigation |
|---|---|
| Matrix goes stale each league | `verifiedFor` + changelog + checklist per league |
| Meta snapshot misses a new meta skill | `capturedAt`, family-only fallback, manual refresh each league |
| Manual meta edits drift or break the schema | `meta:add` CLI, schema test in `ci.yml` |
| League snapshots accumulate with old schemas | migration test and a schema version field per snapshot |
| Skill → class/ascendancy mapping is wrong | resolver tests; UI only offers allowed classes |
| Old share links break after the selection rewrite | compatibility adapter and a migration test |
| Share code grows too large | compress, cap the URL, fall back to file export |
| Custom rules shadow preset rules unexpectedly | custom-first notice, catch-all warning, per-rule copy |
| YAML preset and runtime data drift | compile at build time, commit generated JSON, schema test |
| `DEX item` means something different to the user | show the resolved base count and examples before applying |
| Rule order changes silently | explicit order in the editor, `Continue` tests, golden filters, behaviour golden |
| Ascendancy list drifts from the game | reviewed `ascendancies.expected.ts` + registry test, `verifiedFor` per league |
| Audit passes but a category is untested | cases catalog requires an expected outcome per category |
| `HasExplicitMod` breaks between patches | prefer tags/classes; review before use |
| Unknown `BaseType` aborts the whole filter | `known-base-types.json` + CI test + reviewed supplement/removal files |
| Filter placed in a folder the game does not scan | Install docs with the Proton path; folder picker |
| Online filters mistaken for local files | Docs call out `OnlineFilters/`; the site shows the exact in-game name |
| A different filter stays selected and looks like a leak | Verify section 2.8; matcher fixtures prove ExileFoundry's behaviour |
| poe.ninja schema drift | schema validation, keep-last-good, PR review |
| Actions schedule delayed or disabled after inactivity | `workflow_dispatch`; economy drift only affects tiering |
| Chromium-only folder sync | download fallback everywhere |
| Stored directory handle loses permission | explicit re-request flow, no silent writes |
| Flatpak browser cannot see the Proton prefix | manual download fallback, documented |
| Versioned files accumulate in the filters folder | sync flags stale versions and writes `.bak`; removal is a deliberate, confirmed user action over listed ExileFoundry files only |
| RePoE dataset changes | commit output, pin `REPOE_REF`, diff in review |
| GGG policy changes | static, non-commercial, disclaimer, no internal endpoints |

---

## 8. Open items

### Remaining delivery order (#282)

Owner-approved order, recorded 2026-12-05. Delivery mechanics come from the
[permanent delivery policy (#282)](./AGENTS.md#permanent-delivery-policy-282-2026-12-05) in
AGENTS.md: feature branch → green PR → owner merge into `develop` → automatic
Cloudflare DEV deploy → owner acceptance on `https://dev.exilefoundry.app` →
authorized promotion PR to `master` → owner-authorized `v*` tag → production
GitHub Pages deploy and GitHub Release. `#282` delivers that infrastructure and
policy only; it does **not** implement any feature ticket listed here.

| Phase | Tickets | Theme |
|---|---|---|
| **Phase 0** | #282 | CI/CD, environments and delivery policy (this work) |
| **Window 1** | #275, #272, #273, #281, #279, #135, #112, #122 | Assets and guide experience |
| **Window 2** | #280 (including #278), then #259 | Filter website optimisation |
| **Window 3** | #69, #67, #267, #74 | Game data, essential correctness and the Spark reference guide |
| **After Spark acceptance** | #229, then #258 | Existing PoE 1 guide migration, then approved PoE 2 catalogue expansion |

Windows are ordered, not exclusive: an asset ticket may land while a filter
ticket is in review, but a window does not start by skipping the one before it
without owner authorization. #258 (PoE 2 catalogue expansion) starts only after
the owner accepts the Spark reference implementation, and #229 (PoE 1 guide
migration) keeps stable IDs and links for existing guides.

Unchanged by this order: the Build Generation v3 policy, the approved catalogue
candidates in PLAN-BUILDS.md, the pinned patches (PoE 2 0.5.0 / PoB2 v0.23.1),
the asset licensing restrictions in [docs/ASSET-LICENSING.md](./docs/ASSET-LICENSING.md),
and the rule that publication requires explicit owner authorization.

### Data capture (highest priority)

- Real poe.ninja builds capture is **blocked**: the builds API is closed. The
  Covens and Standard snapshots are `provenance: seed`, so the UI labels their
  weights and ascendancy splits as curated placeholders. The Covens seed now
  carries the current ascendancies and the named skills; replace the weights
  when a lawful capture source is available.

### PoE 1 improvement roadmap

Reviewed by a three-model council (Claude Opus 5.5, GPT-6.2 Sol, Gemini 4
Neon), passed in round 3 (best scores 8, 8, 9). Each item is one Conventional
Commit; a behaviour change lands with its assertions and reviewed golden diff
in the same commit. Guiding rule: **sanitising never widens a rule** - a rule
that cannot be emitted safely is disabled with a notice, never written with a
condition removed or a name altered.

**Phase 0 - hotfix (done, 0.33.1 and 0.33.2).** CI on every PR with a
generated-data drift check; folder sync only touches files ExileFoundry wrote;
automatic folder writes paused; empty or all-unknown list conditions are
skipped instead of becoming catch-alls; custom rules validated fail-closed in
`compileFilter`; MinimapIcon/PlayEffect colours per GGG; loot simulator links
open Advanced rules and map the rule index correctly (`core/rules/focus.ts`).

**Phase 1 - exact matching and safe sync (0.34.0, code done; release waits on
the in-game smoke test).**

- Registries: reviewed `known-classes.json` (the game rejects unknown classes
  too) and an emit-safe name set; one all-selections test helper covering every
  skill x ascendancy pair and both scratch starts. **Done.**
- Parse-back test: emitted text, parsed by `validate.ts`, must equal
  `compiled.rules` field by field for all selections and hostile custom rules.
  **Done.**
- Emit `Class ==` / `BaseType ==`. Without `==` the game matches substrings:
  `Hide BaseType "Gold"` hides unique Gold Flask, Golden Mask and Gold Ring;
  card hides `"Hope"`, `"Hubris"`, `"Death"` hide Mortal Hope, Hubris Circlet,
  Death Bow; `"Ring"` gives every unique ring the S-tier alert. `HasExplicitMod
  "Veil"` stays a contains-match. Legacy partial classes expand to every
  containing registry class with a notice; registered terms narrow (`Daggers`
  no longer matches `Rune Daggers`) and are flagged. Bump
  `FILTER_FORMAT_VERSION`. **Done (format 2)**; the gate below is open.
- Structural `sanitizeRule` on decode and storage read: coerce, never throw,
  never drop a condition; bounded decompression; v1 codes keep working. **Done.**
- Re-enable automatic folder writes from a verified per-file snapshot
  (selection, the exact My rules written, text hash) stored next to the
  directory handle: current file only, header must round-trip, skipped in
  import sessions; ask before an import replaces existing My rules. **Done.**
- Preview parity: currency, gems and cards count as `Rarity Normal`; missing
  sockets/links/quality are 0 and stack size 1 (done). `Continue` keeps earlier
  style still needs the in-game check before it is modelled.

**Release gate for 0.34.0 - passed.** Exact matching and format 2 are the first
change the game can reject outright, so 0.34.0 shipped behind an in-game smoke
test. ExileFoundry's maintainer has run the current filter in game with no
issues, which settles the whole-filter-rejection risk: the client accepts
`Class ==` and `BaseType ==`. The narrower spot checks (`Class == "Viscera"`
styling and a `Hide BaseType == "Gold"` rule leaving Gold Flask, Golden Mask and
Gold Ring alone) were not reported separately; they are the checks to reach for
if a substring regression is ever suspected.

**Phase 2 - base data source (0.35.0). Done.** `extract:repoe` now reads the
maintained `repoe-fork` export pinned to a commit of
`repoe-fork/repoe-fork.github.io` (export 3.30.0.4.3) instead of the frozen
`brather1ng/RePoE`, whose `REPOE_REF=3.27.0` 404s. Selection moved from RePoE
domains to the reviewed equipment classes, and the registry admits only item
classes the filter language knows, so placeholder classes stay out. All 18
previously missing economy names (Reliquary Keys, Valdo's Puzzle Box, Zorath's
Eyes) are in the registry; the golden diff is 64 newly admitted bases and no
removals; the behaviour summary did not change. Every economy tier name is now
asserted against the registry.

**Phase 3 - preset coverage (0.36.0). Done.**

- Show Empower/Enlighten/Enhance before the gem quality cutoff. **Done.**
- Show Large/Medium/Small Cluster Jewels at every rarity (hidden in every build
  today); abyss jewels per family (open question). **Done:** caster Hypnotic,
  minion Ghastly, melee Murderous, bow and hybrid Searching, at every rarity.
- Unique maps: early `Show Class == "Maps" Rarity Unique` with unique style;
  the theme honours `styleKind`. **Done**; the fragment repaint stays open.
- Levelling 4-links: highlight Normal/Magic, keep below-floor rares, keep the
  build's base targeting, exclude uniques. **Done.**
- Never hide 6-links: loud gear rule for non-uniques; unique 6-links after the
  top-tier unique Shows, before the low-tier Hide. **Done.**
- Economy overrides applied offline (`economy.json` stays raw, overrides
  compiled into `presets.json`, category membership checked) and reviewed
  floors for per-unit stackables, Stacked Deck and endgame fragments. **Done.**
- Leveling gems gate on `AreaLevel` if gems carry no `ItemLevel` (verify).
  **Not needed:** dropped gems carry an item level, so the gate stays on
  `ItemLevel`.
- Register the veiled category in the audit catalog. **Already done** with the
  0.32.0 veiled rules.

**Phase 4 - builder bugs (0.37.0). Done.** Typing spaces/commas in rule
conditions (draft list fields); Item test in emitted order
(`core/rules/order.ts`); From Scratch message reads its own base rule; veiled
rules excluded from overlap warnings and mod rules compare by containment;
`hasExplicitMod` counts as a condition in the editor helpers; `coverage.ts`
maps base types to plural filter classes; themes keep colours a custom rule sets
itself; a warnings badge shows while the generated filter is collapsed; the name
field commits on blur instead of regenerating per keystroke; storage failures
are reported and a render error shows a boundary instead of a blank page;
folder listings read only the header; magic items and thousands separators
parse; audit deep links decode.

**Phase 5 - data pipeline and CI (0.38.0). Done.** The economy refresh identifies
itself with the package version, uses a 15 s timeout with two retries, and
caches the ETag and last body per endpoint in `.cache/economy`, persisted by
`actions/cache`. Responses are validated before anything is computed, so a bad
payload leaves the committed snapshot (the last good one) untouched. Tier keys
are sorted and the file is only written when a tier moved, so a quiet day
produces no diff. Results go to one rolling PR (`automation/refresh-economy`) that is
force-updated instead of spawning a daily PR. `meta:add` keeps fields it is not
told to change, the audit artifact uploads the whole build so it runs, and a
test holds `CHANGELOG.md` and `src/changelog.ts` together from 0.20.0 on. Since
the compiled preset hash includes the economy snapshot, an economy-only deploy
flags every connected filter as preset-stale, which is what the sync panel
already reports.

**Phase 6 - polish (0.39.0). Done.** The loot-simulator background went from a
2 MB truecolour PNG to a 574 KB 128-colour palette (RMSE 1.3%) on both the
simulator and the builder preview. `filter-audit.html` is `noindex`, the build-code,
build-name and audit-filter inputs carry aria-labels, and a test walks `src/core`
and fails on any React import. The README now matches the app: status, features,
layout with the four Vite entries, the verified-snapshot rule instead of the
removed reference path field, and the release steps.

**Backlog.** Full accessibility pass, simulator list view for mobile, split
`Wizard.tsx` and `AdvancedRules.tsx`, start-screen import, live My rules sync to
the simulator, strictness diff, build export file, GemLevel/transfigured
fields, PWA. **Cut:** a separate share link (single build code since 0.27),
base-type `<datalist>`, style-editor and rule-model expansion (drifts toward a
general editor), "create rule from item" in Item test (the simulator has it).

### Product decisions

All previously open product decisions are settled:

- `standard.yaml` stays as the Standard fallback snapshot. It is an older,
  smaller subset of the Covens seed (20 skills against 30); refreshing it is
  routine capture work, not a code question.
- The `defaultFamily` guesses are accepted: Warden → bow (a Ranger ascendancy),
  Luminary and Reliquarian → caster (Scion has no inherent profile). The field
  itself is required: ascendancy mode builds its whole gear profile from it.
- The Scion ladder (Ascendant, Luminary, Reliquarian) is confirmed correct for
  the target league and stays pinned in `ascendancies.expected.ts`.
- `==` for every `Class` and `BaseType`: done in 0.34.0, confirmed in game.
- Base data from the maintained RePoE fork pinned by SHA: done in 0.35.0.
- Non-ASCII base names are dropped from emission, never transliterated: done.
- Levelling keeps hiding white gear, and mana flasks now get the same slot
  treatment as life flasks while levelling (0.40.0). Endgame still hides them.
- Bulk removal of outdated filters lists every file in the confirmation: done
  in 0.33.2.
- Abyss jewels per family: caster Hypnotic, minion Ghastly, melee Murderous,
  bow and hybrid Searching: done in 0.36.0.
- Regular jewels are class-wide at rare: the universal mods (life, resistances)
  are not limited to the build's attribute colour, so every rare jewel base is
  worth identifying at every strictness. Label size follows item level (86+,
  75-85, below 75). Magic and normal jewels keep the build's attribute base
  and the preset floors.
- Eldritch Embers and Ichors always show, whatever the economy tier: they are
  the entry point to eldritch implicits. Embers use an orange diamond, ichors a
  cyan diamond, and neither gets an alert.
- Tier 16 maps use the largest label (45 is the game's maximum) and a red star;
  rare tier 16 and Nightmare Maps also get a red beam. Nightmare Maps have no
  MapTier, so they need an explicit BaseType rule before the cutoff.
- Mirror and Divine get dedicated labels: Mirror is white on deep pink with a
  pink border and beam; Divine is near-black on bright gold with a yellow beam.
  The rest of tier 1 uses a darker gold fill so every orb stays readable without
  competing with the two signature drops.

### Manual validation

- **Done:** the current filter has been used in game with no issues, which
  covers the in-game smoke test above.
- **Done:** the economy workflow was dispatched by hand and opened a PR.
- Verify the Windows filter path (`Documents/My Games/Path of Exile`) in the
  installed build, not just Proton.
- Run directory sync in Chromium: pick, remember, permission re-request,
  overwrite confirmation, `.bak` and stale badges, the outdated-file notice and
  Save, and "Remove N outdated" with a foreign filter and a foreign `.bak` in
  the folder (both must stay).
- Import a build code holding a malformed or unknown-base rule: the editor
  names it and the filter leaves it out.
- In-game levelling necromancer run: turn any mismatch into a matcher fixture
  and a labelled audit case.
- Check loot simulator Ctrl+V capture, hover tooltip, Randomize and mobile.
- Copy a build code, reload, and Import code it back on the same and a different selection.
- Save a build with custom rules; confirm presets regenerate while My rules persist.
- Confirm the unsaved-changes prompt on refresh after editing.

### Links

- Builder: https://exilefoundry.app/filter.html
- Loot simulator: https://exilefoundry.app/demo.html
- Changelog: https://exilefoundry.app/changelog.html
