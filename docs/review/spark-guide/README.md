# Spark guide browser review

Run from the repository root after installing Chromium:

```sh
npm ci
npm run build
npm run poe2:builds:drafts
node scripts/browser/install.mjs
node scripts/browser/spark-guide.mjs
```

For manual review, compile the local draft bundle, start Vite, then open the
local-only route:

```sh
npm run poe2:builds:drafts
npm run dev -- --host 127.0.0.1
```

Open
[`http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft`](http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft).
The local draft is shown only in Vite development mode. Production JavaScript
remains checked for the absence of the draft ID and its checkpoint content.

## What the regression checks

The runner reads expected checkpoint gems, equipment, requirements and
measurements from the compiled draft, authored seed, PoB2 inputs and matching
draft report. It waits for the guide and validated draft badge rather than
capturing the initial loading state, then checks all ten saved states:

- authored short labels, Campaign/Maps/Endgame roots and the two phase metrics;
- authored pros, cons, overview, playstyle tags and gear priorities;
- gem groups, roles, levels and verified colour metadata;
- equipment rarity and any source-supplied requirements;
- every reported measurement and the collapsed measurement-report state;
- exact passive/ascendancy highlights, ordinary/ascendancy/weapon-set counters;
- numbered allocation-order markers, node names, point costs and the refund note;
- the incoming transition binding and the compact availability warning;
- the exact PoB2 code and the absence of developer diagnostics from the normal flow;
- horizontal overflow, sticky Contents navigation and anchor offset below the
  sticky header, tree comparison behaviour and production draft exclusion;
- passive-tree viewport persistence: zoom and pan, then switch backward and
  forward across Campaign/Maps/Endgame steps and confirm the exact viewBox is
  unchanged while allocations update. Fit/All/zoom controls are rechecked after
  the switches.

The runner also captures the PoE 1 catalogue and guide at the same viewports so
the review can compare the two games side by side.

The initial Firefox CLI screenshot that showed “Loading draft evidence...” was
captured before the app's asynchronous imports and evidence hash validation had
settled. Chromium confirms all three committed evidence JSON files load without
network or console errors. Browser inspection also exposed a real decoder defect:
PoB2 emits an active self-closing empty `<ItemSet/>` for the unequipped level-1
scenario, which the decoder rejected. The decoder and regression test now accept
that valid empty item set without synthesizing equipment.

## Screenshots

Viewports are **1365×900** (desktop) and **375×812** (mobile).

- `acceptance-catalogue-*` and `acceptance-poe1-catalogue-*`: catalogue,
  filters and view controls.
- `acceptance-build-card-*` and `acceptance-poe1-build-card-*`: build cards.
- `acceptance-cover-title-intro-*` and `acceptance-poe1-cover-title-intro-*`:
  cover, title, tags and introduction.
- `acceptance-sidebar-*` and `acceptance-poe1-sidebar-*`: sticky step and
  contents navigation.
- `acceptance-this-step-*`: concise goal, changes, trial note and warning.
- `acceptance-equipment-*`: slot priorities and the preserved inventory design.
- `acceptance-passive-tree-*` and `acceptance-poe1-passive-tree-*`: tree,
  legend, counters, numbered order and comparison control.
- `acceptance-ascendancy-*` and `acceptance-poe1-ascendancy-*`: ascendancy
  topology, numbered allocation and node types.
- `acceptance-gems-*` and `acceptance-poe1-gems-*`: gem presentation and colour.
- `acceptance-pob-changelog-*`, `acceptance-changelog-*`: PoB2 copy and the
  expandable changelog.
- `<checkpoint>-<viewport>.png`: full-page evidence for each saved state.

Screenshots are retained here as review evidence, not used as site artwork. The
site uses a sized placeholder instead of restricted Path of Exile 2 artwork.

## Acceptance checklist status (2026-12-05)

| ID | Status | Evidence |
|---|---|---|
| UI-01 | FIXED | Both catalogues import one `TOGGLE_ON`/`TOGGLE_OFF` pair; the browser run compares the selected filter border between games. |
| UI-02 | FIXED | Both catalogues use the shared card/list and direction icon controls. |
| UI-03 | FIXED | Both games render the shared `CatalogueCard`/`CatalogueRow`; the draft card adds only a Draft badge. |
| UI-04 | FIXED | Authored summary and coloured playstyle/defence tags; no generated tags. |
| UI-05 | FIXED | Two measured phase metrics (campaign/endgame), not eight checkpoint labels; no ratings or invented DPS. |
| UI-06 | FIXED | Sized gold-bordered cover placeholder with no restricted artwork. |
| UI-07 | FIXED | Removed the second site header/footer the guide rendered; sidebar structure now matches PoE 1. |
| UI-08 | FIXED | Sticky Contents navigation; responsive scroll margin keeps anchored headings below the sticky header (browser assertion). |
| UI-09 | FIXED | Coloured authored tags below the title. |
| UI-10 | FIXED | Header shows only campaign/endgame phase metrics. |
| UI-11 | FIXED | Shared collapsed changelog renders for authored entries and the empty state. |
| UI-12 | FIXED | Developer diagnostics are opt-in via `VITE_POE2_DIAGNOSTICS=1`; exact code stays in the PoB section. |
| GUIDE-01 | FIXED | Authored, weighted pros and cons backed by pinned scope, not performance claims. |
| GUIDE-02 | FIXED | Authored overview separates playstyle, strengths and trade-offs. |
| GUIDE-03 | FIXED | Campaign/Maps/Endgame roots and short labels; level-42 trial states remain distinct saved checkpoints; Spark acquisition stays conditional. |
| GUIDE-04 | FIXED | Same short labels in both selectors; no overflow at 375 px. |
| GUIDE-05 | FIXED | Verbose transition cards replaced by concise This Step changes and one availability warning; transition id remains bound. |
| GUIDE-06 | FIXED | Authored slot-specific priorities are separate from measured evidence; no invented thresholds. |
| TREE-01 | FIXED | Tree shows an allocated-points/notables badge and a clear whole-tree control. |
| TREE-02 | FIXED | Ordinary, ascendancy, weapon-set 1 and weapon-set 2 counters show allocations against their separate budgets. |
| TREE-03 | FIXED | Compact single-line legend with PoE 2 semantics. |
| TREE-04 | FIXED | Reuses the PoE 1 route derivation: numbered limbs, node names, costs, hover/click linking and a no-refund note. |
| TREE-05 | FIXED | Player-facing allocation IDs replaced by node names, types and instructions; IDs remain in the opt-in diagnostics. |
| TREE-06 | FIXED | Ascendancy start excluded from the spent-point count; node types, duplicates, count and ordered highlights match the pinned topology. |
| GEM-01 | FIXED | PoE 1-style gem table adapted to PoE 2 skill groups. |
| GEM-02 | FIXED | Committed colour metadata derived from pinned `Gems.lua`; neutral fallback for unknown gems and a unit test for both paths. |
| POB-01 | BLOCKED | No published PoB2 paste exists and publishing is outside this draft. The guide offers the exact measured code and states that no external link is available; no URL is fabricated. |

## Ascendancy progression policy

Every two-point Chronomancer award now reaches a major notable:

| Points | Award set | Notable |
|---:|---|---|
| 2 | 54194 Cast Speed + 10987 | Now and Again |
| 4 | 18678 Buff Expiry Rate + 28153 | Phased Form |
| 6 | 43128 Skill Speed/AoE + 10731 | Quicksand Hourglass |
| 8 | 50219 Area of Effect + 42035 | Inevitability |

The pinned geometry connects the ascendancy start to each small passive and
each small passive to its notable, so every pair is a legal two-point branch.
The focused `ascendancy-progression.test.ts` asserts this order, connectivity
and the per-checkpoint totals using the committed tree geometry. PoB2
remeasured all affected states: the first trial rises to 127.015 hit DPS, the
four-point campaign state raises EHP to 4,006.35, and the level-90 eight-point
state raises EHP to 6,775.29 with 3,573 physical max hit. No gates or ratings
were added.

Accepted inventory design and the clearer PoE 2 tree connection lines are
preserved. POE1-01, POE1-02 and POE1-03 remain separate follow-up work.

## Historical independent production-readiness review (#264)

**Historical verdict: STOP** — this review was recorded on 2026-12-05 against master
`6e5c476647a3b72210205242d33cc3f90376e9fd`. This decision keeps the guide
draft-only at that revision; it is not publication approval. The verdict is
historical, not an active performance or publication gate; Build Generation v3
supersedes blanket GO/FIX/STOP decisions. The guide remains a development draft
unless the owner explicitly authorizes publication.

- **#67 trial award evidence is missing.** The ten PoB2 snapshots show modeled
  ascendancy allocations, not player-completed trials or award timing. The
  ordinary-point check from #254 is a separate, source-backed rule: every
  checkpoint in this report is at or below `level - 1`: 8/8 at level 9, 9/9 at
  level 10, 35/35 at level 36, 41/41 at level 42, 65/65 at level 66, 74/74 at
  level 75, 89/89 at level 90, and 99/99 at level 100. This does not establish
  trial awards, weapon-set awards or complete live-client legality.
- **#69 patch-specific availability evidence is missing.** Spark/support
  acquisition timing, exact gear availability, trial access, campaign
  completion and campaign-to-maps access remain unverified for 0.5.0. The
  separately extracted RePoE PoE 2 snapshot reports `0.5.5.10`; it is not
  verified as release-equivalent to the approved `0.5.0` target. PoB2
  measurement and code round-trip do not prove acquisition.
- **Eligibility:** no gates or editorial ratings are claimed. Preserve draft
  exclusion. No human gameplay or live-client validation is claimed.

### Current v3 treatment of those findings

- Trial-earned Chronomancer points are shown only in the saved state after the
  corresponding award; the player keeps the previous tree if a trial has not
  actually awarded those points.
- Spark is conditional on a Tier 1 Uncut Skill Gem offering it. Until then, use
  the equipped weapon's basic attack; keep Spark at a lower eligible gem level
  if character level or Intelligence is insufficient. Supports, Flame Wall and
  Arctic Armour are used only if actually available; Arctic Armour's measured
  reservation is 30 of the modeled 100 Spirit.
- Modeled rare equipment and the Lapis Amulet are examples, not promised drops
  or level-based unlocks. Gear priorities include found-life/resistance
  alternatives, and the level-75 Vaal Gloves and level-90 Spark setup retain
  their actual level/attribute requirements.
- The RePoE `0.5.5.10` snapshot is not treated as proof of `0.5.0` availability.
  The measured numbers below describe only the exact pinned PoB2 configurations;
  they do not prove live-game access or gameplay quality.

Main-agent verification on this revision used the pinned PoB2 v0.23.1 runtime
in scratch directories; both Spark reports were byte-identical to the committed
reports. `builds:check:poe2`, the full test suite, typecheck, build, and the
desktop/mobile browser regression passed. The independent reviewer did not
rerun those checks.

Manual inspection:

```sh
npm run poe2:builds:drafts
npm run dev -- --host 127.0.0.1
```

Open
[`http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft`](http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft).
