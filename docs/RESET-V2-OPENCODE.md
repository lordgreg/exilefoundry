# OpenCode execution prompts — reset v2

## Permanent delivery policy (#282, 2026-12-05)

Delivery is fixed by the
[permanent delivery policy](./AGENTS.md#permanent-delivery-policy-282-2026-12-05)
in AGENTS.md and the order in
[PLAN.md §8](./PLAN.md#remaining-delivery-order-282). It supersedes the delivery
and review-loop instructions in the historical prompts below; those prompts are
retained as evidence, not as active rules.

- Base all work on `develop`, not `master`. Feature branch → green PR → owner
  merge into `develop` → automatic Cloudflare DEV deploy → owner acceptance on
  `https://dev.exilefoundry.app` → authorized promotion PR to `master` →
  owner-authorized `v*` tag → production GitHub Pages deploy and GitHub Release.
- Merging to `master` does not deploy production. Only the tag does.
- Agents run their own worktree, install, dev server, fixtures, browser,
  screenshots, tests and CI follow-up. The owner reviews the PR in GitHub and
  tests the merged result on DEV.
- Every visual change ships before/after desktop and mobile images embedded in
  the PR description, with the tested commit SHA and the DEV acceptance URL.
- Orchestrate with explicit file ownership and one integrator when work splits;
  one focused independent review where required; no review loops.

Approved remaining order: **Phase 0** #282; **Window 1** #275, #272, #273, #281,
#279, #135, #112, #122; **Window 2** #280 (including #278), then #259;
**Window 3** #69, #67, #267, #74; **after Spark acceptance** #229, then #258.
#282 does not implement any of those feature tickets.

## Post-consolidation execution (2026-12-05)

The three-window implementation schedule is retired. The owner merged #270 (local tree assets/rendering), #269 (Build Generation v3 measurement runtime and reference guides), #268 (isolated PoE2 filter candidate), and #271 (GitHub/Project synchronization policy). This is an integrated development baseline, not acceptance of every issue or a production release. Historical evidence remains intact.

- **P0 — #67/#69/#267:** reuse the merged legality, lifecycle and measurement implementation; resolve only concrete remaining technical/evidence gaps. The reference audit recorded legacy PoE1 gem-attribute exceptions and the unmeasured Boneshatter yellow-map checkpoint; check current master before correcting and remeasure only affected configurations. Do not repeat performance calibration or recreate the runtime.
- **P0 — #74:** review the merged Spark Chronomancer draft on desktop/mobile. Ten modeled checkpoints, three roots, ordered allocations and a measured level-100 endpoint are implemented. Acquisition timing is conditional; distinguish gem level from character level. Keep the draft isolated until explicit owner publication authorization and essential #67/#69 production checks. Unknown acquisition alone is not a blanket blocker.
- **P1 — #272/#273, #135:** fix the two owner-reported renderer regressions in focused follow-ups: no ascendancy clusters/edges in the PoE2 main tree; correct PoE1 checkpoint ascendancy highlighting and permitted background/fallback. Keep #135 open for remaining scoped rendering acceptance. Do not undo merged artwork or invent allocations.
- **P0 — #259:** continue from the merged local candidate, not a new builder. Finish concrete outstanding UX/fixture and interaction evidence in the existing checklist, including audible output and pinned-client syntax/matching (especially #234 Gold boundaries and #233 quality/icon behavior). The shared-site browser check passed both viewports on the integrated PR. No production downloads or unsupported predicates; preserve PoE1 and existing exact-probe restrictions.
- **P0 — #112/#122:** local official tree export artwork is implemented with neutral fallback; remaining permitted portrait and other gem/equipment/currency assets, source-specific rights and refresh/integration are deferred pending actionable evidence. Keep both tickets open and retain P0 priority; no restricted art in the repository, CI or production. Assets are not prerequisites for filters or draft guides.
- **Deferred — #229/#258:** after owner acceptance of the Spark reference, migrate remaining PoE1 guides with stable IDs and verified evidence, then expand the exact approved PoE2 catalogue in PLAN-BUILDS.md priority order, one guide at a time. No automatic promotion. #70/#71 and #233/#234 remain completed; do not reopen them.

Use the live [Project 5](https://github.com/users/lordgreg/projects/5) and AGENTS.md synchronization policy (#271). Start from current `develop`, select one scoped issue and use a focused PR, KISS, existing components, relevant tests/typecheck/build and specialist/browser evidence. Orchestration only for disjoint work with one integrator; one independent review where required, no repetitive review loops. No agent merges, issue closures or publication without authorization. Preserve PoE2 0.5.0 / PoB2 v0.23.1, rights and artifact integrity.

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




## Historical execution prompts (retired)

The old PR and issue prompts below are retained as historical context, not an active task queue. Do not replay merged PRs or superseded gate rules. Use the post-consolidation priorities above and live issues instead.

## PR #221

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Rebase/merge current master into this existing PR branch without rewriting unrelated work. Keep the six browser evidence files, refresh screenshots only as needed, run deterministic stage-selected desktop/mobile regression and production draft exclusion. Keep Closes #212. Do not merge.

## PR #235

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Reconcile current master and retain corrected Spark fixture gear, raw requirements and exact pinned measurements. Inevitable Agony is tree-granted, not a support. Keep historical comparison evidence but do not expand ascendancy experiments or calibration. Keep Spark draft. Refs #67 #74. Do not merge.

## PR #240

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Reconcile current master and retain the bounded reproducible Spirit over-reservation negative test and one-gem control. Link #67; distinguish stored checksum integrity from measured oracle evidence. No calibration or promotion. Do not merge.

## Issue #67: [PoE2] Build and progression validation

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Complete essential correctness validation for production checkpoints and transitions.

#228 merged verifier integration; existing scripts/poe2/tree/, pob/, builds/validate.mjs and verify.mjs; progression schema #66; pointBudget remains unknown.

Pinned PoE2 0.5.0 / PoB2 v0.23.1 facts and measured artifact; #229 progression decisions.

Reuse validators for ordinary, ascendancy, weapon-set and quest budgets, topology, level/attributes, obtainable compatible gems/supports/gear, Spirit, feasible transitions and respecs. Bind exact input/report and distinguish unknowns.

Reproducible legality and progression evidence with diagnostics.

Critical unknowns block production; valid and invalid boundary fixtures; no invented thresholds; preserve PoE1 and exact artifact identity.

Broad performance calibration (#68 deferred), route optimization or arbitrary performance floors.

Focused tree/verifier tests, npm test, typecheck, build; actual pinned PoB2 measurements.

## Issue #69: [PoE2] Game data and automated extraction

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Maintain game-specific patch facts, extraction and artifact lifecycle.

Reuse scripts/extract-repoe.mjs, extract-repoe-poe2.mjs, refresh-economy.mjs, refresh-economy-poe2.mjs, scripts/poe2/builds/ and existing workflows.

Pinned game facts, permitted sources, existing schemas and artifact contracts.

Separate game data; document missing first-guide facts; daily economy, weekly facts/assets/tree and manual patch dispatch via existing workflows. Draft scratch output only; bounded orphan cleanup preserving index.json and patch-facts.json; deterministic outputs; independent stale delisting; fail-closed verification and explicit game-specific signing/publishing.

Reproducible patch facts, lifecycle reports and scheduled/manual refresh.

No cross-game dispatch; identical inputs yield identical outputs; failed refresh preserves valid previous data; stale build does not hide siblings; no unsupported publication.

Broad calibration, new workflow proliferation or patch claims without validation.

Focused extraction/lifecycle tests, temporary output dirs, npm test, typecheck, build; production promotion depends on #67.

## Issue #70: [PoE2] Build generator and independent guide reviewer skills

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Create practical, evidence-backed build authoring and one independent review.

Reuse agents/skills/poe-build-generator, poe-guide-reviewer, poe2-build-generator, poe2-guide-reviewer and existing validation.

Pinned facts, schema, PoB2 measurements, guide/rating policy.

Generate Markdown plus structured artifact with meaningful checkpoints and transition instructions, tree, gems, equipment, level/attribute/Spirit requirements and acquisition/fallback evidence. One independent GO/FIX/STOP review; fix material findings only.

Coherent generator and reviewer instructions and usable outputs.

No invented metrics or availability; reviewer independently checks playable progression and ratings; game-specific data; existing validators enforce hard checks.

Separate skill-document validator, repeated reviews, speculative calibration.

Review representative generated artifact against existing validators and skill instructions; #67 and #69 required for production, not for drafting.

## Issue #71: [PoE2] Shared website pages and navigation

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Complete shared game-aware navigation, catalogue, filters and guide pages.

Merged #227 established presentation parity and local Spark stage rendering; reuse BuildPage.tsx, BuildsPage.tsx, InventoryPanel.tsx, Tooltip.tsx and src/ui/poe2/.

Existing game-specific catalogue, filters, structured guide/tree data and local Spark fixture.

Use shared components with game-specific data adapters; make game switching, catalogue/filter/guide navigation and stage changes consistent. Keep #212 browser evidence linked to #221.

Working shared pages for both games, with no production Spark listing.

Game switch and selected stage update skills, equipment, tree, requirements and metrics; desktop/mobile usable; PoE1 regression passes; Spark remains dev-only.

Publishing a guide, asset acquisition, new parallel UI architecture.

Focused UI/browser regression, npm test, typecheck, build.

## Issue #74: [PoE2] Generate and publish first complete independently reviewed guide

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Publish one complete guide only if production readiness is demonstrated.

Spark is a development fixture, not a published guide; existing artifact lifecycle, guide UI and rating policy.

#67 correctness, #69 lifecycle, #70 generator/reviewer, #71 website; pinned facts.

Draft Markdown and structured artifact, meaningful progression, PoB2 export, obtainable gear/gems, one independent review, desktop/mobile check, rating evidence, signing/publishing gates and rollback/delisting. Keep draft if blocked.

One signed, reviewed production guide and release evidence, or explicit blockers without promotion.

Every critical check passes; exact patch compatibility; no invented performance or acquisition claims; verified desktop/mobile and release checks; rollback and independent stale delisting.

Three flagship builds, public beta/GA phases, unapproved upcoming patch support.

Run existing release checks and record exact revision, PoB2 output and GO/FIX/STOP verdict.

## Issue #112: [Assets] Retrieve and maintain permitted game assets (PoE1 and PoE2)

**Reset-v2 scheduling note (2026-12-05):** #112 remains an active P0 track under #111 and should proceed concurrently with #69 game-data refresh, subsequent #70/#74 guide authoring and PoE2 filter development, not as optional post-build polish. Coordinate one shared versioned game/patch/asset-ID mapping and existing registry/resolver rather than fetching art separately per build or filter. Work in a separate branch/worktree from PR #251, with explicit file ownership. Finish #251's human UI acceptance first without mixing an asset-acquisition diff into that PR. No image dependency for correct loot-filter generation.

**Order of work:** (1) audit per-source/per-operation rights and record precise allowed/unknown/no-go decisions in docs/ASSET-LICENSING.md; (2) map legitimate official version-pinned tree exports, documented item image references and permissible metadata to stable PoE1/PoE2 identifiers; (3) use permitted images in shared guide/catalogue/gem/gear/tree UI via #122/#135, neutral placeholder otherwise; (4) verify deterministic weekly/manual refresh, game isolation, no public unauthorized artwork, and last-good retention. Keep source/operation permission checks for display, remote embedding, caching, conversion and redistribution separate. Prior poe.ninja approval covers only derived economy tiers, not art. Neither official export publication nor general wiki CC licenses automatically clear GGG artwork. #112 remains open until its acceptance is fully met. Coordinate explicit #69 and build/filter consumers without introducing duplicate asset infrastructure.


Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Maintain a permitted, patch-aware game asset catalogue.

Reuse src/core/assets/ registry/resolver and existing extractors and licensing record docs/ASSET-LICENSING.md.

Permitted official GGG and poe.ninja sources within confirmed correspondence and source-specific rights.

Record provenance and permission for display, caching, conversion and redistribution as applicable; separate games and stable IDs; weekly/manual refresh, deterministic registry and fallback. Preserve existing assets on failure.

Maintained asset catalogue and refresh workflow.

No unapproved downloads/public deployment; rights verified per source; stable IDs, missing-image fallback, failed refresh preserves prior assets.

Game resource extraction, competitor scraping, AI substitute art, unapproved sources.

Focused registry/resolver and extraction checks; verify licensing evidence, refresh failure and game isolation.

## Issue #122: [Assets] Integrate authentic game assets and tooltips

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Use authentic permitted assets in both games' guide UI.

Reuse InventoryPanel.tsx, Tooltip.tsx, shared registry/resolver and completed #120 work.

#112 permitted assets, structured guide data, existing shared UI.

Integrate equipment, inventory, gems, class/ascendancy, currency, crafting, maps and relevant tooltips using game and stage-specific IDs; preserve rarity and fallback.

Accessible stage-aware assets and tooltips.

Correct game, rarity and selected step; useful missing image fallback; keyboard and mobile use; PoE1 regression.

Unapproved art, new redundant tooltip/registry architecture, tree renderer (#135).

Focused component tests, browser desktop/mobile and npm test/typecheck/build.

## Issue #135: [Assets] Passive tree visuals and performance

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Deliver authentic permitted passive tree visuals and practical interaction performance.

Existing tree renderer and game adapters; performance concern #242.

#112 permitted graphics; canonical game-specific tree coordinates/allocation.

Integrate approved icons, frames/backgrounds; preserve allocated/available states, class starts, ascendancies, progression and tooltips. Measure zoom/pan baseline and improve actual bottlenecks.

Responsive, accessible tree rendering for both games.

Correct allocations and selected stage; no cross-game mixing; smooth zoom/pan on representative desktop/mobile; fallback if missing; no allocation changes.

Unnecessary rewrite, unapproved art, speculative optimization.

Measure before/after, focused tree tests and browser regression; npm test/typecheck/build.

## Issue #233

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Keep gems visible as before; only higher-quality gem drops get minimap icons. Verify existing normal/high-quality rules and both game filters where applicable.

## Issue #234

Read AGENTS.md, PLAN.md, PLAN-BUILDS.md and the linked issue. Inspect current master and existing work first. KISS: minimal complete change, reuse current architecture, no unrelated refactor or speculative edge cases. Optional orchestration only for disjoint work with clear file ownership and a single integrator. Run relevant tests, typecheck/build where applicable, report exact evidence and blockers. One independent review only where required; resolve material findings, no review loops. Open/update a focused PR; do not merge.

Implement exact AreaLevel/StackSize thresholds in issue #234, preserve Gold-only Hide before catch-all, test boundaries; verify PoE2 client semantics before rollout.

## Issue #229 — remaining PoE 1 scope

Read the revised issue, audit the two named PoE1 guides and actual checkpoint convention. KISS: preserve verified IDs, gates and outputs, identify specific player-impacting transition gaps, propose additive fixes with evidence. No duplicate validator or broad rewrite. Optional bounded orchestration only for independent audits; one integrator. Report gaps and relevant regression checks; do not merge.
