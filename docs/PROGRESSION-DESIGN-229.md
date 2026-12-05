# Build progression model: research and design

> **Reset v2 (2026-12-04):** This historical design remains evidence. The PoE 2 delivery contract is now in #67, #70 and #74; #71 owns rendering, #69 lifecycle. Broad numerical calibration and mandatory competitor-route comparisons are deferred; retain essential hard legality checks and existing production promotion safeguards. No arbitrary checkpoint count or invented performance floors. #229 retains unresolved PoE 1 progression audit only; reviewed scope obligations from #243 remain applicable.

**Issue:** [#229](https://github.com/lordgreg/exilefoundry/issues/229)
**Status:** Research and design proposal; no production contract or implementation approved by this document
**Repository revision audited:** `6166fc6b498db7a2d272380c9ed3a748cfdd4712` (master, 2026-12-04)
**Research date:** 2026-12-04

## Executive summary

ExileFoundry should treat progression as a connected player journey made of two
different authored things:

1. **Major checkpoints** are fully specified build snapshots. They are the
   states that can be independently validated and, where inputs and policy
   support it, measured.
2. **Transitions** are the instructions that get a player from one checkpoint
   to the next. They name actions, prerequisites, availability evidence,
   rationale, fallback and evidence status. A transition does not need its own
   PoB snapshot.

The shared contract should describe identity, order, scope, state-to-state
continuity, prerequisites and evidence provenance. It must not impose
game-specific numerical thresholds or assume that a PoB-valid state is
obtainable in a real campaign. PoE 1 and PoE 2 adapters own their mechanics,
point currencies, unlock rules, supported measurements and calibrated gates.

The immediate gap is not merely the Spark draft's two checkpoints. It is the
absence of a validated, authored bridge explaining how a player gets from the
opening build to campaign completion and from there into maps. The draft's
exact level-42 and level-90 PoB inputs are useful evidence for those two
snapshots only; they do not establish the intervening journey. Do not
interpolate performance or infer availability between them.

**Recommendation:** accept this model as the design target, then implement it
through existing PoE 2 schema, validator, gate, lifecycle, renderer and skill
workstreams rather than a parallel pipeline. Issue #229 owns the cross-cutting
progression contract and integration acceptance; existing issue owners retain
their specialized validator, calibration, lifecycle, skill and UI deliverables.
Do not change published PoE 1 IDs, measured outputs, calibrated profiles or
gate aliases as part of the initial implementation.

## 1. Scope and evidence boundaries

This is an audit and design document. It does not change schemas, validators,
skills, seeds, generated files or published builds. It does not assert that a
specific intermediate Spark build is legal, playable, available or measured.

The repository's production target at the audited revision is PoE 2 version
`0.5.0` and PoB2 `v0.23.1`. The external guide pages inspected during this
research show `0.5.5` content. Their progression presentation is useful
inspiration, but their skill unlocks, trees, items, balance, thresholds and
specific advice are not evidence for the pinned target.

Use the following vocabulary consistently:

| Term | Meaning |
|---|---|
| Guide scope | The journey promised by a guide: campaign, campaign-to-endgame, or endgame-only. |
| Major checkpoint | A complete authored state, with stable identity and its own validation/evidence status. |
| Transition | An authored set of player actions and conditions between states. It may be textual and evidence-backed without being separately measured. |
| Trigger | The event or condition that makes a checkpoint/transition applicable. A trigger is not an identity. |
| Guard | A deterministic structural or legality condition that can be evaluated from supported inputs. |
| Performance gate | A version-specific threshold with a defensible, calibrated evidence basis. |
| Availability evidence | Evidence that a skill, support, item, reward, passive or respec is obtainable at the claimed stage and under stated assumptions. |
| Unmeasured / uncalibrated | Explicit evidence states, not passes and not implied by absent fields. |

## 2. Research method and external guide observations

Pages were inspected as rendered public text on 2026-12-04. They were not
scraped behind access controls. No text or art is reproduced here.

| Source | Inspected guide | Displayed version/date | Progression observations | Limits for ExileFoundry |
|---|---|---|---|---|
| Mobalytics | [Grenades Gemling League Starter (Level 1 to Endgame)](https://mobalytics.gg/poe-2/builds/deadrabbit-grenades-gemling-league-starter) | Page says PoE 2 `0.5.5`, updated Nov 24, 2026 | Explicit sections for Act 1, Act 2, Acts 3/4, interludes, early/mid/uber endgame. Introduces skill links and action guidance by stage; explains a single skill-family approach and ascendancy synergies. | Later patch than pinned target. Guide claims of power, smoothness and performance are publisher/author claims, not independently verified evidence for this repo. |
| Maxroll | [Lightning Spear Amazon Build Guide](https://maxroll.gg/poe2/build-guides/lightning-spear-amazon) | Page says `0.5.5 The Forbidden Rites`, updated Dec 4, 2026 | Separates Campaign, Maps, Endgame and Aspirational loadouts. Offers practical upgrade priorities, weapon-specific recommendations, multi-weapon-set instructions and explicit equipment/skill transitions. | Later patch. Page's stage labels and recommendations do not establish 0.5.0 item/gem availability or calibrated thresholds. |
| PoE Vault | [Oil Barrage Druid Leveling Build](https://www.poe-vault.com/poe2/druid/shaman/oil-barrage-leveling-build) | Page's leveling guide links an Oil Barrage Shaman endgame guide labelled Patch 0.5.5; inspected Dec 4, 2026 | Clearly differentiates opening spell setup, intermediate boss/clear tools and later Oil Barrage enabling transition. Four tree progression tabs are described, with act-specific skill setups, ascendancy timing and a handoff to a distinct endgame guide. It also names complexity, gear dependency and “do not switch yet” conditions. | Page has a later-patch endgame companion. Listed unlocks, character levels, mechanics and gear are not accepted as target-patch proof. |

### Transferable usability lessons

- Organize around changes that matter to a player, not uniform level intervals.
- Make current skill/loadout and the next required action obvious.
- State why a swap is enabled and when to wait; give a fallback for missing
  gear, reward or prerequisite.
- Keep campaign and endgame configurations distinct where they have different
  skills, equipment assumptions or play patterns.
- Use an explicit handoff between a leveling guide and a separate endgame guide.
- Show tree, skill and equipment changes together when they are one transition.
- State complexity and dependency costs rather than hiding them.

These are usability patterns only. The competitor pages also illustrate a
common evidence gap: guide prose can be detailed without binding every stage to
reproducible, patch-pinned evidence. ExileFoundry must not infer verification
from detail or presentation quality.

## 3. Repository audit at pinned revision

### 3.1 PoE 1 progression model

The PoE 1 model is substantially more developed and should be treated as a
compatibility constraint:

- `src/builds/config/checkpoints.yaml` defines reviewed per-patch point,
  ascendancy-lab, budget, gem and enemy-level context. Comments explicitly
  distinguish a measured checkpoint from a player guide step and warn against
  measuring a low-level character against an endgame enemy.
- Build seeds author nested `steps.leveling`, `steps.maps` and
  `steps.endgame`. Each step has a stable explicit ID, level, skill/loadout,
  optional `trigger`, `watch` and `measure` status. Trigger kinds include
  skill, support, link, jewel, slot and budget.
- `docs/STEPS.md` records that steps are ordered, level ranges are derived from
  adjacent steps, measured steps receive PoB evidence, and unmeasured editorial
  steps must not display borrowed metrics as if their own.
- `src/builds/config/step-plans.yaml` shares gear/action guidance by checkpoint
  band, while seeds can author stage-specific plans. The guide renderer uses
  the same step identity for guide, URL, tree, gate, plan and filter mapping.
- `agents/skills/poe-build-generator/SKILL.md` already requires playable
  snapshots, real deltas, per-step gates, transition timelines, gem
  acquisition, tree/gear progression and evidence-backed reporting.
- `agents/skills/poe-guide-reviewer/SKILL.md` requires independent review of
  leveling route, transition levels, gear, checkpoints, claims and unknowns;
  passing gates are not treated as proof of quality.

The two requested PoE 1 regression guides demonstrate an eight-step authored
spine (four leveling, three mapping, one pinnacle) in different ways:

| Guide | Authored steps | Notable progression evidence at this revision |
|---|---:|---|
| `src/builds/boneshatter-juggernaut.yaml` | 8 | Explicit Sunder and Boneshatter transitions; level-38 transition avoids requiring Boneshatter before its stage; white-map 5-link, yellow-map 6-link, red-map budget and pinnacle handoffs are separate. |
| `src/builds/meta-storm-burst-repulsion-hierophant.yaml` | 8 | Rolling Magma/Holy Flame Totem, Firestorm bridge, base Storm Burst totem, post-campaign transfigured gem, later crit and endgame minmax transitions. Guide copy describes the intermediate skill route. |

This is not evidence that every PoE 1 seed has equivalent coverage. The site
convention in these examples has eight steps, not a universal six-state rule.
Any discrepancy between historical “six checkpoint” language and actual
step-plan/gate bands must be resolved from current canonical data, not by
renaming existing IDs or assuming those bands are the guide structure.

`docs/REPULSION-BENCHMARK.md` records an eight-checkpoint progression replay,
missing external yellow-map reference, incompatible comparisons and explicit
limitations. It is a useful precedent for saying “unknown” instead of
inventing a reference state.

### 3.2 PoE 2 progression model and evidence

PoE 2 has an authored progression array in
`src/poe2/builds/schema/build.schema.json` and `src/poe2/builds/types.ts`.
Current entries require stable-looking IDs, an order, `campaign` or `endgame`
kind, trigger text and description; optional fields carry gates, expected tree
nodes, gems, equipment, weapon-set allocation, respec evidence and PoB code.
The model is already distinct from PoE 1 but currently makes each progression
entry a checkpoint-like object. It does not independently model the transition
instructions, prerequisites, availability evidence, fallback, mandatory vs
optional actions, or transition status described in this proposal.

At this revision:

- `src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json` has two
  authored entries: `campaign-level-42` and `endgame-level-90`.
- The second state has extensive exact tree, skill, equipment and PoB code
  detail. The seed and its notes explicitly limit what PoB2 proves.
- The two snapshots do not give a new player an authored stage-by-stage
  path from character creation through campaign completion. They do not prove
  the availability or legality of any interpolated intermediate setup.
- `src/poe2/builds/draft-evidence.ts` and `catalogue.ts` bind exact code,
  hashes, checkpoint order, node IDs and weapon-set allocations; the production
  catalogue requires verified lifecycle/evidence, gate checks and human
  evidence. These are valuable integrity/promotion guards, not completeness
  checks for a player-usable journey.
- `loadout-validation.ts`, tree validation and progression validators consume
  pinned data and are being expanded under #67. The audit must not duplicate
  their canonical checks.
- PoE 2 calibration proposal/report explicitly separate unsupported
  progression/availability questions from calibrated gate claims. Calibration
  must not be tuned to force Spark to pass.
- `docs/poe2/spark-skill-equipment-progression.md` and related Spark documents
  record candidate experiments and equipment/skill reasoning. Experiments
  are not automatically campaign-valid states, production evidence or
  availability proof.

### 3.3 Guards and validation already present or in flight

| Concern | Existing component / dependency | Design implication |
|---|---|---|
| PoE 2 schema and typed checkpoint identity | #66 closed; JSON schema and `types.ts` | Extend existing model only after contract acceptance; preserve authored IDs and game separation. |
| Measured tree equality, topology, order, budgets, weapon sets and respecs | #67 open; PoE 2 tree/progression validation | Reuse the canonical validator. Unsupported award/legality checks remain blocking unknowns rather than a pass. |
| Performance thresholds and evidence quality | #68 open; PoE 2 calibration | Consume only calibrated, patch-specific thresholds. Do not define new numbers here or copy PoE 1 floors. |
| Build lifecycle, hashes, draft/production separation | #69 open; gate-independent work in progress | Keep candidate progression draft-only until relevant lifecycle checks and independent review pass. |
| Guide layout and player-facing progression | #71 within #45 | Put labels, deltas and transition presentation into the existing guide surface; no parallel renderer. |
| Skill validation | #70; active draft PR #193 | Coordinate edits to skill contracts and validation tests; this design branch intentionally changes neither. |
| PoE 1 invariants | `docs/STEPS.md`, build compilation, tests and golden outputs | Preserve stable step IDs, output bytes, aliases and measured reports unless separately authorized and reverified. |

## 4. Proposed canonical two-level progression model

### 4.1 Major checkpoint

A major checkpoint is a complete **state**, not an instruction. It should
continue to use a stable authored ID independent of trigger, level or item
name. It should carry:

- game and patch/pinned-data identity;
- guide scope and ordered phase;
- stable ID and explicit trigger/trigger evidence;
- expected level as a justified value or range (not a fabricated precision);
- complete build identity: class/ascendancy and applicable tree, weapon-set,
  skill/support, Spirit/resource, gear and attribute state;
- predecessor checkpoint(s), so continuity can be evaluated;
- exact verification input/report/code digests where the game pipeline
  supports them;
- structural/legality guard outcomes with provenance;
- applicable performance gate profile and explicit status (pass, fail,
  uncalibrated, unmeasured, unsupported);
- authored explanation of why the state is a meaningful player milestone.

Some of these fields already exist in each game. This list describes the
semantic contract, not a direction to duplicate fields or add every field to a
single shared schema.

### 4.2 Transition instruction

A transition connects a predecessor state to a successor or, for a single
checkpoint guide, explains an action within that scope. It should state:

- stable authored transition identity, independent of trigger text;
- source and destination checkpoint IDs where both exist;
- action(s): skill/support swap, equipment/stat upgrade, passive allocation or
  respec, weapon-set change, ascendancy/reward, campaign/endgame handoff;
- mandatory or optional status and the condition under which it is needed;
- prerequisites and earliest valid trigger, preferably a game event or
  acquisition event rather than a bare guessed level;
- availability evidence and its patch/version scope;
- reason/power spike, expected user-visible effect, and “do not switch yet”
  guidance when relevant;
- fallback if a prerequisite/item is unavailable;
- changed state dimensions (gems, tree, gear, attributes/resources, etc.);
- evidence/validation status and source provenance.

Transition language must distinguish deterministic requirements from
recommendations. A required unique item with no realistic acquisition path is a
blocker, not an ordinary upgrade suggestion.

### 4.3 Transition execution semantics

A transition is an **executable ordered path**, not a prose assertion that
valid-looking endpoints imply a valid route. Each path consists of one or more
ordered actions. Every action records its preconditions, state changes,
postconditions, timing and supporting evidence. The transition identifies its
source, destination and all intermediate states where the player must act or
play.

The validator/reviewer contract should enforce these semantics:

1. **Start from the exact predecessor.** Apply actions in declared order to
   that state; do not validate from an unspecified generic leveling setup.
2. **Check preconditions immediately before each action.** Include level or
   campaign event, quest/reward/vendor access, attributes, resources, gear,
   passive points, respec access and conditions established by earlier actions.
3. **Check each resulting state.** After every separately executed action,
   validate the resulting configuration against supported hard guards. Group
   steps only when they are one mechanically atomic in-game operation; name
   that boundary and cite evidence. Authors cannot declare a sequence atomic
   merely to hide an invalid intermediate state.
4. **Require playable-boundary validity.** Every state in which the character
   must move, fight, enter a zone or otherwise continue play must satisfy all
   applicable hard legality guards. If an action temporarily removes a skill,
   weapon, attribute source or passive needed for play, the sequence is invalid
   unless the game supports the whole sequence as one atomic operation. “Do
   not enter combat until complete” is acceptable only for a bounded,
   mechanically supported operation that can actually finish without combat.
5. **Validate the destination independently.** It must match the authored
   checkpoint and exact verification identity. Passing endpoints does not
   validate the path.
6. **Validate every branch.** Conditional alternatives are explicit,
   mutually-exclusive paths, each with a decidable condition, ordered actions,
   intermediate guards and convergence target. “If needed” is not a validated
   branch.
7. **Validate each fallback as a complete path.** State its selection
   condition, prerequisites, actions, intermediate states and valid
   destination or narrower scope. If a mandatory route has no valid fallback,
   that promised scope is blocked.
8. **Do not infer unseen history.** A measured checkpoint validates its
   snapshot only. Missing intermediate inputs or unsupported preconditions
   leave the transition unvalidated.

The author must distinguish legal play states from intermediate execution
states. Every separate action and resulting playable boundary needs sufficient
evidence, but not every button press needs a PoB checkpoint. A transition may
be unmeasured; it may not lack the evidence needed to establish ordered
prerequisites and playable states.

### 4.4 Relationship and identity rules

- The ordered sequence belongs to the guide, but checkpoint IDs and transition
  IDs are authored identity. Never derive them from level, trigger, skill or
  item name.
- Inserting a checkpoint does not silently rename existing checkpoints.
- A transition may have no independent measurement. In that case it remains
  authored guidance with its own evidence status and must not borrow the
  predecessor's or successor's metrics without clear labelling.
- Checkpoint measurement is not transition validation. Two passing endpoints
  do not imply a valid path if any action, branch, prerequisite or intermediate
  playable state is missing or unsupported.
- Checkpoint order and transition connectivity are validated. A guide cannot
  jump from a later state back to an earlier one without an explicit, legal
  handoff/rebuild explanation.
- A campaign-only guide ends at campaign scope; an endgame-only guide declares
  its starting assumptions. A combined guide makes the handoff explicit.
- “Full progression” means the guide scope's required meaningful coverage,
  not a fixed number of checkpoints.

## 5. Objectively enforceable coverage by scope

Issue #229 suggests approximately six to eight major checkpoints for a
full PoE 2 league-start-to-endgame guide. This is a planning hypothesis, not a
quota, validation constant or acceptance threshold.

Coverage is computed from **canonical scope obligations and mechanically
derived authored-input obligations**, not an author-curated list, fixed
checkpoint count or unsupported exception:

1. **Versioned scope registry:** the game adapter supplies a committed,
   version-keyed list of semantic landmarks for each supported guide scope.
   The registry identifies required entry/endpoint and intermediate phases,
   plus applicability conditions. Each obligation has a stable key,
   source/version provenance and an applicability rule. The author declares
   scope; the validator selects obligations from the registry. A seed cannot
   delete or rename them. If a target game/version has no reviewed registry,
   full-scope production coverage is unsupported and fails closed.
2. **Derived change obligations:** the validator derives obligations from
   every authored checkpoint, transition action, build/gear/skill plan and
   player-facing progression claim. It computes normalized predecessor-to-
   successor differences across supported state dimensions (skills, supports,
   equipment, attributes/resources, tree/weapon sets, ascendancy and
   scope/endgame handoff). Every changed field must be explained by an ordered
   action or explicitly classified as a non-player-visible,
   measurement-only difference. Every required item/skill and progression
   claim must resolve to a transition or checkpoint. Authors cannot omit a
   derived delta from the obligation set.
3. **Coverage mapping:** map every scope obligation and material change to
   either (a) a complete checkpoint or (b) an ordered, validated transition
   with prerequisites, playable-boundary guards, availability evidence,
   branch/fallback handling and a named destination. A transition-only mapping
   is valid only when it does not claim a materially different playable
   configuration. A new measured checkpoint is required for a distinct
   performance claim or when the configuration cannot be represented by an
   existing state.
4. **Continuity:** construct a directed route from declared entry through all
   mandatory obligations to the scope endpoint. Every mandatory branch reaches
   a valid endpoint. Endpoint measurements or generic prose cannot cover a
   missing obligation.
5. **Evidence closure:** every mandatory action and state has an evidence
   status. Unsupported assumptions are uncovered obligations. Optional
   unsupported branches must be labeled unavailable and cannot support the
   guide's core claim.
6. **No silent exclusions:** applicability may be controlled only by
   adapter-defined conditions or an explicitly narrower guide scope, not a
   free-form seed exception. A declared exception records its reason and
   evidence but cannot override a failed or uncovered mandatory obligation.

A guide passes coverage only when all applicable obligations map to validated
states or transitions and mandatory routes connect. It fails or remains draft
when any obligation is missing, unsupported or unreachable. A genuinely
unchanged build need not add a build-swap transition only when normalized
playable state fields are identical across the interval, the derived input
inventory has no unexplained progression action/claim, applicable scope
obligations remain covered, and the same playable state is valid at every
required landmark. Endpoint equality alone does not establish these
conditions. Merely claiming “the build stays the same” does not waive coverage.

The initial PoE 2 0.5.0 registry in
`src/poe2/builds/scope-obligations.ts` encodes policy landmarks only: entry,
endpoint and (for combined scope) the campaign/endgame handoff. These stable
labels do not assert where game events occur or that a seed satisfies them.
Production eligibility still requires the game adapter to bind each label to
reviewed, version-pinned specialist evidence. Until that provider exists, the
registry is policy input, not a production authorization.

An exception may narrow the advertised scope or defer a nonmandatory optional
route. It cannot waive registry obligations, derived deltas, a failed
transition or missing mandatory availability evidence. If patch-compatible
evidence is missing, the affected obligation remains unsupported and the guide
cannot claim validated coverage of it.

For automation, the compiler/validator under #229 consumes a reviewed,
versioned scope registry and derives a coverage matrix from authored sources,
checkpoints, transition graph, normalized state deltas and evidence statuses.
It rejects unmapped deltas, missing registry obligations, disconnected
mandatory routes and ungrounded exclusions. Generator prose cannot override
the result. The independent reviewer checks whether claims or source inputs
omitted relevant game actions that are not machine-readable; such omissions
are a documented limit of deterministic validation, not an author exception or
automatic pass.

| Guide scope | Coverage expectation |
|---|---|
| Campaign-only | Declare start assumptions and campaign endpoint; cover applicable campaign landmarks and all material change events. No endgame obligation is implied. |
| Endgame-only | Declare and validate entry state/gear assumptions; cover material transitions and investment states within advertised endgame scope. Do not imply leveling coverage. |
| Campaign-to-endgame | Cover campaign landmarks and changes, campaign handoff, then all material transitions/endgame states promised by the guide. |
| Specialized one-state guide | Explicitly narrow the promise to that state and its prerequisites. It is not full progression; verify the assumptions and state. |

## 6. Availability evidence hierarchy

Every mandatory league-start action needs target-patch evidence for the
player's assumed mode. “In PoB,” “on a trade site,” or “a competitor guide says
so” does not establish campaign availability.

| Class | Meaning | Evidence needed | Mandatory league-start use |
|---|---|---|---|
| **A — Deterministic acquisition** | Guaranteed, repeatable in-scope route by the stated stage, without trade or random-drop dependence. | Patch-pinned official/game data or reproducible in-game quest/vendor/reward evidence, with prerequisites and timing. | **Acceptable** when the source establishes target-patch mechanics and the route is reachable in the declared mode. |
| **B — Conditional deterministic acquisition** | Guaranteed only after an explicit choice, quest, reward, vendor unlock, craft or earlier branch. | Class A source plus condition, order, cost/resources and mutually exclusive choices. | **Acceptable only if** attainable on the mandatory route, stated before use, validated in order, and any claimed alternative/fallback is complete. |
| **C — Trade-dependent acquisition** | Purchasable but dependent on another player or market. | Dated, target-patch trade evidence and explicit trade-mode assumptions; this proves a trade route only. | **Not acceptable as a mandatory league-start dependency.** May support an explicitly trade-only optional route or separately scoped trade endgame state. |
| **D — Unsupported assumption** | Missing, stale, version-incompatible, anecdotal without provenance, or does not show the claimed stage/mode. Includes unverified drops/vendor stock and imported later-patch guide claims. | No sufficient evidence for the claim. | **Unacceptable** for a mandatory route or production claim. Remove the dependency, produce acceptable evidence, or block/narrow scope. |

Evidence records source, patch/version, retrieval date where relevant,
acquisition mode, prerequisites and the exact claim supported. Random drops
are not deterministic. Crafting is conditional if its inputs/timing are
conditional. Market presence proves a trade route, not a league-start
guarantee. Later-patch sources may inspire research but do not support an older
pin without compatible evidence. These classes concern acquisition, not build
strength. Unsupported required availability leaves the transition
unvalidated; PoB cannot elevate it to Class A or B.

## 7. Shared contract versus game-specific adapter

| Shared progression concept | Game-specific mechanics/data/policy |
|---|---|
| Stable ordered checkpoints and transitions | Character levels, acts/campaign layout, map or endgame names |
| Guide scope, trigger, predecessor/successor and stage purpose | Passive-tree topology and point currencies/awards |
| State delta and player-facing action/instruction | Ascendancy trial, lab, class and unlock rules |
| Mandatory/optional, prerequisites, fallback and evidence status | Gems, supports, skill/weapon restrictions, Spirit/reservation/resource mechanics |
| Provenance, exact input identity, reproducibility and no interpolation | Item bases, modifiers, sockets/links, crafting/trading availability |
| Structural guard result separate from performance status | PoB/PoB2 supported fields, versions, oracle behavior and gate calibration |
| Campaign-only/endgame-only/combined guide scope | Game-specific version pins and source systems |

The shared core should validate relations and evidence shape, not invent one
universal “level range,” passive-budget formula or performance floor. Game
adapters answer what a valid state and transition mean for that game/version.
Unknown adapter capability is not “valid by default.”

## 8. Stage-aware validation design

The following is a design inventory; it does not redefine #67 or #68.

### 8.1 Hard structural and legality guards

Fail closed for production when a supported guard fails or an essential
production claim depends on unavailable evidence:

- correct game/version/pinned data and supported class/ascendancy;
- unique, stable, ordered identities; valid scope and reachable triggers;
- exact authored-to-measured build identity and exact checkpoint inputs/reports;
- tree-node identity, topology, ownership, ordinary/ascendancy/weapon-set
  budgets, ordered awards and respec legality where pinned support exists;
- skill/support/item/weapon-set compatibility and stage requirements;
- attributes, gem/item level requirements, Spirit/reservations and required
  resources where measurement/validator support exists;
- no unexplained disappearing required skill, item or node between states;
- transition prerequisites and a valid predecessor-to-successor delta;
- stage availability evidence for required rewards, gems, equipment or
  respecs; distinguish model-valid from player-obtainable;
- stale, mixed-game, mismatched-hash or unsupported evidence rejection.

If a guard is not implemented or the pinned data cannot establish it, report a
blocking evidence gap for the affected production claim. Do not mark the
unsupported check as passed.

### 8.2 Performance/readiness gates

Damage, defense/max hits, resistance, resource sustain and gameplay capability
remain separate from structural validity. They may use only metrics supported
by the pinned oracle and thresholds approved by the game's calibration policy.
Every result names checkpoint, game/version, gate profile and provenance.

- PoE 2 must wait for #68 calibration and must not import PoE 1 floors.
- PoE 1 continues using its established profiles unless separately reviewed.
- Missing gameplay/acquisition evidence is marked `UNMEASURED` or
  `UNCALIBRATED`; it is not guessed or filled by interpolation.
- A gate pass, deterministic grade and editorial rating remain separate
  concepts.

## 9. Gap assessment

### Spark Chronomancer draft

**Observed:** `campaign-level-42` and `endgame-level-90` are the two authored
checkpoints. Their exact PoB2 code and expected state provide identity and
measurement evidence for these two configurations only.

**Gap:** the current full journey is not represented between initial character
creation, the level-42 state, campaign completion, maps and level 90. The
checkpoint trigger says “modeled checkpoint,” not what event enables the
setup. The seed does not by itself establish the intermediate skill/support
route, passive allocations, gear upgrades, attribute/reservation prerequisites,
acquisition sources, fallback plan or the right moment to switch. A gap in
modeled state is not a license to invent a third state's numerical result.

**Player impact:** a beginner could receive a valid end-state code and still
not know what to equip, when to change skills, how to reach the tree state, or
what to do if the modeled equipment is unavailable.

**Safe next action:** independently gather 0.5.0-compatible game and
availability evidence; identify candidate transition instructions and
checkpoint inputs only where the pinned tool/data supports them. Preserve the
candidate/draft lifecycle until #67, #68, #69 and independent review pass.

### PoE 1 regression examples

- **Boneshatter Juggernaut:** the eight-step seed has explicit progression
  boundaries for Sunder, Boneshatter, links, mapping and pinnacle. The level-38
  text specifically prevents premature gem use. This is a useful positive
  regression fixture for trigger, gem-level and “wait until” behavior.
- **Storm Burst of Repulsion Hierophant:** the eight-step seed and authored
  guide narrative cover the evolving skill route (Rolling Magma/Holy Flame
  Totem, Firestorm, base Storm Burst totem, post-campaign transfigured version)
  and later crit/endgame changes. This is a useful positive regression fixture
  for separating player transitions from measured states.
- **Remaining gap to audit in implementation:** confirm every required
  transition is available and rendered coherently for all build seeds, and
  ensure shared step IDs, gate aliases, generated bytes and reports remain
  unchanged. Do not use these examples to declare all PoE 1 guides complete.

## 10. Ownership, reuse, changes and dependencies

### Issue ownership and dependency direction

Issue #229 owns the cross-cutting semantic contract and its generic
implementation: the versioned scope-obligation registry, authored transition
representation, mechanically derived coverage matrix, ordered-path and
exception validation, availability evidence vocabulary, cross-game regression
tests, audit findings, compatibility requirements and integrated acceptance.
These checks consume specialist adapter results; they do not reimplement
game-specific legality or calibration. The central coverage deliverable has an
explicit owner in #229 rather than being deferred to a future assignment.

| Issue | Owns | Does not own here |
|---|---|---|
| **#229** | Cross-game policy; shared transition data contract; versioned scope-obligation registry; generic count-independent coverage and ordered-path validator; availability evidence classification; PoE 1 generator/reviewer alignment and cross-game regression tests; pilot audit and integrated acceptance. | Game-specific tree/point legality, calibrated thresholds, artifact lifecycle, PoE 2 skill implementation or UI rendering. |
| **#67** | PoE 2 measured tree identity/topology, game point budgets/awards, ascendancy and weapon-set legality, supported respec and ordered checkpoint tree checks, evidence-backed route comparisons. | Generic guide coverage graph, transition content, item/gem acquisition proof, performance calibration. |
| **#68** | PoE 2 loadout/gem/resource checks within its defined scope and game-version gate calibration; unsupported metrics and acquisition assumptions relevant to gates. | Cross-game progression semantics, transition graph/coverage validator, PoE 1 threshold changes. |
| **#69** | Game-specific commands/lifecycle, exact artifact/input/report provenance, draft/production separation, stale evidence and promotion safeguards. | Deciding whether a journey is complete or an acquisition claim acceptable. |
| **#70** | PoE 2 generator and independent-reviewer skill changes: plan/check #229's accepted contract, gather evidence, report gaps and respect game boundaries. | Deterministic machine validation or calibration; skill prose cannot substitute for #67/#68/#69. |
| **#71** | Player-facing rendering/navigation of authored progression and artifact-bound evidence. | Progression policy, authoring, validation, or a parallel progression model. |

Dependency direction is acyclic: #229 defines the shared contract from #66's
existing checkpoint model; #67 and #68 independently supply game-specific
guard/gate outcomes; #69 binds available outcomes into lifecycle evidence;
#70 and #71 consume the accepted contract and bound results. #67/#68 do not
depend on #229 implementation. #69 may continue gate-independent lifecycle
work before upstream checks finish, but production promotion consumes all
required results. #70/#71 can prepare against the accepted model; verified
production claims remain dependent on authoritative outcomes. The Spark pilot
and integrated acceptance under #229 depend on applicable specialist outputs.
If a scope is already closed or an active PR conflicts, create a narrow
follow-up rather than duplicate or reopen work by implication.

### Reuse

- PoE 1 stable step IDs, authored levels/triggers, `watch`, `measure`, step
  plans, tree routes, gate provenance and generated guide bindings.
- PoE 2 authored progression identity, expected-node/gem/equipment fields,
  verification inputs, exact-code hashes, draft/production lifecycle and
  measured-tree validation.
- Existing human review vocabulary, evidence statuses, patch pins and
  prohibition on inferred gameplay claims.
- Existing guide renderer under #71 and shared site architecture.

### WP2 downstream adapter contract

`src/poe2/builds/progression.ts` adapts authored seeds to the shared
`validateProgression` contract. Downstream validation and promotion code must
consume its result; schema validity alone is not progression validation.
Both specialist callbacks receive `{ game, dataVersion, scope }`; consumers
must reject references from any other context.

- A `single-state` seed has exactly one authored checkpoint, a declared scope
  registry and acquisition mode, and **no transition paths**. Its result proves
  only that checkpoint and its prerequisites; it does not imply journey or
  campaign coverage.
- `campaign`, `campaign-to-endgame` and `endgame` scopes require authored
  ordered paths. Each scoped checkpoint carries its stable ID, order, claimed
  phase and complete normalized-comparable state. The adapter maps registry
  entries to phase candidates, but the shared validator never counts that map
  as evidence by itself.
- `ProgressionAdapter.verifyScopeObligation(checkpoint, obligation, context)` must
  return `status: "supported"` with non-empty source/reference and the exact
  pinned `gameVersion`, plus exact `buildId`, `checkpointId`, `game`,
  `dataVersion`, `scope`, and `obligationKey`. It must establish from
  specialist records that this checkpoint satisfies this exact obligation and
  claimed phase. A label match, unsupported result, stale version, mismatched
  identity or missing reference is uncovered.
- `ProgressionAdapter.bindCheckpoint(checkpoint, context)` must resolve the stable
  checkpoint ID in authoritative specialist artifacts and return the actual
  state and phase plus the same build ID, checkpoint ID, game and data version. Its
  `phaseEvidence` must have supported status, non-empty source/reference and
  the exact pinned version and build/checkpoint/context identity. The shared
  validator rejects a phase that only repeats the seed claim without matching
  specialist evidence, normalizes both authored and bound states and requires exact
  field equality. `references.tree` identifies the #67 tree/point-legality
  result; `references.loadout` identifies the exact authored/verified loadout
  input for that checkpoint. If the checkpoint has gates or a published PoB
  code, also return `references.measurement` for its applicable measurement
  record and calibrated gate output. WP2 marks measurement applicable when
  gates or a PoB code are authored; it does not demand extra measurements for
  transition actions. #69 owns durable hashes and provenance.
  These are references to specialist outputs, not permission for WP2 or
  downstream code to reimplement their validators.
- Each binding also carries a non-empty `source`. The shared result returns
  accepted phase/tree/loadout/measurement/scope references with build ID,
  checkpoint ID, game and data version in `result.evidence` only when there
  are no validation errors. Downstream lifecycle code should persist these
  references alongside its exact artifact/input hashes.
- The capability must fail closed (`undefined`/unsupported) unless references
  resolve to the exact ID, game, patch/data version and measured/authored
  state. The shared validator rejects contradictory normalized fields and
  mismatched identities. A PoB measurement remains checkpoint-scoped; no
  measurement per action is implied.
- Only `status: "validated"` with no errors is suitable for downstream
  progression claims. Legacy unscoped drafts return
  `legacy-draft-unvalidated`; they are not production evidence. #69 owns
  persisting lifecycle hashes and invoking this adapter before promotion.
- Schema-valid seeds that lack the scoped progression contract (including older
  lifecycle shapes) remain loadable for compatibility, but are not represented
  as progression-valid production seeds and must be rejected by the adapter.
- Invalid adapter results expose no partial `ProgressionResult` or accepted
  evidence references. Consumers must persist only the evidence returned by a
  `validated` result.

### Changes required later (not made in this PR)

1. Implement shared coverage/transition semantics and generic ordered-path
   validation under #229; do not duplicate them in #67 or #68.
2. Extend the canonical authored model with transition data under #229, using
   #66's checkpoint identity. #67/#68 validate only their respective
   game-specific mechanics; #69 binds outcomes to lifecycle evidence.
3. Keep #229's generic checks explicit about unsupported adapter results:
   intermediate play states, prerequisites, alternatives, fallbacks and
   mandatory availability must not pass by default.
4. Have #70 encode PoE 2 generation and independent-review procedures from
   accepted policy; machine outcomes remain authoritative. #229 aligns the
   PoE 1 generator/reviewer skills within its original cross-game scope.
5. Have #71 render authored goals, transitions, prerequisites/fallbacks and
   bound evidence.
6. Author a Spark pilot only with target-patch evidence; preserve the two
   measured states and never interpolate metrics. Add regression coverage for
   both PoE 1 examples and PoE 2 narrow/full scopes; assert unchanged PoE 1
   outputs absent explicit approval.

### Latest dependencies and active work (reconciled 2026-12-04)

- **#66 (closed):** provides PoE 2 schema and progression checkpoint support.
- **#67 (open/In Progress):** PR #228 is merged. PR #230 is open/draft and
  records pinned point accounting; game/legal point budgets and route
  comparison remain. #67 owns tree/progression legality, not shared
  transition/coverage policy.
- **#68 (open/In Progress):** owns PoE 2 gate calibration. This design adds no
  thresholds and does not pre-empt calibration.
- **#69 (open/In Progress):** PR #231 is open/draft for draft-output isolation.
  #69 owns lifecycle/provenance, not progression completeness.
- **#70 (open/In Progress), PR #193 (open/draft):** owns skill procedures and
  validation. This PR changes no skill files and assigns machine checks to
  their canonical implementation owner.
- **#71 (open/In Review, under #45):** PR #227 is merged and delivers a
  rendering/presentation slice; production-bound rendering remains. Transition
  UX belongs here, while authored policy and validation do not.
- **#44 and #45:** parent infrastructure and guides/catalogue.
- **#39 (closed):** PoE 1 benchmark precedent and regression context, not a
  reason to rewrite measured builds.
- **#151:** broader PoE 2 integration coordination.
- **Open PR #221:** browser evidence for the Spark guide; no files from it are
  changed here.

PR #232 is based on latest master `6166fc6` at this reconciliation. PRs #193,
#221, #230 and #231 remain separate active branches and are not changed here.
The design is an upstream contract, not a blocking code dependency requiring
cherry-picks into those branches. Specialist owners adopt the accepted
semantics through their normal work. The generic coverage implementation is
explicitly assigned to #229.

## 11. Proposed implementation phases

1. **Contract and shared model (#229):** finalize policy, versioned scope
   registry, transition fields, derived coverage matrix, graph semantics,
   availability evidence and generic regression tests. This work uses #66's
   checkpoint model and does not wait for #67/#68.
2. **Specialist outcomes (#67/#68/#69):** complete game-specific tree/loadout
   legality, calibrated gates and evidence lifecycle independently; keep
   interfaces explicit and reuse canonical outputs.
3. **Skills and UI (#70/#71):** adopt the accepted policy for PoE 2 generation
   and review (#70), and render authored transitions/statuses (#71). #229
   aligns PoE 1 skills and verifies cross-game compatibility.
4. **Spark pilot (#229 with specialist evidence):** collect target-patch
   availability/tree evidence; author supported checkpoints/transitions.
   Never interpolate metrics. Keep draft until #67/#68/#69 and independent
   review pass.
5. **Production readiness:** test full and narrow scopes, ordered intermediate
   states, branches/fallbacks and unchanged PoE 1 IDs/outputs/aliases; run
   pinned validation, calibration, build, typecheck and tests.
6. **Independent acceptance:** review usability and evidence before promotion.

## 12. Decisions and open questions

### Recommended decisions

- Adopt checkpoints and transitions as distinct authored concepts.
- Enforce versioned scope obligations, mechanically derived state changes,
  transition-graph continuity and evidence closure; do not use fixed counts or
  unauditable “stable build” exceptions.
- Keep transition prose/data authored; do not generate transitions from
  triggers or infer player actions from checkpoint deltas alone.
- Require Class A or qualifying Class B availability evidence for mandatory
  league-start transitions; Class C is optional trade-only, and Class D blocks.
- Keep all game-specific mechanics, point rules, thresholds and version pins in
  their game adapters.
- Preserve existing PoE 1 IDs and outputs while adding coverage or validation.

### Questions for implementation owners

- Which target-patch sources can establish PoE 2 quest/vendor/reward and
  stage-obtainability facts reproducibly?
- Which operations are genuinely atomic in each game, and what evidence can
  establish that a temporary invalid state cannot occur during required play?
- What exact guide UX is feasible within #71 without duplicating existing
  skill, tree and equipment panels?
- Which current PoE 1 seeds fail the proposed coverage audit beyond the two
  positive regression examples?

## 13. Verification record

This document is based on source review at the pinned revision and public page
inspection. No code, schemas, validators, skills, build seeds, generated
artifacts, active PR branches, or PoB/PoB2 measurements were changed or run.
This is intentional: no new numerical threshold or intermediate measurement is
claimed.

### Repository evidence inspected

- `AGENTS.md`, `PLAN.md`, `PLAN-BUILDS.md`, `docs/STEPS.md`,
  `docs/BUILD-REVIEW.md`, `docs/REPULSION-BENCHMARK.md`
- PoE 1 seed/configuration, especially
  `src/builds/boneshatter-juggernaut.yaml`,
  `src/builds/meta-storm-burst-repulsion-hierophant.yaml`,
  `src/builds/config/checkpoints.yaml`,
  `src/builds/config/step-plans.yaml`
- PoE 2 Spark seed, schema, types, catalogue/draft evidence, loadout validation,
  calibration proposal and Spark progression research docs
- Generator/reviewer skills for both games
- GitHub issues #39, #44, #45, #66–#71, #151, #212, #214, #220 and #229;
  active PRs #193, #221, #230, #231 and #232; merged PRs #227 and #228

### Not verified

- No full inventory/count of every PoE 1 guide's player-facing completeness.
- No replay of PoB or PoB2 measurements; no validity claim beyond committed
  evidence fields reviewed in the repository.
- No target-patch competitor-guide comparison: inspected pages were version
  `0.5.5`, while this repository's current PoE 2 production target is `0.5.0`.
- No player testing or confirmation of vendor, quest, drop, trade or campaign
  availability.
- No schema/validator implementation or CI test was run.
