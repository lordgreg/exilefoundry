# AGENTS.md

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

- Exactly three ROOT phases in both games: Leveling / Campaign, Maps, Endgame. ROOTs organize navigation, not artificial measured checkpoints. Each contains meaningful playable substeps; at least five total excluding ROOTs, normally 8–12 where useful. No padding to reach a count. Include a measured level-100 final min-max / best-in-slot setup using the legal point budget; distinguish aspirational gear from starter requirements. Level 100 is required, but does not prove global optimality or automatic item/trial acquisition.
- Create substeps for meaningful skill unlocks/swaps, build-enabling ascendancy or equipment, core mapping setup, defensive transitions, major upgrades and endgame optimization. Use patch-supported level or acquisition conditions; do not imply trade-dependent items unlock automatically at a level.
- Each playable substep is a complete character snapshot: tree, ascendancy, skills/supports, equipment, requirements, PoB/PoB2 configuration and measured damage/life/relevant defenses, transition rationale and prioritized next actions. Keep measured checkpoints distinct from player-facing steps; no arbitrary performance thresholds.
- Passive tree progression is the primary guide feature. Every substep displays its complete tree and the ordered legal allocation delta from the previous step, including refunds/reallocations, keystones/masteries and weapon-set points where applicable. Explain unchanged trees explicitly. Validate connected intermediate allocations, point budgets, actual requirements and ascendancy major-notable-per-two-point award. Use meaningful node names and distinguish previous/new/refunded allocations visually; preserve existing markers, tooltips, legends, zoom, viewport and scroll. Compare useful alternative paths in PoB at equivalent budgets and configurations, considering leveling smoothness and respec costs.
- Inspect and reuse existing notes types, authoring, rendering, formatting and PoB export behavior before changing them. Preserve step-level transition notes and contextual component notes; migrate former gate advice into prioritized What to work on next guidance. Avoid duplicated notes or a parallel notes framework. Preserve full-journey PoB export behavior where supported.
- Inspect existing point-by-point controls first; reuse or minimally extend them if useful for following ordered allocations. Do not build a second tree renderer or make a new interactive control a prerequisite for guide delivery.
- Use Spark as the first v3 reference implementation, with desktop/mobile review by the owner before expanding the catalogue. Migrate existing PoE1 guides with stable IDs/links where feasible. Test three-phase navigation, minimum meaningful steps, selected-step synchronization, notes preservation, ordered tree transitions, unchanged trees, respecs, viewport persistence and exact PoB evidence. No automatic publication.




## Reset v2 — current PoE 2 delivery policy (2026-12-04)

This section is historical and is superseded for both games by Build Generation v3 above. Do not retain PoE 1 calibrated floors or PoE 2 gate, acquisition, or GO/FIX/STOP requirements as active policy.

- KISS: reuse existing shared UI, game adapters, extractors, workflows, schemas and validators. Implement the smallest complete slice tied to its issue. Do not create a separate skill-document validator or speculative framework.
- Remaining work: #71 shared website/navigation, #69 game data/lifecycle, #70 generator/reviewer, #67 essential correctness, #74 one complete first guide; #112 permitted assets, #122 asset UI, #135 tree visuals/performance. Website/filter work need not wait for guide publication.
- Pin PoE 2 to 0.5.0 / PoB2 v0.23.1 until explicit new patch approval and validation. Spark is a local development fixture, never automatically promoted.
- Use meaningful progression steps and transition instructions, stable IDs, exact PoB inputs/measurements, realistic level, gear, gem/support, attributes, Spirit, tree connectivity, ordinary/ascendancy/weapon-set/quest points and respec evidence. Unknown acquisition details are labeled with practical alternatives; demonstrably illegal configurations remain invalid. Never invent metrics or availability.
- Review independently once for concrete correctness findings, optimization suggestions, practical progression, and editorial ratings with evidence and uncertainty. Fix material errors and remeasure affected configurations. Keep ratings separate from measured facts.
- Reuse existing workflows: daily economy, weekly facts/assets/tree, manual patch dispatch and relevant PR checks. Fail safely, preserve prior good data, separate games, deterministic scratch outputs and independent stale delisting.
- Use only source-specific permitted assets; retain licensing gate and provenance. No game resource extraction or competitor scraping.
- Optional orchestration: only when genuinely useful, split independent tasks with clear file ownership, one integrator and one verification pass. Do not duplicate work or spawn review loops.


Onboarding for agents working in this repository. Read this first, then
[PLAN.md](./PLAN.md) for the design rationale and constraints, and
[CHANGELOG.md](./CHANGELOG.md) for release history.

## GitHub issue and Project status synchronization

GitHub issues and the [Exile Foundry Project](https://github.com/users/lordgreg/projects/5) are the shared work tracker for every agent and development window.

- Before starting or resuming work, read the live issue, associated PRs, Project membership and Status. Confirm scope, owner, dependencies and acceptance criteria; reuse existing tickets and worktrees. Do not duplicate tickets or overwrite another window's work.
- Keep the existing Project item synchronized at material milestones (start, handoff, review readiness, owner feedback, deferral and completion). Use the actual Project Status values:
  - **Backlog** — deferred or not yet scheduled; **Ready** — approved and actionable, not started.
  - **In progress** — active implementation, unresolved acceptance findings, partial delivery or a draft PR still being corrected.
  - **In review** — the scoped implementation and required verification are complete and explicitly handed to the owner for acceptance. Return to In progress when material feedback requires fixes.
  - **Done** — issue acceptance criteria are met, required owner acceptance and authorized merge/release (where applicable) are recorded, and the issue is closed as completed. Preserve historical dispositions of already closed tickets.
- A draft PR, passing CI, partial implementation or local demo is not completion. Keep deferred work in Backlog; keep blocked active work open with the specific blocker and next action. Do not infer acceptance, close issues, merge, promote drafts, publish or release without the required owner authorization.
- Use non-closing references (`Refs #123`) in implementation PRs until closure is authorized; document changed scope, evidence and remaining blockers in the existing issue/PR. Do not use closing keywords for partial work. Preserve completed history, parent links, priorities and existing labels unless an approved scope change requires otherwise.
- Before each material status report, recheck GitHub and the Project, apply only justified updates to the agent's owned issues, and verify the resulting membership and Status. Coordinate shared ownership explicitly; a handoff is not a closure. Report issue/PR links, current status, exact revision, validation and remaining blockers. If Project access is unavailable, report the intended transition and access blocker rather than claiming synchronization.
- KISS: use existing GitHub/Project tools (for example `gh issue view`, `gh pr view`, and `gh project item-list` / `gh project item-edit` with verified IDs and permissions). No new tracker, automation, duplicate status log or repeated review cycle is required.

## What this is

ExileFoundry ships **verified Path of Exile 1 guides and build-specific loot
filters**. The user can pick an archetype, phase and strictness and download a
valid `.filter` without using a guide.

- Filters are generated client-side; no account or runtime network calls.
- Static site on GitHub Pages at `https://exilefoundry.app/` (base `/`).
- Positioning, non-goals and the "why" behind every constraint live in
  [PLAN.md](./PLAN.md). Do not re-litigate recorded decisions.

### Approved multi-game direction

The [Phase 0 decision](./PLAN.md#11-multi-game-architecture-decision) is
approved, not implemented. The commands, layout and game-specific conventions
below still apply to PoE 1.

- Keep one repository and site. Share the framework-free core; use game
  adapters and capabilities to validate and emit. Reject unsupported rules
  or omit them whole with a notice. Never widen a rule or fall back to PoE 1
  when handling PoE 2.
- Keep each game's data, patch facts and generated artifacts separate. Run
  economy refresh and build verification independently for each game. No
  GGG API automation, including in CI.
- Preserve PoE 1 URL hashes, both share-code types, saved builds, My rules,
  directory handles and write snapshots, filter filenames and emitted bytes
  for fixed inputs. PoE 2 must not read or overwrite PoE 1's local state as
  its own.
- Deliver filters first. A PoB2 feasibility NO-GO blocks verified PoE 2
  guides only. Follow
  [PLAN-BUILDS.md §4.1](./PLAN-BUILDS.md#41-poe-2-guide-verification) for
  reproducibility and [docs/RATINGS.md](./docs/RATINGS.md) for the separation
  of gate validation, checkpoint grade and editorial ratings.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173/
npm test           # presets:build + builds:build + vitest
npm run build      # presets:build + builds:build + tsc -b + vite build
npm run typecheck  # tsc -b
```

Data scripts (only needed when touching generated data):

```bash
npm run presets:build    # YAML -> src/generated/presets.json, schema-validated
npm run extract:repoe    # refresh base data and registries from the RePoE export
REPOE_REF=<commit> npm run extract:repoe   # override the pinned export commit
npm run economy:refresh  # poe.ninja economy tiers
npm run meta:add         # append/edit a league snapshot skill (manual capture)
```

Build pipeline (measurement needs a pinned PoB checkout at `.cache/pob/src`
and LuaJIT + `lua-utf8`; `npm test` compiles builds but does not run PoB):

```bash
npm run builds:build      # validate src/builds/*.yaml -> src/generated/builds/
npm run builds:patch-facts # content hashes of the pinned tree and gem data
npm run builds:sign -- --build <id> --section summary --by "name"
npm run builds:verify     # measure exact checkpoints and validate technical correctness
npm run builds:verify:pool  # same, one seed per child process (BUILD_WORKERS or --workers=N)
npm run builds:publish-pobs # release only: create pobb.in pastes and link map
npm run builds:check      # every published code loads in PoB with the same counts
npm run builds:check:poe2 # read-only PoB2 code/report consistency check
npm run builds:check:pool # same, one build per child process
npm run builds:build:poe2       # compile PoE 2 seeds against its own patch facts
npm run builds:verify:poe2      # verify PoE 2 checkpoints with pinned PoB2
npm run builds:patch-facts:poe2 # refresh pinned PoE 2 tree/gem hashes
```

The PoE 2 `check` operation compares code round-trips with authored checkpoint
allocations, weapon sets, metrics and measurement evidence. The report's top-level
`inputSha256` binds the exact verification-input JSON bytes; checkpoint
`inputSha256` values continue to identify the PoB input XML. It does not
promote artifacts, sign, publish or verify gameplay.

The shared `builds:*` lifecycle dispatcher defaults to PoE 1 and accepts
`--game=poe2` for operations implemented by the PoE 2 pipeline. Unsupported
PoE 2 operations fail explicitly instead of running the PoE 1 command.

Each oracle call costs ~1.9 s cold, of which ~1.6 s is PoB booting, so the
oracle stays warm: `runOracle` keeps one LuaJIT process per Node process
(`pob/verify.lua` server mode, one request line per measurement) and `dofile`s
the measurement body per request, resetting everything it computes. `ORACLE=spawn`
restores the cold per-call process for debugging.

A seed is an independent measurement, so the `:pool` variants run one seed per
child process (default `min(8, cores-1)` workers, ~330 MB each; `--workers=N` or
`BUILD_WORKERS` to override) and merge the shards back in report order. A seed's own
evaluation order is untouched, so the committed reports are byte-identical to a
serial run.

`src/generated/builds` has one writer at a time: every pipeline script takes
`.cache/builds/pipeline.lock` (a pid file), and a second run stops with the
holder's name instead of silently overwriting its output. A pooled run holds the
lock once for all its children; a lock left by a killed run is taken over.

`validate-builds.yml` runs the offline chain in CI; `builds:build` is also chained into
`npm test` and `npm run build`, so committed build JSON can never go stale.

`npm test` and `npm run build` both run `presets:build` first, so the compiled
presets are always fresh before tests or a build.

## Architecture

```
src/core/      framework-free (no React imports) — the domain
  archetypes/  types, validator, curated matrix
  filter/      rule model, presets, emit, validator, generator, golden filters
  preview/     first-match rule matcher and sample items
  data/        base types (generated), economy, overrides
  rules/       custom rules, keys, templates, share codes
src/ui/        wizard, changelog, URL state, preview, rule editor
src/sync/      download, clipboard, File System Access (folder writing)
src/meta/      accessors over the generated presets
src/presets/   YAML sources (families, ascendancies, leagues) + JSON schemas
src/generated/ compiled JSON presets, economy — committed
scripts/       YAML compiler and data extractors
```

- Multi-page Vite build: `index.html` and `builds.html` (catalogue),
  `build.html` (guide), `filter.html` (builder), `changelog.html` (release
  page), `demo.html` (loot simulator) and `tests.html` (behaviour audit).
- No router: wizard state lives in the URL hash, which gives shareable links.
- YAML is the editable preset source; the browser only ever imports the
  compiled JSON. YAML is validated with JSON Schema (Ajv) at build time.

## Hard conventions (do not break)

- `src/core` must **not** import React.
- Emit output is deterministic: stable section/rule order, LF line endings.
- Filters are **ASCII-only** (asserted in tests).
- **Never** put a unique item name in a `BaseType` condition — the game rejects
  the entire filter. Reference the base type instead.
- No network, no secrets, no analytics in the browser.
- Presets are YAML; compiled JSON is committed and schema-validated.
- **Guide steps are authored, never generated from their trigger** (D32). A step
  id is stable; moving a trigger must not rename a URL, a PoB set or a
  calibration key. There are no step-id aliases or URL fallbacks.
- **A gem the character cannot equip fails the build.** The oracle reports every
  enabled gem's Str/Dex/Int requirement and the character's attributes;
  `builds:verify` fails a checkpoint when one is unmet. Known shortfalls live in
  `src/builds/config/gem-attribute-exceptions.yaml`, which can only shrink: a
  listed gem that is no longer short fails the run.
- "My rules" are keyed by selection; presets always regenerate from the latest
  preset version.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `docs:`,
  `test:`). Never bundle unrelated changes.

## Constraints worth knowing before you change behaviour

- **OAuth is frozen**, so sync means the filesystem (File System Access API),
  not an account upload. See PLAN.md §2.2.
- **poe.ninja economy only** — the builds API is closed to third parties. Meta
  snapshots are captured by hand with `meta:add`; never scrape the builds API.
- The **`BaseType` registry is the safety net**: every name in every generated
  filter must exist in `src/core/data/known-base-types.json`. A typo must fail
  the build, not the user's filter. RePoE gaps are added to the reviewed
  `base-types-extra.json`; bases RePoE still lists but the live game has
  dropped or renamed are removed via the reviewed `base-types-removed.json`.
  Adding or removing a name is checked against the game's own item data, since
  one unknown name makes the client refuse the entire filter.
- Generated data (`base-types.json`, `known-base-types.json`,
  `src/generated/*.json`) is committed so builds never depend on the network.

## Testing

- Unit tests sit next to the code as `*.test.ts`; run with `npm test`.
- Golden filters pin version `dev`; a separate test pins `9.9.9` to cover the
  header and the stable file name.
- Preset audit tests check every family, ascendancy and meta build across all
  phase/strictness combinations for unused-class, wrong-base and 4-link leaks.
- Behaviour audit (`src/core/audit/`): a labelled drop catalog is run through
  the real matcher for every build; `report.test.ts` asserts the recorded
  outcomes, `golden.test.ts` pins the compact summary. The same report renders
  `tests.html`. Regenerate the golden with `AUDIT_WRITE=1 npm test`.
- Ascendancy registry (`ascendancies.expected.ts`) pins the ladder list; the
  YAML must match it exactly.
- CI runs `npm test` before every deploy (`.github/workflows/deploy.yml`).

## Release workflow

1. Bump `package.json` version.
2. Add the release to **both** `src/changelog.ts` and `CHANGELOG.md`.
3. Run `builds:patch-facts` and `builds:verify`, then review the resulting
   measurements and technical validation. Public paste creation is a separate,
   explicitly authorized release action; the site hides a paste whose recorded
   code hash no longer matches the current local code. Re-sign guide sections
   only after reviewing changed declared facts.
4. Commit, tag `v<version>`, then push the commit **and the tag**
   (`git push origin master --follow-tags`). An unpushed tag is invisible to
   GitHub.
5. The release workflow (`.github/workflows/release.yml`) creates the GitHub
   Release from the matching `CHANGELOG.md` section when the tag is pushed.
6. The deploy workflow runs `npm test` + `npm run build` and publishes to Pages.

Related workflows:

- `economy.yml` — daily cron refreshes tiers, regenerates the golden filters
  when tiers move, and opens a PR if anything changed.
- `validate-meta.yml` — runs `npm test` on PRs touching presets/meta.
- `meta-reminder.yml` — monthly issue to remind about a snapshot refresh.

## Where to look

| Task | Start here |
|---|---|
| Change a preset / family / ascendancy | `src/presets/*.yaml` |
| Budget gear / archetype gear profiles | `src/builds/gear/` (`budgets.yaml`, `profiles.yaml`, `affixes.yaml`, `eldritch.yaml`) |
| Measurement checkpoints and leveling budgets | `src/builds/config/checkpoints.yaml` |
| Where a leveling gem comes from (quest, vendor, Siosa, Divine Font) | `src/builds/config/gem-sources.yaml` |
| Guide steps: roots, sub-steps, triggers | `src/core/builds/steps.ts`, `docs/STEPS.md` |
| Which direction a step spends points in | `src/core/builds/tree-route.ts` |
| Review a build: document review, owner questions, audit, proof, better version | `docs/BUILD-REVIEW.md` |
| Pantheon and bandit data | `src/builds/config/pantheon.yaml` |
| Build header art and one-click PoB assets | `public/builds/` |
| Change filter output | `src/core/filter/` (esp. `generate.ts`, `emit.ts`) |
| Custom rules, templates, share codes | `src/core/rules/` |
| Rule matching / preview | `src/core/preview/match.ts` |
| Behaviour audit page / report | `src/core/audit/`, `src/ui/TestsPage.tsx` |
| Visitor feedback (GitHub reactions, baked counts) | `scripts/feedback/refresh.mjs`, `.github/workflows/feedback.yml`, `src/core/feedback.ts` |
| Base types / economy data | `src/core/data/`, `src/generated/` |
| Wizard / UI / URL state / shared header | `src/ui/` (`SiteHeader.tsx`, `InventoryPanel.tsx`, `TreeThumbnail.tsx`) |
| Folder writing / download | `src/sync/` |
| Add a league snapshot | `npm run meta:add`, `src/presets/leagues/` |

## Legal

This product isn't affiliated with or endorsed by Grinding Gear Games in any
way. Base item data from RePoE; economy data, when shown, from poe.ninja. The
disclaimer stays visible in the UI.
