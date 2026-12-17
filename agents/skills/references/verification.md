# Shared verification contract

Used for generator self-checks and independent review. Read with
[gameplay-correctness.md](gameplay-correctness.md),
[evidence.md](evidence.md), [sources.md](sources.md),
[guide-editorial-style.md](guide-editorial-style.md) and the selected game's
reference ([poe1.md](poe1.md) or [poe2.md](poe2.md)).

## Common checks

- Trace the complete route across all three roots, not only endgame: ordered
  legal tree changes, respecs, point budgets recomputed from the game ledger,
  skills/supports, gear and both weapon sets, attributes, resources, actual
  acquisition and usable fallbacks.
- Check that every playable label starts with the selected snapshot's exact
  modeled `steps[].level` and names its milestone. Label-only edits must not
  change step ids, underlying allocations/equipment, PoB exports or `builds`
  snapshots.
- Check that guide claims match the committed tree, gear, gems and prose facts.
  Evidence must be dated and match the reviewed patch. Flag popularity or
  "top 10" claims, a starter step that assumes a level-100 re-created tree or
  luxury gear, and wholesale replication of one character or guide. Do not
  penalize shared optimal skills, links, ascendancy choices, mandatory uniques
  or effective paths. State what was not reproduced.
- Distinguish technical validity from gameplay viability. Passing schema/build
  checks, a successful PoB import or a `.build` export does not establish
  resource sustain, legal progression, realistic acquisition, boss damage or
  playtesting. Feasibility fixtures are not evidence for a build.
- Apply the gameplay verification in [evidence.md](evidence.md), the
  [gameplay-correctness contract](gameplay-correctness.md), the editorial
  review in [guide-editorial-style.md](guide-editorial-style.md) and the game
  reference's ledger, delivery and review specifics.
- Mark a fact that cannot be checked against pinned data `UNVERIFIED`, not
  pass. Report `BLOCKED` for critical evidence gaps instead of passing. Separate
  correctness defects, preferences and missing evidence, and separate
  technical, source, simulation and in-game evidence.

## Delivery assets

A guide is not ready for review without its assets. Apply the game reference's
specifics; these checks are shared:

- **Cover art** at `public/builds/<id>.webp`, 1400 × 788, generated for this
  guide's class, ascendancy and main skill. The guide header loads it, so a
  missing file is a broken guide. Use only permitted artwork and check it on
  desktop and mobile.
- **Link-preview social card** at `public/builds/og/<id>.jpg`, a 1200 × 675
  JPEG under 300 KB derived from the cover art. Run
  `npm run assets:build-og` after adding or changing
  `public/builds/<id>.webp`; `npm test` fails when a guide lacks its card.
  The static `/build/<game>/<id>.html` page carrying the build's title,
  description, canonical URL and Open Graph/Twitter tags is generated
  automatically by `npm run build:site`/`npm run build` from the guide data;
  never hand-author a per-guide HTML file. When cover art changes, also run
  `npm run assets:build-thumbs` for the catalogue thumbnail. Use only
  permitted artwork.
- **On-demand PoB export** generated in the browser from the current guide or
  compiled guide. Never add a `pob` block, share code, generated hash or `.pob`
  delivery file to a guide. Keep source evidence and frozen canonical
  checkpoints; use the actual authored character levels, allocations, item and
  flask slots, socket/link groups, gems/supports, ascendancies and
  bandit/Pantheon choices as applicable. The full code opens at level 1 with
  matching first tree, skill and item sets. Author an actual fresh-character
  checkpoint when evidence supports it; if the earliest authored checkpoint is
  later, the export starts with an empty unallocated opening state rather than
  inventing a level-1 loadout, and does not replace or alter the first real
  checkpoint. Every authored checkpoint remains intact.
- Validate each live-generated code with the game reference's pinned importer
  command, including every authored checkpoint, not just the default selection.
  Compare normal and ascendancy node IDs, mastery choices, item/flask/weapon
  slots, gem/support identities, socket groups and supported quest/bandit/
  Pantheon choices against canonical snapshots. Record importer limitations
  distinctly from genuine export defects; never add connecting nodes or
  fabricate equipment to conceal a discrepancy. Adjust the global PoB character
  level when inspecting later checkpoint sets. Flag missing authored gear,
  altered node IDs, incorrect levels or selector order; never accept invented
  items, links or connector nodes. A successful import does not establish
  performance or prove gameplay feasibility.
