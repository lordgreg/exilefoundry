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
- Pin PoE 2 to 0.5.0 / PoB2 v0.23.1 until explicit new patch approval and validation. Spark is a local development fixture, never automatically promoted.
- Use meaningful major checkpoints and transition instructions, stable IDs, exact PoB inputs/measurements, realistic level, gear, gem/support, attributes, Spirit, tree connectivity, ordinary/ascendancy/weapon-set/quest points and respec evidence. Critical unknowns block production. No invented metrics or availability. Broad threshold calibration and comparative route experiments are deferred (#68); do not weaken existing hard verification, signing or publication gates.
- One independent guide review with GO/FIX/STOP; fix material findings and recheck affected evidence, not repetitive review cycles. Keep rating policy and editorial ratings separate from measured facts.
- Reuse existing workflows: daily economy, weekly facts/assets/tree, manual patch dispatch and relevant PR checks. Fail safely, preserve prior good data, separate games, deterministic scratch outputs and independent stale delisting.
- Use only source-specific permitted assets; retain licensing gate and provenance. No game resource extraction or competitor scraping.
- Optional orchestration: only when genuinely useful, split independent tasks with clear file ownership, one integrator and one verification pass. Do not duplicate work or spawn review loops.

## Post-consolidation execution (2026-12-05)

Delivery mechanics are fixed by the
[permanent delivery policy (#282)](./AGENTS.md#permanent-delivery-policy-282-2026-12-05):
`develop` is the integration and DEV branch, `master` is the production
baseline, and only an owner-authorized `v*` tag on validated `master` ancestry
deploys production.

The three-window schedule is retired: #268, #269, #270 and #271 are merged.
Follow the current issue-by-issue priorities and evidence in
[docs/RESET-V2-OPENCODE.md](./docs/RESET-V2-OPENCODE.md), not the historical
overnight plan, and the approved order in
[PLAN.md §8](./PLAN.md#remaining-delivery-order-282). The integrated baseline
does not authorize production publication or close outstanding issues.
#67/#69/#267 and Spark owner review (#74) remain the build priorities; #272/#273
are P1 renderer follow-ups; #259 remains an isolated candidate pending
client/UX evidence; #112/#122 retain local-only artwork safeguards and
unresolved sourcing. #229 and #258 remain deferred until Spark reference
acceptance. Preserve the approved catalogue below, and the v3 contract above.
Use the live Project and AGENTS.md status policy.



### Initial PoE 2 catalogue backlog (2026-12-05)

Prioritize first-guide readiness (#74), then expand incrementally under #258 using the same generator, reviewer and verification workflow. Do not start catalogue expansion until owner acceptance of the Spark reference; thereafter draft independently of production promotion where appropriate. The following nine candidates are the planned catalogue scope, not verified builds or a release commitment.

| Priority | Build | Class | Ascendancy |
|---|---|---|---|
| P0 | Spark (existing pilot) | Sorceress | Existing pilot ascendancy; Stormweaver is a proposed variant |
| P1 | Ice Shot | Ranger | Deadeye |
| P1 | Skeletal Minions (Necromancer-style) | Witch | Infernalist (provisional) |
| P1 | Plants / Entangle | Druid | Oracle |
| P1 | Grim Pillars Spell Totems | Druid | Oracle |
| P2 | Oil Grenade Flameblast | Mercenary | Gemling Legionnaire |
| P2 | Hollow Form | Monk | Martial Artist |
| P2 | Wild Protector Companions | Huntress | Spirit Walker |
| P2 | Djinn Minions | Sorceress | Disciple of Varashta |

Editorial research references: [Mobalytics starters](https://mobalytics.gg/poe-2/starter-builds), [Maxroll starter tier list](https://maxroll.gg/poe2/tierlists/league-starter-build-tier-list), [poe.ninja Forbidden Rites](https://poe.ninja/poe2/builds/forbiddenrites). These are manual research leads, not a verified consensus or permission to scrape. Confirm exact skill names, ascendancies, availability and starter viability against the approved target patch before authoring each guide. Keep the existing Spark pilot intact; do not silently change its ascendancy. Keep the two Oracle guides independent. No patch upgrade or production promotion is authorized by this backlog. Fix concrete usability and correctness problems as they arise; do not reopen deferred speculative infrastructure merely to accommodate this list.


> Revision 27 records the PoE 2 guide decision (D38, §4.1). Revision 25 removed
> the completed phase narratives, spike table and revision history; §11
> summarises that PoE 1 milestone, and §16 records its breadth backlog.
> Revision 26 records the step model (D32–D37) that shipped in 0.79.0:
> §7.1, §8, §9 and §10 describe the three roots and their sub-steps instead
> of the six checkpoint keys.

Verified build guides, with the loot filter as one output instead of the whole
product.

ExileFoundry inherits a static, account-free site that can generate a correct,
build-specific `.filter`. This plan turns the same engine inside out: a **build**
becomes the primary object, and the guide, the PoB code and the filter are all
renderings of it.

Read [PLAN.md](./PLAN.md) first for the constraints that shaped the filter
engine (BaseType namespace, no OAuth, static hosting, deterministic emit).
The existing guide model, PoB tooling, rules, checkpoints, examples and
historical evidence below describe PoE 1. D38 records the approved PoE 2 guide
scope; it does not extend the shipped catalogue to PoE 2.

---

## 1. The problem

Finding a build means hunting across a dozen sites, each with a different
league, patch and gear assumption, and none of them telling you whether the
numbers are real or vibes. Filters are the same problem one layer down —
FilterBlade needs a character import; everyone else guesses from family tags.

## 2. The thesis

> Do not ask a model to invent a build. Read the league, prove the build, and
> let the model write the sentences.

Three sources of truth, each doing only what it is good at:

| Source | Answers | Trust |
|---|---|---|
| Game data (PoB `TreeData`/`Gems`, RePoE), diffed per PoB tag | What changed, what is legal | Machine, exact |
| Hand-curated seeds (`src/builds/*.yaml`), informed by reading public build pages by hand | Which build is worth proving, and its leveling/skill intent | Editorial, gated by the oracle |
| PoB headless (Lua calc engine in CI) | Does *this* build hit the numbers | Oracle, reproducible |
| A model | Why, when to respec, what to press | Draft only, human-signed prose |

Corollaries, each of which is a test in this repo's style:

- **Every number on a page is machine-derived.** Prose states numbers only
  through placeholders resolved from the build JSON (§12.2).
- **Every published build is a PoB code that loads clean**, generated from the
  build JSON, round-tripped through PoB's parser in CI.
- **"Verified" means "passes the published gates"**, with the gate report
  visible on the page. It does not mean "best".
- **SSF is the gate, not a badge.** Trade only changes ordering and upgrade
  paths.

## 3. Competitive position

Checked while picking a name; all three do part of this already.

- **Exile to Exile** — phased guide + in-game filter from official game files
  (PoE2 only today). Closest feature overlap.
- **PoB Redux** — desktop app on PoB's engine with a build optimiser, an AI
  assistant and an MCP server. That is our Phase 3, shipped by someone else.
- **Exile Helper** — PoB's engine server-side, PoB code import/export.

What none of them do: reproducibility and evidence as the product (pinned
patch, gate report, committed build JSON), and no account, no backend, no
runtime network. The differentiator is **"every number is
machine-derived and reproducible"**, not "AI writes guides". The README must
say that, not the reverse.

## 4. Decisions

| # | Decision |
|---|---|
| D1 | Breadth tier: per-ascendancy pages only where a gate-passing build exists. No popularity claims anywhere, because there is no population data (S2–S5). |
| D2 | Verification means passing published gates with a PoB code attached, not a verdict about gameplay quality. |
| D3 | Machine gates decide verification. Human review of prose and editorial ratings does not replace verification (see §4.1). |
| D4 | Spike the public ladder API and re-open PLAN.md §2.3 with evidence. **Closed:** the spike ran (S2–S5) and the recorded decision stands — no ladder ingest of any kind. |
| D5 | No session cookies, ever. Triggered in P0: character trees answer `Forbidden`, so there is no ladder ingest. |
| D6 | PoB pinned as a **CI-only** oracle (Lua). Never in the browser, never a runtime dependency. |
| D7 | Patch facts come from PoB `TreeData`/`Gems` diffs between tags, not from prose changelogs. |
| D8 | SSF is the pass/fail gate for every flagship; trade is a badge on upgrade paths. |
| D9 | Pantheon: one recommended default plus a one-line situational note. |
| D10 | Filter phases stay `leveling \| endgame` × `soft \| strict \| uber`. A true third phase is backlog. |
| D11 | Rename to **BuildPath** (the legacy name; the project is now **ExileFoundry**, see [docs/REBRANDING.md](./docs/REBRANDING.md)). Repo and directory already renamed; the code-side rename is two queued commits. |
| D12 | Nightly **verification** refresh (patch facts + gates, no fetching from pathofexile.com); publisher enforces a 72h age gate per league; weekly re-verification. |
| D13 | Site: rebrand in place at the existing Pages deploy. The multi-game decision keeps one repo and site; sharing the core does not require extracting a package. |
| D14 | Build data: reviewed YAML seeds (`src/builds/`) + pipeline output committed as JSON. |
| D15 | Filter gains `mode=build`; a build's `SlotSpec`s override family/ascendancy. Reuses the existing resolve/emit path. |
| D16 | Leveling gems: reviewed YAML, model-drafted, human-signed. Leveling tree: derived, never invented. No per-act quest-reward table in v1. |
| D17 | Pantheon and bandit data: hand-maintained reviewed YAML. No scraping of poedb. |
| D18 | poe.ninja snapshots stay as the fallback source; `meta:add` stays. |
| D19 | PoB delivery: a PoB **code** plus a copy button and a link to pob.cool/poe1. No `.xml` download. |
| D20 | Gate thresholds live in one YAML the maintainer can tune; calibration run guards against wrong gates in both directions. |
| D21 | Filter output is deterministic **for a fixed preset hash**, not byte-stable across economy deploys — the economy snapshot is part of the preset hash by design. See §7.6. |
| D22 | `verifiedAt` and gate files are rewritten only when a value moves (no daily churn), through a rolling PR. |
| D23 | Gear at each checkpoint is **synthesised** from a reviewed budget file plus per-build overrides, never hand-written per build. Unknown mod ids fail the build (§7.7). |
| D24 | The published PoB code is one full-journey build: every measured step is its own tree, item set and skill set, the notes carry the introduction and step changes, and the code opens on the `maps-red` step. The page says the code opens there and that the gate report is the source of per-step numbers. |
| D25 | `factsHash` covers a **declared** input list per guide section, not every resolvable path. |
| D26 | One build per (main skill, ascendancy). A second seed for a pair is rejected, never published as a near-duplicate under a suffixed id. |
| D27 | The game patch identity comes from the PoB tag. While PoB has no tag for the live patch, nothing is verified and the site says **"waiting for PoB"** rather than verifying against last patch's data. |
| D31 | **No pathofexile.com API calls, ever** — not in CI, not in the browser, not once. Build content is hand-curated; PoE 1 verification uses pinned PoB, not GGG APIs. |
| D28 | Prose is drafted at most twice, then either signed or published as `auto-retry`; breadth pages are `auto-breadth`. A build publishes when its `summary` is `signed` or `auto-breadth`. Every section records its sign-off. |
| D29 | Ascendancy points are explicit per lab: `ascendancyOrder` entries carry `{ node, lab }`, and each checkpoint assumes the labs reachable by that act. |
| D30 | Leveling point budgets are a reviewed per-patch YAML, never derived from quest count at runtime. |
| D32 | Steps are three roots — **Leveling, Maps, Endgame** — each holding authored, ordered sub-steps. A sub-step id is authored, never generated from a trigger, so moving a gem swap cannot rename a URL, a PoB paste key or a calibration key. |
| D33 | `level` on a sub-step is the level it is read **and measured at**; the step covers up to the next sub-step's level minus one. Contiguity from level 1 is enforced by the compiler, so the empty 69–79 stretch the `until` brackets left behind cannot exist. |
| D34 | Six triggers may start a sub-step: `skill`, `support`, `link`, `jewel`, `slot`, `budget`. `level` is the boundary every step has, not a trigger. A trigger naming no kind is a level boundary. Anything the six cannot express is a `reason` line on the nearest sub-step. |
| D35 | A sub-step is measured only when it declares `measure: true`. An unmeasured sub-step requires a `reason` and renders as "not measured"; R2 applies to measured sub-steps. PoB runs do not grow with editorial steps. |
| D36 | `watch` (what changes at this step) is authored inline in the seed. `lookFor` and `crafting` stay in `step-plans.yaml`, keyed by **checkpoint band**; a profile may add a step-id key that wins when two steps share a band and need different advice. |
| D37 | Thresholds are per root band with per-sub-step overrides, and calibration samples **one sub-step per band per build**, so measured steps can grow without silently growing the calibration set. |
| D38 | PoE 2 filters ship first. Verified guides require a separate, reproducible PoE 2 verification pipeline (§4.1). |

### 4.1 PoE 2 guide verification

**Approved, scoped production GO.** The
[multi-game decision](./PLAN.md#11-multi-game-architecture-decision) keeps
filters and guides on the same site but gives PoE 2 independent game data,
patch facts, generated artifacts and build verification.

- The initial supported scope is PoE 2 **0.5.0 (Return of the Ancients)**,
  measured with PoB2 **v0.23.1**
  (`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`). This is the latest published
  PoB2 release checked on 2026-12-02. Later game patches, including 0.5.5h,
  are out of scope until the pinned PoB data is deliberately advanced and
  re-reviewed.
- Restrict verified builds to the eight classes represented by the pinned
  PoB2 tree: Ranger, Huntress, Warrior, Mercenary, Druid, Witch, Sorceress and
  Monk. Only PoB-resolvable skills, supports, tree allocations, items and
  modifiers admitted by the build-generation allowlist are eligible. Fail a
  build closed when required content is unknown or unsupported.
- Publish a PoE 2 guide as verified only with the pinned verifier and matching
  game patch facts. Measure the advertised progression, reproduce the
  results within documented tolerances, and publish a report showing all
  required calibrated gates pass at every measured checkpoint. Publish a
  build code that round-trips through the verifier: what the player imports
  must match the measured configuration. Missing, stale, failed or
  unreproducible evidence means no verified publication. Do not substitute
  PoE 1 data, thresholds or measurements, or publish estimates as verified.
- The [#50 feasibility check](https://github.com/lordgreg/exilefoundry/issues/50)
  established pinned headless PoB2 technical feasibility, repeatability,
  state isolation and fixture agreement with its desktop UI. Treat PoB2 as the
  measurement oracle, as for PoE 1; do not require independent reimplementation
  or client-by-client certification of every calculation. Its output is not
  gameplay validation and does not prove item or quest availability.
- Production authorization is the owner GO recorded in the exact
  [approval comment](https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634).
  The oracle requires that provenance and the frozen version/class/limitation
  scope to match; missing or changed approval data fails closed. This does not
  approve later patches or broader mechanics.
- Keep gate validation (did the build meet the floors?), the deterministic
  checkpoint grade (is the plan ready?) and editorial gameplay ratings (how
  does it play?) separate. Neither a gate result nor a grade is a gameplay
  rating, and ratings never move gates or grades. Follow
  [docs/RATINGS.md](./docs/RATINGS.md#1-three-systems-three-different-jobs).

## 5. PoE 1 requirements

Hard rules — a PR that violates one of these is rejected, same as the existing
"hard conventions" in AGENTS.md.

- **R1** Prose may only state numbers through `{{placeholder}}` tokens that
  resolve from the build JSON (§12.2). Unresolved placeholder or a raw numeral
  outside the allowlist fails the build.
- **R2** No published build without a gate report for every **measured**
  sub-step (§9.3), each evaluated against that sub-step's own gear set. An
  unmeasured sub-step says why in `reason` and shows no numbers of its own.
- **R3** No published build without a PoB code that round-trips through PoB.
- **R4** No build is published in the first 72h of a league. The previous
  league's builds stay visible, stamped "previous patch, unverified". Hand-made
  builds are no exception: the tree may have moved.
- **R5** `src/core/**` stays React-free; the gate report, id derivation and tree
  derivation are framework-free and deterministic.
- **R6** No network in the browser. Build pages read committed JSON only.
- **R7** No cookies or session secrets from any account other than the
  maintainer's own, and none at all if the spike shows trees need one.
- **R8** Every name a filter or a build emits passes the existing registries:
  `known-base-types.json`, `known-classes.json`, `src/meta/skill-names.json`,
  `ascendancies.expected.ts`. Unique item names never reach a `BaseType`.
- **R9** Filters stay ASCII-only, deterministic, LF. Unchanged.
- **R10** A stale build is delisted, not silently kept. Staleness = patch hash
  moved and the build was not re-verified.
- **R11** No request to `pathofexile.com` or `api.pathofexile.com` from this
  project, in any form, at build time or run time (D31).
- **R12** A repaired build never passes itself off as the seed it started from:
  every move is recorded in `repair.added/removed` and the seed tree stays in
  the data, and repair beyond its bound rejects the build (§7.5). The page draws
  the tree the gate measured; the record is read from the data, not from a
  second tree on the page.

## 6. Non-goals

- Publishing unverified PoE 2 guides as verified or making filters depend on
  guide verification (D38).
- A build planner or an in-browser PoB. We link out.
- Editing a published build by hand on the site. Builds are data; changes are a
  PR.
- A second filter phase axis.
- Optimising the whole tree (global optimum). Seed-plus-bounded-repair only.
- Per-act quest-reward gem availability data.
- Mirroring poe.ninja pages or competing with them on profile browsing.

## 7. Architecture

### 7.1 The `Build` object

```jsonc
{
  "schemaVersion": 1,
  "id": "lightning-arrow-deadeye",
  "patch": "3.29.0",
  "pob": { "ref": "2.51.0", "luaJIT": "2.1", "code": "eNq…" },
  "verifiedAt": "2026-12-01T00:00:00Z",
  "provenance": {
    "source": "seed", "league": "covens",
    "seedHash": "…",
    "tags": { "depth": "softcore", "ssf": true }
  },
  "class": "Ranger",
  "ascendancy": "Deadeye",
  "ascendancyOrder": [ { "node": "gathering-winds", "lab": 1 }, { "node": "…", "lab": 2 } ],
  "mainSkill": "Lightning Arrow",

  // Three roots of authored sub-steps (D32-D37). `level` is the level the step
  // is read and measured at; `from` is computed; `band` is the reviewed
  // checkpoint whose budget and gate thresholds it inherits.
  "steps": [
    { "id": "leveling", "sub": [
      { "id": "leveling-1-12",  "level": 12, "from": 1,  "main": "…", "measure": true, "band": "until-12" },
      { "id": "leveling-38-68", "level": 68, "from": 39, "main": "…", "measure": true, "band": "until-68" }
    ] },
    { "id": "maps",    "sub": [ { "id": "maps-red",         "level": 90, "from": 81, "main": "…", "measure": true, "band": "maps-red" } ] },
    { "id": "endgame", "sub": [ { "id": "endgame-pinnacle", "level": 96, "from": 91, "main": "…", "measure": true, "band": "pinnacle" } ] }
  ],
  "bandit": "kill-all",
  "pantheon": { "major": "lunaris", "minor": "gruthkul", "note": "…" },

  // Keyed by step id, so the tree, the gate report and the page agree.
  "tree": {
    "endgame": [12345, 67890],
    "checkpoints": {
      "leveling-1-12": [], "leveling-38-68": [],
      "maps-red": [], "endgame-pinnacle": []
    },
    "respec": [ { "atStep": "leveling-38-68", "taken": [], "dropped": [] } ]
  },
  // The budget each measured step is synthesised from; the shipped JSON carries
  // the resulting items, gems and flasks under gates[<step id>].
  "gearSets": {
    "leveling-1-12":   { "budget": "starting",  "gemLevels": { "main": "…" } },
    "leveling-38-68":  { "budget": "ssf-start", "gemLevels": { "main": "…" } },
    "maps-red":        { "budget": "ssf-week1", "gemLevels": { "main": "…" } },
    "endgame-pinnacle":{ "budget": "trade",     "gemLevels": { "main": "…" } }
  },
  "links": {
    "leveling": [ { "gem": "Lightning Arrow", "supports": ["…"] } ],
    "mapping": [ … ], "bossing": [ … ]
  },
  "uniques": {
    "core": [ {
      "displayName": "Hyrri's Ire",
      "slot": "body",
      "baseType": "Zodiac Leather",
      "ablationDrop": 0.34, "ssfSource": "divination card / …"
    } ],
    "optional": [ … ]
  },
  "config": { "flasks": "declared-uptime", "enabledKeys": ["…"] },
  "gates": {
    "maps-red": {
      "pass": true,
      "thresholds": { "life": 4500, "ehp": 12000, "maxHit": 6000, "dps": 120000 },
      "metrics": { "dps": 141545, "life": 5674, "ehp": 30792, "maxHit": 8729 },
      "failures": []
    }
    // every measured step is required, each with pass: true
  },
  "repair": { "added": [], "removed": [], "evals": 812, "nodeDelta": 8, "status": "within-bound" },
  "guide": {
    "summary":  { "text": "…", "status": "signed", "signed": { "by": "…", "at": "…" },
                  "facts": ["gates.pinnacle.dps", "uniques.core"], "factsHash": "…" },
    "leveling": { "text": "…", "status": "auto-retry", "signed": null, "facts": [], "factsHash": "…" },
    "maps":     { … },
    "bossing":  { … }
  },
  "filter": { "slots": { … }, "phases": ["leveling", "endgame"] }
}
```

Rules:

- **Steps** are the axis: three roots (`leveling | maps | endgame`) over
  authored sub-steps (D32–D37, §9.3). A sub-step carries the level it is read
  and measured at, its gem groups and flasks, an optional `watch`, and
  `measure`; it inherits the reviewed **checkpoint band** at or below its level
  (`src/builds/config/checkpoints.yaml`), which supplies passive points, labs,
  gear budget, gem cap and the gate thresholds. A step that needs its real
  level budget overrides `points`; the thresholds still come from the band.
  The band ids
  (`until-12 | until-28 | until-68 | maps-early | maps-red | pinnacle`) are the
  reviewed budget table, not the guide's step list. A step id is authored and
  stable.
- `tree.checkpoints[step]` is a **subset** of `tree.endgame`, asserted by test
  with valid topological order, for every measured step.
- `gearSets` is keyed by step id and names one `budget`, taken from the step's
  band unless the step overrides it; the items are synthesised from
  `src/builds/gear/<budget>.yaml` (§7.7), so hand-written item sets are never
  needed.
- `uniques[].displayName` may be a unique item name; `uniques[].baseType` is the
  base the filter highlights, and it must be the base `filter.slots[slot]`
  resolves to — asserted by test, so there is exactly one source of truth for
  what the filter shows (R8).
- `config` is what PoB was evaluated with. `enabledKeys` must be a subset of the
  whitelist in `gates.yaml`; a test enforces it, so the XML PoB tested is the
  XML the user imports.
- `filter.slots` uses the existing `SlotSpec` shape, so the filter derives from
  the build the same way it derives from an ascendancy today.
- `gates` requires a key for **every measured step**, each with `pass: true`;
  anything else leaves the build unpublished (R2). An unmeasured sub-step
  carries a `reason` and no gate.
- `gearSets[cp].items` is produced by the synthesiser (§7.7). A build YAML only
  carries overrides — the slot whose base the build actually needs.
- `pob.code` is one full-journey build (D24): every measured step is a
  `<Spec>`, an `<ItemSet>` and a `<SkillSet>`, the active pointers open on the
  `maps-red` step, and `<Notes>` carries the introduction and step changes.
- `pob.steps` lists the measured step ids included in the code.
- `id` is unique across the catalogue: exactly one build per (main skill,
  ascendancy). A second seed for the same pair is rejected, never published as a
  near-duplicate under a suffixed id (D26).
- `ascendancyOrder` entries carry the lab that grants them, and each
  step's **band** `labs` count in `checkpoints.yaml` bounds how many may be
  allocated: the `until-12` and `until-28` bands assume no lab (the normal lab
  lands around level 33), `until-68` assumes labs 1–3, and `maps-early` onward
  assume all four. A gate therefore never evaluates a tree with ascendancy
  points the player cannot have (D29).
- `patch` is the game version of the PoB tag we verified against. With no PoB
  tag for the live league, every build is delisted and the site says **"waiting
  for PoB"** (D27) — verifying against last patch's data would be a silent lie.
- `guide` is **per section** (`summary | leveling | maps | bossing`), each with
  its own `status` (`signed | auto-breadth | auto-retry`), `signed`, declared
  `facts` and `factsHash`. Publication requires `guide.summary.status ∈
  { signed, auto-breadth }`; `auto-breadth` is only valid for a non-flagship
  breadth page, and every other section may be `auto-retry` (D1, D28). The build
  YAML is the authoring home; the JSON carries the resolved values.
- `guide.*.text` is the only model-written field. `factsHash` pins the declared
  facts it was written against; a fact change invalidates that section only.

### 7.2 Pipeline

```
PoB tag diff ──► patch facts (gems, tree, mods)   → src/generated/patch-facts.json
hand-curated seeds (src/builds/*.yaml) — editorial input, reviewed by PR
                                   │
                                   ▼
                    seed ─► PoB oracle ─► verify ─► repair ─► gates
                                   │
                                   ▼
              src/generated/builds/index.json + builds/<id>.json (committed)
                                   │
                 model prose (placeholders) ─► guide.* with factsHash
                                   ▼
                     builds.html / build.html  +  exilefoundry-<build>-*.filter
```

| Script | Job |
|---|---|
| `scripts/builds/patch-facts.mjs` | Diff PoB `TreeData`/`Gems` between two pinned tags; write the fact set. |
| `scripts/builds/pipeline.mjs` | Shared gear synthesis, gem levels, XML serialisation, oracle call and PoB-code encoding. |
| `scripts/builds/verify.mjs` | Seed → one endgame plan → per-step pruning, PoB evaluation, bounded repair, gate evaluation and leave-one-out ablation. |
| `scripts/builds/calibrate.mjs` | Must-pass and must-fail gates in both directions; commits `builds/calibration.json`. |
| `scripts/builds/compile-builds.mjs` | Resolve prose and `factsHash`, compile the seeds to JSON, apply staleness. |
| `scripts/builds/sign-guide.mjs` | Stamp a guide section's sign-off in the seed (`builds:sign`). |
| `scripts/builds/publish-pobs.mjs` | Release only: create the pobb.in paste per build and commit the id map. |
| `scripts/builds/check-pob-code.mjs` | Load every published code in the pinned PoB and compare its counts (`builds:check`). |

`validate-builds.yml` chains patch facts, compile, calibrate, verify and the code
check for the nightly workflow; each script is runnable alone so a failure has a
name. Nothing in the chain touches the network except the pinned
PoB clone (D31). Patch facts are consumed by three things: the gate
evaluator (tree/gem validity), the registry checks (R8), and prose facts. They
also drive delisting (R10).

`builds/index.json` is the only file `builds.html` loads: `id`, name,
ascendancy, main skill, patch, status, `verifiedAt`, tags — about
1 KB per build, capped at 40 published builds. When more than 40 are admissible
the kept set is deterministic: flagships first, then descending gate margin
(`min over checkpoints of measured/threshold`), then id ascending.
`builds/<id>.json` carries the rest and is fetched only on the detail page.

**Patch facts** — `src/generated/patch-facts.json` records the PoB ref, the game
version and content hashes of `TreeData` and `Gems`. Every build stores that
hash, so "verified against a fact set that has since moved" is detectable
offline, without a network call (R10).

**Prose loop** — the prose is authored in the seed (model-drafted, at most two
attempts, §9.1); `compile-builds.mjs` resolves its placeholders, computes
`factsHash` and runs the §12.2 checks. A section that still fails is
`auto-retry`, still placeholder-resolved and still checked. Publication requires
`guide.summary.status ∈ { signed, auto-breadth }`, the latter only on a
non-flagship breadth page; every other section may be `auto-retry` (D1, D28).

### 7.3 PoB oracle

- Pinned to a PoB release tag (`POB_REF`) and a pinned runner image; cloned into
  `.cache/pob`, run with LuaJIT 5.1. Never bundled, never shipped, never
  referenced from `src/`. S1 (§15) gives the working recipe: PoB's
  `runtime/lua` on `LUA_PATH`, `lua-utf8` on `LUA_CPATH`, one warm process, XML
  reload per evaluation. A tag is only acceptable once
  `Classes/CompareBuySimilar.lua` parses under stock LuaJIT — `v2.69.0` does
  not, and a bump must re-check it. The three-line fix is committed as
  `scripts/builds/pob/luajit-compat.patch` and applied by
  `validate-builds.yml`; `lua-utf8` is built there with luarocks, since Ubuntu
  ships no package for it.
- Loads a generated XML, reads `CombinedDPS`, `TotalEHP`,
  `PhysicalMaximumHitTaken`, `Life`, `EnergyShield`, resistances, mana cost and
  unreserved mana.
- The same XML serialiser produces the PoB code for the published page (D19), so
  "what we tested" and "what you import" are the same bytes by construction.
- **Spike criteria (P0), replacing the old latency rule:** (a) pinned PoB loads
  headless at all; (b) two runs produce bit-identical numbers; (c) the *total*
  budget holds — 8 builds × 5 checkpoints × ~200 repair evaluations, target
  under 30 minutes on the CI runner. Latency per single build is irrelevant.
- **Cancel criterion:** if (a) or (b) fails, this plan is rebuilt around a
  pure-TS approximation and "passes gates" becomes "passes our best guess".
  Stop and re-plan.
- **If only (c) fails** — the likely outcome — the fallbacks are, in order:
  keep one long-lived Lua process and reload the XML per evaluation; restrict
  repair to the failing checkpoint only; raise the budget and record the reason
  and the measured rate in §15. Failure of (c) never cancels the feature, it
  changes how much repair search is affordable.

### 7.4 Why there is no ladder ingest

Decided in P0 and meant to stop the question being re-opened. Evidence in §15.

- Character trees answer `{"error":{"code":6,"message":"Forbidden"}}` without a
  session. A session means cookies, which D5 forbids outright — and only ~62% of
  ladder entries are even public.
- What remains reachable is the ladder *list*: rank, level, ascendancy name and
  account. No skills, no tree, no gear. It cannot produce or verify a build.
- The list sits on the official host with published rate-limit headers, but the
  Developer Docs sanction only resources in the API Reference or Data Exports,
  and `/ladders` is in neither. A site whose pitch is "nothing to hide" should
  not carry a standing gray area for a popularity widget.
- So: no ladder calls at all (D31). Build content is hand-curated seeds plus the
  PoB oracle; breadth is gate-only pages with **no popularity claim**. PLAN.md
  §2.3's original conclusion — curated matrix plus lawful data sources — stands,
  now with measurements behind it.

### 7.5 Determinism, identity and repair

Everything below is asserted by tests, because "same input, different site" is
the failure mode that erodes trust in a catalogue.

**Build id** — `slug(mainSkill)` + `-` + `slug(ascendancy)`, e.g.
`lightning-arrow-deadeye`. Stable across runs, leagues and renames, so a
published PoE 1 `build.html#build=…` link retains its identity when PoE 2 is
added.

**Main skill** — declared in the seed YAML, and validated against
`src/meta/skill-names.json` so a typo cannot become a build. One build per
(main skill, ascendancy) (D26).

**Seeds** — `src/builds/<id>.yaml` is the editorial input: main skill,
ascendancy, intended links and gear budget per step, the step tree and prose. It is reviewed by PR like any preset. The pipeline never invents a seed;
it proves, repairs within bounds, and either passes or rejects it.


**Repair** — bounded and deterministic: seeded RNG, candidate order from
`TreeData` id asc; allowed moves are a single node swap, a single support swap,
and a change of candidate base within the same budget line (never a
hand-written item — D23). Every move is recorded in `repair.added/removed`.
Candidate destinations are **unallocated nodes only**. Bound:
`nodeDelta ≤ 10` and `≤ 8%` of allocated points. Status `within-bound` publishes;
`exceeded` rejects the build (R12). The page draws the tree the gate measured;
what repair moved stays in `repair.added/removed` and `repair.seedTree` for
anyone reading the data.

Stop rule: repair halts at the first evaluation where every checkpoint passes,
or at 200 evaluations per checkpoint, whichever comes first. `repair.evals`
counts actual PoB evaluations, so the S1 budget (8 builds × 5 checkpoints × 200)
is the worst case and the recorded number explains any run that hit it.

**Commit discipline** — `verifiedAt` and gate values are written only when a
value moves (D22), through a rolling PR, exactly like `automation/refresh-economy`.

**Leveling checkpoints** — derived by reverse-topological pruning of `endgame`
(drop a node once nothing depends on it) until the allocated count equals the
`points` budget in `src/builds/config/checkpoints.yaml` for that step (the same
table that carries level, labs and gear budget; there is no separate leveling
file). The budget is a human-reviewed per-patch table (D30); deriving it from
quest counts at runtime is what breaks on every league.

### 7.6 Filter determinism

Filters are deterministic **for a fixed preset hash**. They are *not*
byte-stable across days: `presets.json` embeds the economy snapshot, so an
economy tier move changes the hash and the filter (PLAN.md Phase 5). That is the
desired behaviour and the existing sync panel already reports it. P1 acceptance
therefore asserts (a) identical output for a fixed hash, and (b) the build page
displays the hash and header line so a stale file is identifiable.

### 7.7 Gear synthesis

Gates are only as honest as the items PoB evaluates them against, and
hand-writing six item sets per build does not scale to 19 ascendancies.

- `src/builds/gear/budgets.yaml` (`starting`, `early`, `leveling`, `ssf-start`,
  `ssf-week1`, `trade`) describes a budget as **constraints, not items**:
  candidate classes per slot, max affix count, minimum roll tier, ilvl band,
  link count, quality, and forbidden mod families (influence, veiled,
  essence-only, fractured). `profiles.yaml` supplies the bases and affixes each
  archetype actually wears under that budget, so "ssf-week1" means the same test
  for every build.
- `scripts/builds/pipeline.mjs` emits one concrete item per slot: base type
  picked deterministically from the budget's candidates (lowest ilvl, then
  alphabetical), affixes chosen by a reviewed priority list per slot and family,
  rolls at the midpoint of the allowed tier. A profile may add the early offhand
  its archetype needs; without it a caster's "Shield" gem rows pointed at gear
  that was never synthesised.
- `src/builds/gear/eldritch.yaml` adds one Ember and one Ichor implicit per
  armour slot at the red-map and pinnacle budgets. These are implicit modifiers,
  not prefixes or suffixes, and the oracle asserts the parsed implicit count the
  same way it asserts explicit lines.
- **Every synthesised line is validated by effect, not by name.** PoB item text
  carries display mod lines (`+100 to maximum Life`), not mod ids, and it drops
  a line it cannot parse **silently** (S6, §15). So for each line the pipeline
  asserts (a) the item's parsed-mod count rises by exactly one and (b) the stat
  the line claims moves by the expected amount. Either check failing fails the
  build. This is `known-base-types.json` discipline: the game and the oracle
  both fail silently, so we fail loudly.
- Deterministic: seeded by `(buildId, checkpoint)`; no RNG, no network.
- Every synthesised item is rendered on the page as the "budget gear" table, so
  a reader can see what the gate assumed and disagree with it.
- Spike **S6** (§15) is the proof; it ran in P0 and passed.

## 8. Gates

Config lives in `scripts/builds/gates.yaml` (D20), marked `calibrated: true`;
that file is the only source of thresholds and the calibration report hashes it.
The table below mirrors it at 0.79.0:

| Band | Gear budget | Gates |
|---|---|---|
| `until-12` | `starting` (3-link) | life ≥ 250, DPS ≥ 25; resistances not required yet |
| `until-28` | `early` (4-link) | life ≥ 700, DPS ≥ 350; resistances not required yet |
| `until-68` | `ssf-start` (5-link) | resistances capped (75 after penalty), life ≥ 2000, max phys hit ≥ 2000, DPS ≥ 8000 |
| `maps-early` | `ssf-start` (5-link) | resistances capped, life ≥ 3000, EHP ≥ 8000, max phys hit ≥ 4000, DPS ≥ 20000 |
| `maps-red` | `ssf-week1` (6-link) | resistances capped, life ≥ 4500, EHP ≥ 12000, max phys hit ≥ 6000, DPS ≥ 80000 |
| `pinnacle` | `trade` (6-link) | chaos resistance 75, life ≥ 5000, EHP ≥ 14000, max phys hit ≥ 7000, DPS ≥ 125000 |

A measured sub-step applies the row of the band it sits in (D37): the band is
the reviewed budget, the step is where the guide is read. A `dad` profile in the
same file lowers only the damage floor; the defensive gates are unchanged and
the page labels the profile.

**Honest-config whitelist** — one fixed config per archetype, recorded in
`Build.config` and enforced by test: only self-applied buffs, declared flask
uptime, charges only if the build generates them, no enemy debuffs the build
cannot apply, no "target is shocked by someone else".

**Ablation** is leave-one-out: swap one core unique for its rare equivalent,
recalc, record `ablationDrop`. Full subset search is 2ⁿ and is out of scope.

**Calibration runs in both directions** — the gates' own regression test:

- **Every published build is a must-pass observation in every band**: 21 builds
  × 6 bands = 126, each **re-geared by the same synthesiser** (§7.7), including
  the Dad-profile builds. Calibration samples one measured step per band per
  build (D37), so 127 measured steps still make 126 observations. A failure
  means the gate is too strict; re-gearing is what stops a trade-geared build
  from trivially clearing an `ssf-start` gate.
- **10 must-fail builds** (uncapped res at `maps-red`, `until-68` tree at T16,
  no sustain, 4-link at T16, no defensive layer, zero-damage-link swap, and so
  on). A pass means the gate is too loose — the failure that actually publishes
  bad builds.

Numeric comparisons use an explicit tolerance (integers exact, percentages
±1%), and the calibration report is committed.

## 9. The build page

**Guide steps** are three roots — Leveling, Maps, Endgame — over authored
sub-steps (D32–D37, §9.3), mapped onto the two filter phases (§10). A step is a
level window, not a filter phase; the page never calls one a "phase".

| Ask | Where it lives |
|---|---|
| Gems and flasks per step | `steps.<root>.sub[].gems` / `.flasks` (reviewed YAML, gem names registry-checked) |
| Pantheon | `pantheon` — default + situational note |
| Ascendancy 1→4 | `ascendancyOrder`, with lab breakpoints tied to tree checkpoints |
| Optional uniques | `uniques.core` vs `uniques.optional`, split by ablation, with the SSF source |
| Passive tree path | `tree.checkpoints` as an ordered path; `tree.respec` marks the respec boundary |
| Works at every stage | the gate strip: every measured step, each pass/fail; an editorial step is labelled `not measured` and shows the nearest measured step's numbers |
| SSF | the SSF gate result and each core unique's self-found route |
| Filter while leveling | the step's filter download, right where that step starts |

Stale or failed builds render a banner and are excluded from `builds.html`
(R10).

### 9.1 Prose lifecycle

1. **Draft** — the section is written from its declared facts only.
2. **Check** — placeholders resolve, digits stay inside the closed token set,
   `factsHash` matches (§12.2).
3. **Retry once** with the failure text appended; a second failure sets
   `guide.<section>.status: auto-retry`, still checked, marked unsigned.
4. **Sign** — `signed: { by, at }` in the build YAML (authoring home), resolved
   into `guide.<section>.signed` and `status: signed` in the JSON. A build
   publishes when `guide.summary.status` is `signed` or `auto-breadth`; the
   other sections may publish as `auto-retry` (D1, D3, D28).
5. **Invalidate** — when the patch hash or a declared fact moves, the `factsHash`
   stops matching, the build is delisted, and the section must be re-drafted and
   re-signed before it returns. Nothing renders stale prose with new numbers.

### 9.2 Covens Wickerman, step plans and gem quality

- Every seed declares a `stepPlan` profile. `src/builds/config/step-plans.yaml`
  resolves, for every **band**, the **goals** for that step, the **attributes to
  look for** by slot, and the **crafting** recipes that are actually available.
  The compiler validates that every band is covered and that every slot has at
  least one modifier, then emits one plan per sub-step from its band's entry, so
  the page renders a plan under every step it shows.
- Every seed declares a `wickerman.profile`. `src/builds/config/viscera.yaml`
  holds the reviewed Viscera registry and maps each profile to the best item for
  the leveling, maps and bossing phases, one item for each of the four slots
  (head, torso, upper limb, lower limb). The compiler validates the item name,
  its slot and the named tier, then resolves effect, source and area into the
  build JSON; the page renders the four slots for the selected step's phase.
- **Gem quality and Vaal corruption are endgame investments.** They are measured
  and shown only in the `maps-red` and `pinnacle` bands; earlier bands use 0%
  quality and an uncorrupted level cap. A guide built around a Vaal gem may set
  `gemQualityFrom: leveling`, which is the only exception.
- `gateThresholdsHash` covers the band config as well as the gate thresholds, so
  changing quality, gem caps, levels or budgets invalidates the calibration
  report and forces a re-run.

### 9.3 Steps: three roots and sub-steps

The six checkpoint ids were doing nine jobs at once — guide step, URL `step=`,
gate key, tree checkpoint, calibration observation key,
step-plan key, catalogue strip and filter mapping — while `leveling.brackets`
and `leveling.swaps` described the same journey a second and third time. That
is why a gem switch on a level boundary had nowhere to live and ended up as
prose bolted onto "Leveling this step".

`steps` replaces that axis with three roots and authored sub-steps (D32–D37):

```yaml
steps:
  leveling:
    default: { budget: early, gemQuality: 0 }
    sub:
      - id: leveling-1-12
        level: 12
        main: Cleave
        watch: "Cleave carries acts 1-2; keep a mana flask, buy no rare axe yet."
        measure: true
      - id: leveling-28-38
        level: 38
        main: Boneshatter
        trigger: { from: 28, skill: Boneshatter }
        watch: "Boneshatter now, four links only."
        measure: true
```

The compiler proves, in `src/core/builds/steps.ts`:

1. every root has at least one sub-step;
2. ids are unique, and levels ascend inside a root and across roots;
3. the first leveling step opens the character; every other step has a trigger;
4. `trigger.from` is the previous sub-step's level, so no level is uncovered;
5. a trigger names at most one kind, and a `skill`/`support` trigger is usable at
   the step's own level;
6. `main` and every listed gem are usable at `level` — the check the `until`
   brackets could not make, which is how a level-13 reader used to be shown
   Boneshatter in a four-link;
7. an unmeasured step says why, and a measured one never claims a number it did
   not measure.

`watch` is optional: a step that only continues the same setup says
nothing, and the band's step plan carries the gear advice. The reference is
`docs/STEPS.md`.

**Shipped in 0.79.0.** All 21 seeds declare `steps`; `leveling.brackets`
survives only as the pre-migration shape the schema still accepts. The page
reads the tree directly (`stepView`), and if a seed ever has no `steps` it
projects the six bands onto the same three roots, so the navigation is the same
either way. Every number at every pre-0.79 checkpoint is unchanged: the
migration moved structure, not values. Boneshatter is the one build whose split
is authored rather than mechanical — Sunder is the level-28 measurement and the
28–38 switch is its own step, which is why the playtest's "the switch is a pain"
is now a number.

The catalogue's per-checkpoint strip is `gateSteps`, not `steps`: the index
carries a gate summary, and `steps` now means the guide tree everywhere.

## 10. Site

The site is **ExileFoundry** at `https://exilefoundry.app/` with `base: '/'`.
D11 and D13 recorded the earlier in-place rename; the repository,
`package.json`, all page titles, workflows and docs now carry ExileFoundry (see
[docs/REBRANDING.md](./docs/REBRANDING.md)). One production surface: GitHub
Pages, published only from an owner-authorized `v*` tag. Integrated work is
reviewed on `https://dev.exilefoundry.app` (Cloudflare Pages, `develop`) first;
see [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

- `builds.html` — the catalogue: verified builds with the per-step pass/fail
  strip, red-map and pinnacle damage, and links to the guide and its filter. It
  reads `builds/index.json` alone (§7.2) and has no popularity widget, because
  there is no population data (D1, §7.4). A league selector waits for a second
  league to exist.
- `build.html#build=<id>&step=<sub-step id>` — the page above. Hash routes, same
  no-router rule as the builder; `step` holds a sub-step id. An id that no
  longer exists falls back to the first measured step. The `act1…act10` step
  set in the early revisions never shipped.
- `index.html` — the catalogue landing page. Legacy builder hashes forward
  to `filter.html`.
- `filter.html` — the builder, with `mode=build&build=<id>` preselecting a build.
- Filter phase mapping (D10):

| Root | Filter |
|---|---|
| Leveling | `leveling` × `soft` |
| Maps | `leveling` × `strict` in white maps, `endgame` × `strict` from red maps |
| Endgame | `endgame` × `strict` or `uber` |

## 11. Status and next work

**Shipped baseline.** P0–P7 are complete. The catalogue has twenty-one verified
builds across ten ascendancies; every one passes all 127 measured steps, the
calibrated must-pass set is 21 × 6 = 126 observations (one per band, D37), and
the ten must-fail mutations and the unique-ablation probe are green. Patch
facts, delisting, the league window, per-section prose with `factsHash`, the Dad
profile, ratings, season tags and per-build changelogs shipped in 0.69.0. The
first breadth batch (Storm Burst of Repulsion, Poison Ranged Animate Weapons,
Penance Brand, Ice Nova and Smite of Divine Judgement) shipped in 0.75.0. The
step model — three roots, authored sub-steps and bands — shipped in
0.79.0.

The PoE 1 breadth plan at that revision was to prove the 10 remaining builds
in §16 through the same chain. A build that does not pass every gate stays a
draft and is not published (R2). PoE 2 is separate work under D38, not a new
phase of that PoE 1 pipeline.

## 12. Testing

### 12.1 Behaviour

- Gate report golden per build, with the pinned PoB ref, LuaJIT version and
  runner image recorded in the golden's header; numeric tolerance explicit.
- Tree subset test: every measured step's tree ⊆ `endgame`, connected from the
  class start, with a valid allocation order.
- Repair record test: every checkpoint publishes `evals`, `nodeDelta` and a
  `within-bound`/`exceeded` status; the pure bound, score and seeded shuffle are
  tested without Lua.
- Calibration test: the committed report's hash matches the current thresholds,
  every must-pass passes, every must-fail fails for its named defect, and the
  unique-ablation probe parses real mods and records a drop.
- Step test: ids are unique, levels ascend inside and across roots, only the
  first leveling step omits a trigger, `trigger.from` is the previous level, a
  trigger names at most one kind, `main` and every listed gem are usable at the
  step's level, and an unmeasured step has a reason.
- Gear-slot test: every gem group's slot exists in that checkpoint's gear, with
  `Shield` mapped to PoB's `Weapon 2`.
- Jewel-pin test: every `tree.jewels` entry points at a socket in the checkpoint
  tree and the pin count equals the socketed jewel count.
- Eldritch test: endgame body/helmet/gloves/boots carry one Ember and one Ichor
  implicit, and the oracle's parsed-implicit count matches what was written.
- Lab test: no checkpoint below level 33 assumes a lab, and no checkpoint
  assumes more ascendancy nodes than its lab budget can grant.
- Content test: every build has at least five weighted pros and cons, every
  displayed gem has a description or effect line, and every pantheon/bandit id
  resolves to the reviewed registry.
- Asset test: every published build has a generated 16:9 header WebP, a plain
  `.pob` asset equal to the PoB code, and a pobb.in link whose code hash still
  matches.
- Ascendancy test: the full graph resolves for the build, every chosen node
  exists in it, and every node has an effect line.
- Tree-focus test: `focusPoint` centres an edge node and stays inside the
  constellation, like the pan/zoom invariants.
- PoB round-trip: JSON → XML → code → PoB parse → same tree, links, item count.
- Registry tests: gems, bases, ascendancies, pantheon ids and bandit ids all
  exist in the reviewed registries; no unique name in any emitted `BaseType`.
- Catalogue invariants: ids are unique and match (main skill, ascendancy); no
  two builds share the pair (D26).
- Ascendancy points: every `ascendancyOrder` entry carries `lab ∈ 1…4`, each
  node appears once, and no checkpoint allocates more labs than its `labs`
  count in `checkpoints.yaml` (0 at `until-12` and `until-28`, 3 at `until-68`,
  4 from `maps-early` on).
- Determinism: two full runs over the cached input produce byte-identical
  `builds/` output **excluding `guide`**. Prose is model-written and is not part
  of the nightly chain; it is regenerated and signed as an explicit step (§9.1).
- PoB lag: with no PoB tag for the live patch, the catalogue renders the
  "waiting for PoB" state and publishes nothing (D27).
- Filter: existing golden/audit suites extend to `mode=build`.
- Seeds: every `src/builds/*.yaml` validates against the schema and resolves to
  exactly one build; an orphan seed or an orphan generated build fails the build.
- Calibration: every published build is a must-pass observation in every band
  (21 × 6 = 126, including the Dad-profile builds), plus the ten must-fail
  mutations and the unique-ablation probe.

### 12.2 The prose claim check (R1)

Prose is markdown with `{{path|format}}` placeholders, e.g.
`{{gates.pinnacle.dps|dps}}` → `2.31M`. Formats are a closed set, each with one
rounding rule:

| Format | Renders |
|---|---|
| `dps`, `k` | `2.31M`, `12.4k` (two decimals under 10, one above, unit suffix) |
| `int` | `1234` (no separators) |
| `pct` | `34%` (integer) |
| `link` | `6-link` |
| `lv` | `20/20` |
| `res` | `75%` |
| `tier` | `T16` |
| `act` | `Act 5` |
| `patch` | `3.29.0` |

- Every placeholder must resolve, or the build fails.
- Prose may contain digits only inside a **closed token set**: `{{…}}`
  placeholders, `T<n>`, `<n>-link`, `<n>/<n>`, `Act <n>`, a patch version,
  `+<n>`. Anything else fails — `T16` and `6-link` are the two that a naive
  digit scan would otherwise flag on every valid draft.
- **`factsHash` covers declared inputs, not every path.** Each guide section
  declares `facts: [gates.pinnacle.dps, uniques.core, …]` in the build YAML, and
  the hash covers only those. Adding a new gate metric must not invalidate every
  prose file in the catalogue.
- Prose whose hash no longer matches its declared facts is rejected, not
  silently rendered.

## 13. Risks

| Risk | Mitigation |
|---|---|
| PoB oracle not usable headless | S1 cancel criterion; re-plan before P1 |
| Character → PoB mapping lossy | S4 spike; round-trip assertion |
| Model prose drifts from facts | placeholders + `factsHash` (R1) |
| Gates too strict / too loose | calibration in both directions |
| Optimiser overfits or drifts | bounded repair, `nodeDelta` and the seed tree kept in the data (R12) |
| "Best build" expectation | gate report + reproduction steps on every page |
| Seeds reflect the maintainer's taste, not the meta | gates decide publication; no page claims popularity (D1); breadth only where a build passes |
| League launch breaks everything | 72h gate (R4), delist on patch bump, keep-last-good |
| Two filters for one build | one object; builder `mode=build` reads the same JSON |
| PoB licence / vendoring | CI-only clone at a pinned tag; no PoB code in `src/` or the bundle |
| Golden brittleness | pinned image + PoB ref, explicit tolerance |
| `builds/` monolith too big | index + per-build JSON (§7.2) |
| Rename breaks old links | accepted (D11); changelog note |

## 14. Open items

- **Breadth depth** (D1): the 10-build backlog in §16 is the next breadth pass.
  Publish only the ones that pass every gate, and keep popularity claims off the
  site; the external signals are editorial input, not page copy.
- **True third filter phase** (D10): ~18 new preset entries, goldens, audit
  expectations, filenames. Only if the two-phase mapping proves awkward.
- **Per-act quest-reward gem data** (D16): still dropped from v1.
  `src/builds/config/gem-sources.yaml` carries a reviewed per-gem supplement for
  the gems RePoE omits or gets wrong; a full per-act table is only worth it if
  the bracket list proves too coarse.
- **Gate numbers**: the §8 defaults are calibrated. Further tuning is a
  calibration run (must-pass and must-fail), not an open design question.

## 15. Completed evidence

The P0 spikes are closed:

- **S1 pass** — PoB `v2.69.0` loads headless under LuaJIT 2.1 and returns the
  measured stats; repeated loads are identical; the warm-process rate is about
  0.141 s/evaluation. The three Luau-syntax lines in
  `Classes/CompareBuySimilar.lua` are fixed by the committed compat patch.
- **S2 pass / S3 fail / S4 blocked / S5 drop** — the ladder list is reachable,
  character trees answer `Forbidden`, and the official-host route is not in the
  sanctioned API reference. No ladder ingest follows (D31, §7.4).
- **S6 pass** — PoB item text carries display mods, not mod ids. Gear synthesis
  asserts parsed-mod count and stat delta per line, so a silently dropped line
  fails the build.
- **Calibration** — 126 must-pass observations (21 builds × 6 bands), ten
  must-fail mutations and one unique-ablation probe are green.

The full spike output and pre-0.69 revision history remain in git history and
`CHANGELOG.md`.

## 16. Backlog — the 10 remaining builds for 3.30 Covens

The first breadth batch shipped in 0.75.0: Storm Burst of Repulsion, Poison
Ranged Animate Weapons, Penance Brand, Ice Nova and Smite of Divine Judgement
are in the catalogue with their gate reports and PoB codes. The ten seeds below
are the rest of the pass. It is deliberately a backlog, not a popularity claim:
each seed must still pass the gates in §8 before it publishes (D1, D2).

**Selection filter.** Patch 3.30 Covens only; no Standard and no 3.29-or-older
builds. Signals are the Maxroll 3.30 league-starter tier, live poe.ninja Covens
play share, YouTube guide views (aggregated by poebuilds.cc), and official
forum/Mobalytics coverage. Views are the highest single 3.30 guide or series
found, rounded.

| # | Seed id | Build | Class / ascendancy | Family | Main skill | Signals | Source |
|---|---|---|---|---|---|---|---|
| 1 | `static-strike-guardian` | Static Strike Guardian | Templar / Guardian | melee | Static Strike | 5.6% SSF; **270k views** | [YouTube](https://www.youtube.com/watch?v=MI3e0Gz6R6s) · [Reddit](https://www.reddit.com/r/PathOfExileBuilds/comments/1xtf3nx/my_330_static_strike_guardian_leaguestarter/) |
| 2 | `ethereal-knives-massacre-elementalist` | Ethereal Knives of the Massacre | Witch / Elementalist | caster | Ethereal Knives of the Massacre | 4.1% Covens; ~76k views | [poe.ninja](https://poe.ninja/poe1/builds/covens?class=Elementalist&skills=Ethereal+Knives+of+the+Massacre) · [Mobalytics](https://mobalytics.gg/poe/builds/ignite-ethereal-knives-elementalist-build-league-starter-to-endgame) |
| 3 | `incinerate-venting-elementalist` | Incinerate of Venting | Witch / Elementalist | caster | Incinerate of Venting | 3.6% SSF; 119k views | [YouTube](https://www.youtube.com/watch?v=2NYMoUk7LIM) |
| 4 | `earthshatter-luminary` | Facebreaker Luminary | Scion / Luminary | melee | Earthshatter | Maxroll **S**; 32k+ views | [Maxroll](https://maxroll.gg/poe/build-guides/facebreaker-luminary-league-starter) · [YouTube](https://www.youtube.com/watch?v=mPJxGsFCZZA) |
| 5 | `scorching-ray-immolation-chieftain` | Scorching Ray of Immolation | Marauder / Chieftain | caster | Scorching Ray of Immolation | 3.1% Covens; 80k views | [Mobalytics](https://mobalytics.gg/poe/builds/cws-chieftain-3-30-emiracles) · [pobarchives](https://pobarchives.com/build/pWBkU3QX) |
| 6 | `tornado-shot-deadeye` | Tornado Shot | Ranger / Deadeye | bow | Tornado Shot | ~4% snapshot; 133k views | [poe.ninja](https://poe.ninja/poe1/builds/covens?skills=Tornado+Shot) |
| 7 | `divine-retribution-gladiator` | Divine Retribution | Duelist / Gladiator | caster | Divine Retribution | 2.1% Covens; 124k series views | [YouTube](https://www.youtube.com/watch?v=OBWHGBy70xw) · [poe.ninja](https://poe.ninja/poe1/builds/covens?class=Gladiator&skills=Divine+Retribution) |
| 8 | `lightning-tendrils-eccentricity-elementalist` | Lightning Tendrils of Eccentricity | Witch / Elementalist | caster | Lightning Tendrils of Eccentricity | 2.5% Covens; 97k views | [YouTube](https://www.youtube.com/watch?v=sOKiVtyhb8M) |
| 9 | `toxic-rain-pathfinder` | Toxic Rain | Ranger / Pathfinder | bow | Toxic Rain | ~5% snapshot; 61k views | [Mobalytics](https://mobalytics.gg/poe/builds/toxic-rain-pathfinder) · [YouTube](https://www.youtube.com/watch?v=GsDMr2NZRao) |
| 10 | `venom-gyre-trickster` | Venom Gyre | Shadow / Trickster | hybrid | Venom Gyre | ~2% snapshot; 157k views | [YouTube](https://www.youtube.com/watch?v=zZEUXtXnKmE) |

**Already covered, so excluded.** Righteous Fire, Lightning Arrow, Cyclone,
Boneshatter, Flicker Strike, Arc, Summon Raging Spirit, Summon Skeletons, Raise
Spectre, Animate Weapon (melee), Absolution, Ice Shot, Winter Orb, Essence Drain
and Summon Stone Golem, plus the five builds shipped from this backlog in
0.75.0. Near-duplicate variants also excluded: Cyclone of Tumult, Flicker Strike
Berserker, Forged Frostbearer and Wretched Defiler Spectres, and Poison SRS.

**Suggested batches.** Two batches of five keep the pipeline runs reviewable:

1. **SSF/attack** — Static Strike, Incinerate, Lightning Tendrils, Toxic Rain,
   Venom Gyre. Toxic Rain reuses `bow`; Venom Gyre needs a claw profile or a
   reviewed filter override.
2. **Special gear** — Facebreaker Luminary, Scorching Ray, Ethereal Knives,
   Divine Retribution, Tornado Shot. Facebreaker is unarmed (no weapon slot) and
   needs a reviewed profile/override; Scorching Ray can reuse `rf`; Tornado Shot
   reuses `bow`.

**Per-seed acceptance.** Each new seed must:

- validate against `src/presets/schema/build.schema.json`;
- carry `season: covens` and a changelog entry whose newest season matches;
- pass every measured step, or stay a draft with its failures named;
- publish one full-journey PoB code and a matching `.pob` asset;
- add six must-pass calibration observations, one per band (126 → 186 across 31
  builds), and re-run the must-fail set;
- not duplicate a `(main skill, ascendancy)` pair (D26);
- carry generated 16:9 header art and one pobb.in paste at release.

`src/builds/config/league.yaml` and the repo's `covens.yaml` snapshot are from
league start. The live poe.ninja top ten has moved since (RF 4.8%, EK 4.1%,
Cyclone of Tumult 3.5%, Void Shockwave 3.1%, Scorching Ray 3.1%); refreshing the
snapshot with `npm run meta:add` is a separate task and is not required to start
these seeds.

### Leveling seed truth (superseded in 0.79.0)

0.77.0 resolved a step into "use this, switch at that level" from the gem level
table, which exposed brackets that listed a skill the character could not hold
yet. The step model (D32–D37, §9.3) removes the class of bug: `main` and every
listed gem are validated against the step's own level at compile time, and a
switch is its own sub-step instead of a card inside one long bracket. The
per-seed history is in `CHANGELOG.md`.

## 17. Links

- Builder: https://exilefoundry.app/filter.html
- Builds: https://exilefoundry.app/builds.html
- Loot simulator: …/demo.html
- Behaviour audit: …/filter-audit.html
- Changelog: …/changelog.html
