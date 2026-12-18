# Build evidence and progression contract

Shared by the build generator and guide reviewer skills. Apply the selected
game's facts and commands from `poe1.md` or `poe2.md`; never substitute one
game's data, commands or mechanics for the other.

## Captured evidence (PoE 2)

The standard PoE 2 evidence input is an owner-supplied captured evidence
directory placed anywhere local outside Git. It contains the three files for
one filtered variant: builds JSON, latest heatmap JSON and labeled PoB JSON.
Run:

```bash
npm run import -- --path <capture-directory>
# same command: node scripts/build-wizard/import-variant.mjs --path <capture-directory>
```

The importer derives the build identity, normal steps, tree checkpoints,
ascendancy allocations, gear snapshots and output path
`src/builds-poe2/<id>.json` from the directory itself. Do not create a variant
mapping file or pass an output path; keep the raw capture directory local and
out of Git. Before trusting the generated guide, check the capture's filter
skill against the chosen primary skill, the selected coherent trace alias,
duplicate/missing snapshot notes, and the raw evidence totals. If an existing
target guide is present, follow the lifecycle and owner-authorization rules and
review the before/after colored diff.

For PoE 1 or ad hoc owner-supplied PoB codes, inspect them offline with
repository tooling and record provenance; no legacy `evidence:*` npm commands
are assumed. Read linked skill groups, explicit weapon assignments and
per-character observations before making changes or verdicts. Prefer
exact-level compatible evidence; nearby levels are context only, not proof of
checkpoint allocations or playable progression. Do not merge mismatched patch,
league, class, ascendancy or archetype variants; unknown metadata and
unclassified skill roles are review gaps. Persistent/minion tags and exported
reservation stats do not establish legal reservation budgets. Missing
equipment or set assignments stay unknown.

Treat same-level frequencies and representative complete active trees as
**observed** only within compatible known patch, league, mode, class and
variant cohorts. Unknown metadata, absent gear and missing levels are coverage
gaps, not evidence of incompatibility or agreement. Do not copy entire
reference builds. Keep raw codes, individual profiles and local reports out of
Git; only separately reviewed, rights-cleared derived summaries may be
committed.

## Progression and reference fidelity

A single level-100 export is a useful target, not a historical leveling path.
Construct or independently review an **inferred** playable route backwards from
that target: identify build-enabling skills, supports, gear, attributes,
reservation/Spirit, ascendancy and quest unlocks, then choose connected
affordable early allocations and temporary skills with practical clear and
boss rotations. Explain when and why to switch, prerequisites, respec cost and
fallback until acquisition. Do not require an early tree to be a subset of the
final tree. Validate point budgets, connectivity, game facts and supported PoB
measurements at each intended checkpoint before calling anything **validated**.
Never describe inferred steps as observed snapshots or PoB performance as
playtesting. An owner-confirmed in-game observation is **verified** evidence;
keep it distinct from extracted game data and imported profiles. A PoB skill
with `enabled=true` does not prove it was active in game, and a missing
reservation field must not be recorded as zero.

When the owner supplies a guide, read its exact variant and campaign
progression as the gameplay baseline before authoring or review. Preserve
effective skills, supports, weapon types, mandatory uniques, ascendancy order
and passive synergies unless a documented gameplay improvement, compatibility
reason or evidence justifies deviation. Independently author explanations and
affordable gear examples; do not change pathing merely for originality or
reproduce a complete guide or character wholesale. Corroborate with
independent, patch-matched evidence; a guide derived from the same planner is
not independent confirmation. Record inaccessible sources and never invent a
fallback.

At each checkpoint verify actual fresh-character quest/vendor/drop
acquisition (including uncut gem tiers where applicable), gem levels,
attributes, sockets/colors/links, weapon requirements, realistic gear,
mana/life sustain, reservations/Spirit, damage scaling, clear and boss
rotations, defenses and transition prerequisites. Start from what a fresh
character actually has; minimum level does not guarantee acquisition. Keep the
prior playable setup until the replacement is acquired, equipped and
functional; document necessary refunds and acquisition costs/availability even
when the structural validator permits respecs. Compare material deviations in
pinned PoB at matched levels, budget and configuration where supported,
distinguishing simulation from actual gameplay. A material regression needs
justification; never invent thresholds, scores or performance claims. Critical
unknowns block recommendation rather than passing on structural checks.

## Historical progression evidence (required when available)

Before authoring, repairing or reviewing any build, manually inspect public
poe.ninja Time Machine windows for the matching patch, league, mode and
archetype. Consider Hour 3, 6, 12, 18, Day 1, later daily/weekly snapshots and
latest as available. Choose relevant windows covering campaign, maps and
endgame; document missing/skipped windows and why. Use actual character levels
and lab/quest/trial milestones, not elapsed league time. Match actual character
levels and milestone conditions. Include pre-lab/ascended class and temporary
leveling skills; final skill/ascendancy filters may exclude them. Prefer
tracking the same characters across windows and several compatible examples per
stage where available, not only the highest-ranked one. Separate variants,
party/twink gear, respecs and luxury gear; do not assume rank implies quality.

For every checkpoint record dated source links, window, level, mode, cohort
size and observed skill/support links, gear/mod priorities, ascendancy, passive
clusters, connecting paths and transitions. Use the heatmap for directional
consensus, not a complete tree or performance proof. Where the owner provides
permitted PoB codes or exports, compare full allocations offline by level and
variant, including jewel/cluster/mastery choices and dependencies where
applicable. Build connected legal paths using pinned facts, check normal
quest/bandit/weapon-set/lab/trial budgets, and compare complete trees and
transitions. Do not mechanically union popular nodes or truncate a late respec
tree. When exact levels are absent, use nearby comparable evidence and
explicitly label the intervening route inferred; level 1 begins from actual
fresh-character state. Use dated alternate sources for gaps, and block when
critical evidence remains unknown. No automated extraction, bulk collection,
internal APIs, authenticated data or redistribution without permission. See
https://poe.ninja/docs/api and [sources.md](sources.md).

## Pinned revisions and upstream synchronization

Use the committed pins on the guide revision, not an upstream head or pending
automation PR. The centralized
[upstream synchronization workflow](../../../docs/upstream-synchronization.md)
proposes independently validated deterministic data and runtime-pin changes; it
does not refresh authored builds or replace historical measurement or
client-probe evidence. Treat review-required movements and failed checks as
review work. A successful current-runtime import check is not a new gameplay
measurement and does not change the original evidence's provenance.
