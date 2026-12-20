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
   exists. When owner-supplied PoB codes exist, run the offline evidence
   commands in [evidence.md](../references/evidence.md) before authoring and read
   their outputs. Perform the required manual research and historical
   progression review in [evidence.md](../references/evidence.md) and
   [sources.md](../references/sources.md).
2. **Independent progression and lifecycle action.** Establish a viable
   playable progression from pinned mechanics and evidence before accepting an
   existing guide. Compare against an existing guide if present, then select
   and justify the lifecycle action (`CREATE`, `KEEP`, `REFRESH`, `REWORK`,
   `REBUILD` or `REMOVE`) per [lifecycle.md](../references/lifecycle.md).
   Insufficient evidence blocks the decision; do not force an action or invent
   a fallback.
3. **Author.** Follow the selected game contract for path, format, output
   rules and ledger; write player-facing copy using the editorial style;
   construct every checkpoint with the gameplay contract. Keep step ids stable
   where the lifecycle action requires it, keep raw codes and local reports out
   of Git, and never hand-edit compiled or generated JSON.
4. **Delivery assets.** Produce the game contract's required assets and pass
   the shared delivery checks in [verification.md](../references/verification.md).
   After adding or changing cover art at `public/builds/<id>.webp`, run both
   `npm run assets:build-og` (JPEG link-preview card at
   `public/builds/og/<id>.jpg`) and `npm run assets:build-thumbs` (catalogue
   thumbnail at `public/builds/thumbs/<id>.webp`) before self-check and PR
   creation. The static `/build/<game>/<id>.html` preview page is emitted
   automatically by the site build.
5. **Self-check.** Run targeted checks while editing and the full relevant test
   suite once before handoff. Then generate the local review packet with
   `npm run evidence:pack:<game> -- --build <id>`: it records the guide change
   summary against the base revision, evidence coverage, and read-only
   preflight check results in `.cache/evidence/<game>/<id>/review-packet.md`
   (local and ignored; never commit it). The generator agent runs this command
   itself; the owner only runs `evidence:import` and invokes the skill. Fix
   findings and recheck affected data and evidence.
6. **Handoff.** Report the guide path, asset paths, lifecycle action, pinned
   PoB import results, Build Planner result for PoE 2, checks run, trade-offs,
   unresolved gaps, evidence still needed, and the review-packet path. Hand off
   to `poe-guide-reviewer` for one independent read-only review (use a separate
   subagent or session when available) and tell it to start from the packet,
   then fix material findings and recheck affected data.

Only the owner authorizes publication, removal or merging. Preserve asset
provenance, patch pinning, evidence integrity and drafts isolation.
