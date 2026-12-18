# Path of Exile 2 build contract

Read with the shared references ([lifecycle.md](lifecycle.md),
[evidence.md](evidence.md), [verification.md](verification.md),
[gameplay-correctness.md](gameplay-correctness.md),
[guide-editorial-style.md](guide-editorial-style.md),
[sources.md](sources.md)). Never substitute PoE 1 facts, fallback data or
commands.

## Pinned inputs and game scope

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`,
and the repository's PoE 2 data and quest rewards. Use
`src/builds-poe2/grim-pillars-spell-totem-oracle.json` for shape only. The
repository pins the official PoE 2 1.0.0 passive-tree export
(`src/generated/poe2/tree-geometry.json`, from GGG's
`poe2-skilltree-export`) and PoB2 v0.26.0 for share codes; gem and item facts
use the pinned RePoE 1.0.0.2.4 export. State that split wherever a guide cites
pinned data. The scoped oracle approval
(https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634)
does not authorize publication. Confirm a guide is in scope from the live
issues and Project before replacing or adding reference guides, and obtain
owner acceptance on desktop and mobile before expanding the catalogue.

Use the shared source rules; for PoE 2, the reference-fidelity rules in
[evidence.md](evidence.md) override any instruction to change otherwise
effective pathing for originality. If a source is from another patch, say so
and do not present its numbers as 1.0 tree or pinned gem/item proof.

## Captured evidence import and model editorial decisions

The owner may place a captured evidence directory anywhere local outside Git
and ask the generator to create the build from that path. The directory
contains the builds JSON, latest heatmap JSON and labeled PoB JSON for one
filtered variant. Run:

```bash
npm run import -- --path <capture-directory>
# same command: node scripts/build-wizard/import-variant.mjs --path <capture-directory>
```

The importer derives the id (`<ascendancy>-<mainSkill>`), name, class,
ascendancy, steps, tree checkpoints, ascendancy allocations, gear snapshots and
the normal destination `src/builds-poe2/<id>.json`; no variant-mapping file or
`--out` argument is required. It uses the capture filter's main skill as the
build identity when that gem appears in the selected trace, skips trace
snapshots that exceed the conservative authored-guide passive budget or lack a
complete equipment setup, and reuses an existing authored guide of the same
class (preferring the same ascendancy) for pre-trace opening checkpoints below
level 21 when one exists. The best coherent alias is kept as the anchor trace;
where its checkpoints are more than eight levels apart, the importer fills the
gap with compatible snapshots from other captured aliases whose active skills
match the anchor's nearby checkpoints. Duplicate snapshot rows are ignored;
raw capture directories stay local and out of Git.

After import the generator owns the editorial pass:

- Review the generated steps, labels, notes and guide prose and refine them
  with the truth of the capture; do not invent a progression that is not in the
  trace or pinned facts.
- The **model decides** `ratings` and `funRatings` for the generated PoE 2
  guide from the evidence and build shape, using the game's editorial judgment
  rather than a hidden formula. `ratings` carries 1-10 `tankiness`,
  `singleTarget`, `clear`, `cost` (10 = cheapest to self-fund) and `leveling`;
  `funRatings` carries all ten 1-10 factors (`smash`, `boom`, `survive`,
  `combo`, `active`, `flow`, `mastery`, `spectacle`, `progression`, `variety`).
  A published generated guide needs defined ratings/funRatings for the tier
  list and Find my build; keep them defensible and consistent with the
  evidence, and re-apply/preserve them if the capture is re-imported.
  Optional `pros`/`cons` and section copy, when present, must be authored
  prose and schema-valid.
- A permitted cover image may be included in the capture directory (for
  example `cover.webp`); copy it to `public/builds/<id>.webp` and run
  `npm run assets:build-og` and `npm run assets:build-thumbs`. If no cover is
  supplied, report the missing asset rather than reusing unauthorized art.
- Refresh derived data for a new or changed build: gem metadata when new gem
  names appear (`scripts/extract-poe2-gems.mjs` with its pinned source),
  `npm run filter:builds:poe2`, the guide registry/import in
  `src/compiled-data/poe2-guides.ts`, and the checks/tests named below.
- If the import target already exists, inspect the existing guide first. Never
  silently overwrite an authored guide; for an existing generated guide,
  compare the before/after output with a colored unified diff or normal
  `git diff` and preserve editorial fields. Do not hand-merge generated JSON
  with git conflict markers.

## Generator: guide output

Create or revise `src/builds-poe2/<id>.json` with `game: "poe2"`. Use the same
three-root `steps` shape as PoE 1 (`leveling`, `maps`, `endgame`) and the
four-section `guide` block (`summary`, `leveling`, `maps`, `bossing`). Use at
least five meaningful playable substeps, normally 8–12 where useful, ending at
a legal level-100 min-max target distinct from starter gear. Give each step
stable identity, a complete loadout and tree, ordered changes including
refunds or no change, and prioritized **What to work on next**. Give each step
a short milestone for the displayed label `Lv <level> — <milestone>`. Use the
exact modeled character level from `steps[].level`, even for a step covering a
range, not a gem level, area level, trial recommendation or estimated trigger.
Label-only edits must not change step IDs or PoB2 exports. Do not replace the
existing guide or add a second catalogue entry without owner authorization.

For `changelog`, update the existing entry for the same date and season instead
of appending a new one. Summarize the final player-visible changes; leave
internal correction logs in the review record. Run `npm run builds:verify:poe2`
to catch duplicate date/season entries before delivery. Review the entire
changelog for duplicate keys and redundant notes, not just the newest entry.

### Point and ascendancy ledger

Use `src/presets/poe2/campaign-checklist.yaml` for player-facing quest names,
locations, and reward directions. The separate `quest-rewards.yaml` is the
passive-budget baseline used by the verifier, not a campaign route.

- Passive points are a budget, not a target: `level - 1 + normal quest points`,
  with the quest points read from `src/presets/poe2/quest-rewards.yaml`.
- Each `+2 Weapon Set Passive Skill Points` row is a Book of Specialisation: it
  grants two normal points, counted in the normal budget, and two weapon-set
  points, spent only on weapon-set nodes. The campaign totals 24 normal and 24
  weapon-set points.
- There are no free class-start passives: level 1 has an empty tree, and the
  first point is spent at level 2.
- Each trial awards two ascendancy points: four trials, eight points in total,
  and no step holds more than eight.
- `ascendancyAllocations` is the per-step prefix of the allocation. Allocated
  points may be left unspent; the allocation must be a connected path from the
  ascendancy start.
- Trial gates are level 22, 40, 60 and 75; the first step that reaches 2, 4, 6 or
  8 points must have reached that trial's level.
- Respecs are allowed between steps; explain material changes. Only the earned
  per-step budget and connectivity constrain allocations.
- Never exceed the budget. `npm run builds:verify:poe2` fails a step that
  overspends, exceeds the earned ascendancy budget, or runs ahead of a trial
  gate.

### Delivery assets

All required assets:

- **Cover art** at `public/builds/<id>.webp`, its **link-preview social card**
  at `public/builds/og/<id>.jpg` (run `npm run assets:build-og` after cover
  changes; the site build emits `/build/poe2/<id>.html` automatically), and the
  **on-demand PoB2 export** as defined in [verification.md](verification.md).
  The shared serializer uses pinned metadata and opens on level 1; each
  authored checkpoint is a
  passive-tree spec, skill set and item set. Run
  `npm run pob:check:poe2 -- --guide src/builds-poe2/<id>.json` with pinned
  PoB2 when available to validate the live-generated import. Generic or
  unavailable named gear targets remain in the export notes.
- **Build Planner export** for every step. It is generated in the browser from
  the guide through `src/compiled-data/poe2-build-planner.ts`; keep the pinned
  id map current with `npm run build-planner:refresh:poe2` after changing
  passives or gems, and check it with `npm run build-planner:check:poe2`.
  `npm test` builds a `.build` file for every authored step.

### Weapon sets and reservation evidence

Apply the canonical weapon-slot rules in
[gameplay-correctness.md](gameplay-correctness.md). For skill groups, set
`weaponSets: [1]`, `[2]` or `[1, 2]` only when the assignment is explicitly
supported. Omit unknown assignments rather than guessing. Verify gem
compatibility and persistent Spirit reservations separately for each set.

Do not infer Spirit reservation from absence of a numeric field in PoB2, RePoE
or other extracted data, and do not infer in-game activation from a PoB skill
with `enabled=true`; a profile can list a skill as enabled while it was
inactive in game or cost a different amount. Record an explicit owner-confirmed
in-game Skills panel observation as `status: "verified"` with the observed
value, date and context, separate from extracted game data. A verified zero
cost must be an explicit numeric reservation fact (`required: 0`, with
`available`), never a missing field. Recalculate Spirit at every checkpoint
from base costs of all active reservations plus support-added flat Spirit costs
(for example Deadly Herald +20, Clarity I +10 / Clarity II +20, Precision I
+10), support reservation multipliers, reservation efficiency and gear Spirit.
Missing or unknown reservation fields stay UNKNOWN and never become zero.

## Checks (generator)

Run `npm run yaml:validate` and confirm your guide is in scope for the check.
Report missing guide validation rather than assuming it passed. Check pinned
availability, ordinary and weapon-set points, connected normal and ascendancy
allocations, skills/supports, gear, attributes, life/mana, Spirit and
reservation. Every awarded ascendancy slug must resolve to a node in the pinned
tree, and the allocation must be a connected path from the ascendancy start.
Choose the best legal allocations without forcing a notable per award. Label
unknown acquisition `UNKNOWN`; use only evidenced fallbacks and block
recommendation if critical acquisition remains unknown. Run
`npm run builds:verify:poe2` (or `-- --guide src/builds-poe2/<id>.json`), which
`npm test` runs: it enforces the passive budget, earned ascendancy points, the
trial gates, node existence, connectivity, legal respecs, ascendancy
membership and gear/gem shape, and comparisons of explicit gameplay facts.
Missing facts remain warnings; this is not a PoB measurement. Run
`npm run pob:check:poe2` with the pinned PoB 2 checkout: it re-imports every
live-generated code and fails on unexpected importer differences. Feasibility
fixtures are not evidence for this build. Compare only useful alternatives at
matched levels and budgets.

## Reviewer specifics (PoE 2)

Read `src/builds-poe2/<id>.json`, the game contract above, cited PoE 2 facts and
any exact PoB2 inputs or report. Record the revision, candidate, pin and
evidence read.

Apply the shared checks in [verification.md](verification.md) and
[evidence.md](evidence.md), then verify the game contract independently:

- Check that every `ascendancyOrder` slug resolves to the pinned ascendancy and
  that each step's `ascendancyAllocations` is a connected path from the
  ascendancy start.
- Check source provenance: the guide must name dated creator archives
  (`poebuilds.cc`, `pobarchives.com`) or explain a manual, non-automated ladder
  check. Flag automated ladder scraping, undocumented GGG endpoints, poe.ninja
  builds-API use, authenticated data, and popularity or "top 10" claims. Check
  that a source from another patch is not presented as proof for the pinned 1.0
  tree or the RePoE 1.0.0.2.4 gem and item facts. Flag wholesale replication of
  one external guide or character, particularly copied prose and rare equipment
  examples, and starter steps that assume luxury gear or a recreated endgame
  tree. Check that `changelog` has only one entry per date and season, including
  older entries; flag duplicates, repeated notes and superseded internal
  corrections.
- The reference-fidelity rules in [evidence.md](evidence.md) govern this
  review.

### Gameplay acceptance

Independently read the exact owner-supplied reference (or record that access
failed). Trace every campaign checkpoint and transition as a fresh character,
not as an equipped endgame player. Check actual skill and support acquisition,
minimum levels, attributes, available sockets, weapon and mod legality, mana
and Spirit, clear and single-target rotations, damage scaling, affordable gear
and next upgrades. Check that the build works before refunding the old setup.
Verify the stated respec and prerequisites, not merely the legal point budget.

Compare every material gameplay deviation with the primary baseline at matched
levels and budgets; use PoB2 measurements where supported, with identical
enemy/configuration assumptions and explicit simulation limitations. Do not
invent thresholds, scores or gameplay claims. A historical heatmap is
directional evidence only, not proof of performance.

### Point ledger review

- Recompute the normal passive budget independently from
  `src/presets/poe2/quest-rewards.yaml`: `level - 1` plus two points per
  `+2 Weapon Set Passive Skill Points` row earned by then. For each row the two
  normal points count; the two weapon-set points do not, and are spent only on
  weapon-set nodes.
- Check that level 1 has an empty tree and that every step holds no more nodes
  than its level and quests pay for.
- Check each step's `ascendancyAllocations` count: two points per award, never
  more than eight at one step. A step may show more than one award if two trials
  fall between steps; no notable per award is required, and unspent points are
  legal.
- Check the trial gates: the first step spending any points from each of the
  four awards must meet level 22, 40, 60 or 75.
- Check that every allocated node exists in the pinned tree, belongs to the
  stated ascendancy and connects to the ascendancy start. Check respec
  instructions and actual transition feasibility separately from structural
  legality.
- Check that every `ascendancyOrder` node appears in at least one step's
  `ascendancyAllocations`. A later respec is allowed, so the final allocation
  is not required to contain it.
- Quote the step id with each finding. Mark a fact that cannot be checked
  against the pinned data `UNVERIFIED`, not pass.

### Delivery assets review

Check that `public/builds/<id>.webp` exists at 1400 × 788 and
`public/builds/og/<id>.jpg` exists as its link-preview card; the guide has no
embedded `pob` block; the on-demand code opens at level 1, contains every
authored step and its decoded build imports at the pinned PoB2 version (check
for documented importer differences); and the Build Planner id map is current
(`npm run build-planner:check:poe2`). The `.build` export must build for every
authored step; `npm test` exercises this. Flag a missing asset, a code that
drops intended nodes, or a planner export whose passives, gems or inventory
hints disagree with the step the page shows. Do not add PoE 1 ratings.

### Reservation evidence review

Rebuild the Spirit ledger independently at every checkpoint using the rules
above. Do not accept `enabled=true` in a PoB export as proof of in-game
activation or persisted reservation state. A missing reservation field in
PoB2, RePoE or other extracted data is UNKNOWN, not zero; zero is valid only as
an explicit observed value. Distinguish owner-confirmed in-game Skills panel
evidence (`verified`, with date and observed value) from extracted `validated`
data and require a source for both. Flag any guide that treats a missing field
or imported profile as proof of a zero cost.
