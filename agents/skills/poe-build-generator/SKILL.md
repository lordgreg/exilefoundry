---
name: poe-build-generator
description: Author, refresh, rebuild or remove Path of Exile 1 and Path of Exile 2 build guides from evidence and bounded comparisons.
---

# Build Guide Generator (PoE 1 and PoE 2)

Unified generator for both games. Shared methodology lives in the references;
never mix games or substitute one game's facts, data or commands for the other.
For review, use `poe-guide-reviewer` once.

## Read first

- `AGENTS.md` and the guide schema selected by `scripts/yaml-validator.mjs`.
- Shared contracts: [lifecycle](../references/lifecycle.md),
  [evidence](../references/evidence.md), [verification](../references/verification.md),
  [gameplay correctness](../references/gameplay-correctness.md),
  [editorial style](../references/guide-editorial-style.md),
  [sources](../references/sources.md).
- The selected game contract: [PoE 1](../references/poe1.md) or
  [PoE 2](../references/poe2.md). Read the matching game reference before
  touching a guide; load the other only when comparing across games and never
  to fill a data gap.

## Workflow

1. **Evidence first.** Identify the game, current patch, build identity,
   budget and Trade/SSF assumptions, available evidence and whether a guide
   exists. For a PoE 2 captured evidence directory, run
   `npm run import -- --path <capture-directory>` (or
   `node scripts/build-wizard/import-variant.mjs --path <capture-directory>`)
   before authoring: the directory contains the builds JSON, latest heatmap
   JSON and labeled PoB JSON, and the importer derives the normal
   `src/builds-poe2/<id>.json` entry with no mapping or output-path input.
   Keep raw captures outside Git. For PoE 1 or ad hoc owner-supplied PoB codes,
   analyze them offline with repository tooling and record provenance. Perform
   the required manual research and historical progression review in
   [evidence.md](../references/evidence.md) and
   [sources.md](../references/sources.md).
2. **Independent progression and lifecycle action.** Establish a viable
   playable progression from pinned mechanics and evidence before accepting an
   existing guide. Compare against an existing guide if present, then select
   and justify the lifecycle action (`CREATE`, `KEEP`, `REFRESH`, `REWORK`,
   `REBUILD` or `REMOVE`) per [lifecycle.md](../references/lifecycle.md).
   Insufficient evidence blocks the decision; do not force an action or invent
   a fallback. If the import target already exists, inspect it first: never
   silently overwrite an authored guide, and for an existing generated guide
   compare the before/after files with a colored unified diff or `git diff`
   rather than merging generated JSON by hand.
3. **Author.** Follow the selected game contract for path, format, output
   rules and ledger; write player-facing copy using the editorial style;
   construct every checkpoint with the gameplay contract. For an imported PoE 2
   build, review the generated steps/prose and decide the editorial `ratings`
   and `funRatings` (plus `pros`/`cons` when present) with the model under
   [poe2.md](../references/poe2.md); preserve and re-apply those fields on
   re-import. Keep step ids stable where the lifecycle action requires it, keep
   raw codes and local reports out of Git, and never hand-edit compiled or
   generated JSON.
4. **Delivery assets.** Produce the game contract's required assets and pass
   the shared delivery checks in [verification.md](../references/verification.md).
   If the capture directory includes permitted cover art, copy it to
   `public/builds/<id>.webp`; if it is absent, report the missing asset rather
   than inventing or reusing unauthorized artwork. After adding or changing
   cover art at `public/builds/<id>.webp`, run both `npm run assets:build-og`
   (JPEG link-preview card at `public/builds/og/<id>.jpg`) and
   `npm run assets:build-thumbs` (catalogue thumbnail at
   `public/builds/thumbs/<id>.webp`) before self-check and PR creation. The
   static `/build/<game>/<id>.html` preview page is emitted automatically by the
   site build.
5. **Self-check.** Run the game contract's checks and the shared verification
   contract, refresh derived data when a new guide or gem changes it (gem
   metadata, filter-build profiles, catalogue import and compiled outputs), and
   fix findings before rechecking affected data and evidence.
6. **Handoff.** Report the guide path, asset paths, lifecycle action, pinned
   PoB import results, Build Planner result for PoE 2, checks run, trade-offs,
   unresolved gaps and evidence still needed. Hand off to
   `poe-guide-reviewer` for one independent read-only review (use a separate
   subagent or session when available), then fix material findings and recheck
   affected data.

Only the owner authorizes publication, removal or merging. Preserve asset
provenance, patch pinning, evidence integrity and drafts isolation.
