# PoE 2 passive-tree topology validation

Status: **implemented offline validation and verifier integration** for issue
[#67](https://github.com/lordgreg/exilefoundry/issues/67) (partial; the
owner-approved route-comparison alternative is documented below; player trial
completion and patch-specific trial availability remain outstanding).

This slice adds a bounded, offline passive-tree topology validator. It validates
the exact tree embedded in the pinned production PoB2 source and a proposed
allocation against it. This keeps tree inputs aligned with the measurement
oracle. The build verifier now runs the authored progression helper over every
measured checkpoint, including draft measurements, so measured allocations,
weapon-set assignments, checkpoint order/kind and declared respec evidence are
checked together. The separate #254 point rules assess the level-based ordinary
budget and record trial reward routes; neither establishes player trial
completion or complete live-client legality.

## Pinned source contract

[`scripts/poe2/tree/contract.json`](../../scripts/poe2/tree/contract.json) pins the
PoB2 embedded PoE 2 passive-tree source:

| Field | Value |
|---|---|
| Repository | `PathOfBuildingCommunity/PathOfBuilding-PoE2` |
| Commit | `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41` |
| Path | `src/TreeData/0_5/tree.json` |
| Git blob SHA-1 | `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c` |
| Byte length | `1910409` |
| Expected classes / nodes / shared class-start nodes | `8` / `4914` / `6` |

The committed browser geometry artifact
(`src/generated/poe2/tree-geometry.json`) is pinned separately by git blob SHA-1
and byte length in the same contract. The verifier rebuilds its allocation graph
from that committed artifact and reads no upstream tree or network source during
verification. The geometry `game`, `gameVersion`, `pobCommit` and
`sourceBlobSha1` fields must match the tree contract and the approved production
contract, and the class table must match the approved class list. Regenerating
the geometry requires updating `geometry.blobSha1` and `geometry.byteLength` in
the same commit; verification fails closed otherwise.

The validator computes Git's blob object hash (`blob <byteLength>\0<sha1>`)
over the source bytes and compares it with the pinned value. It normalizes PoB's
`classesStart` and per-node `connections` to a graph for structural checks. Six
start nodes are shared by pairs of class labels. Structure validation fails
closed on malformed sources.

PoB indexes its Lua tables from 1: a node's `group` field selects
`groups[group - 1]` in the corresponding JS array, while `orbit` and
`orbitIndex` index `orbitRadii` and `orbitAnglesByOrbit` directly. Generated
geometry follows that mapping and applies PoB's connector exclusions
(dangling, `OnlyImage`, self-loop, cross-ascendancy and class-start endpoints),
so the pinned source yields 4,914 positioned nodes and 5,149 unique renderable
edges. Allocation checks use the separate 5,187-edge `linkedId` topology, which
keeps cross-ascendancy and class-start links that PoB does not draw.

## What is validated

Source (`scripts/poe2/tree/validate.mjs`):

- The pinned PoB tree is a JSON object with class, node and group tables.
- Class table shape (array, count, unique names).
- Node table shape (object, pinned node count).
- Edge endpoint integrity: every endpoint is `root` or an existing `nodes` key;
  the number of root edges matches the pin.
- Class start resolution: every class array index maps through exactly one
  node's `classStartIndex` array to a single start node; indices outside the
  class range are rejected; ambiguous or missing mappings fail closed.
- Root connectivity of every resolved start.

Allocation (against a validated source):

- The proposal is an object with a non-empty `nodes` array of known node keys.
- Allocated node keys are unique and known (the canonical ID is the `nodes`
  object key, not `node.id` or `node.skill`).
- The selected class exists uniquely and resolves to exactly one root-connected
  class start.
- Every allocated node is connected to that start through allocated nodes plus
  the start (undirected edges).

Ascendancy:

- The selected ascendancy belongs to the selected class; it is matched by
  ascendancy `id` or display `name`, and the resolved class entry's canonical
  ascendancy `id` is used for pick lookup and owner comparison.
- Allocated ascendancy nodes match the selected ascendancy.
- Allocated ascendancy-owned nodes are rejected when no ascendancy was selected.

Progression (`scripts/poe2/tree/progression.mjs`):

- Validates every authored checkpoint allocation with `validateAllocation`,
  including known IDs, connectivity and ascendancy ownership.
- Requires exactly one assignment for each weapon set. Assignment arrays cannot
  contain duplicate/overlapping node IDs, and each assigned ID must also occur
  in `allocatedNodeIds`. Global allocations may be absent from both assignments;
  assignment IDs are not required to cover the full allocation.
- Preserves authored order. A node removed between adjacent checkpoints needs
  corresponding `respecEvidence` on the later checkpoint with `nodeId` and
  `reviewed: true`.
- When a seed supplies its player-facing ascendancy order, checks each
  two-point pair ends on a pinned major notable, every measured allocation is
  the matching prefix, and each awarded prefix is connected in the pinned
  topology. Production verification blocks ascendancy allocations without
  that order. This validates route structure, not whether a trial was completed.
- Reports point budget as `unknown` and makes no global-optimality claim.

Verifier integration (`scripts/poe2/builds/verify.mjs`):

- Rebuilds the tree source view from the pinned committed geometry, then runs
  `validateProgression` over the oracle-returned allocations and weapon-set
  assignments for every measured checkpoint, in authored order.
- Preserves pinned node names and notable flags in the offline source view so
  the same measured tree validates every authored two-point ascendancy award.
- The pinned PoB2 probe reports enabled gem levels and their level
  requirements, and rejects gems above the checkpoint character level. It also
  reports whether each resolved support applies to an active skill in its
  socket group; verification requires each authored support to apply to its
  authored active skill. Missing gem-level data and incompatible socketed
  supports fail closed. These checks establish modeled PoB2 compatibility, not
  when the game awards or drops a gem.
- The probe requires PoB2 to report available and unreserved Spirit, and rejects
  negative unreserved Spirit. This is a measurement-consistency/resource check;
  it does not establish gem or item acquisition.
- Requires checkpoint inputs to cover every authored step exactly once in
  authored order, requires strictly increasing authored `order` values, and
  rejects unsupported checkpoint kinds.
- Applies to draft measurements too. Drafts remain unpromoted and unevaluated
  by gates; tree validation is not a promotion path.
- Reports topology/progression errors with the seed file and checkpoint ID.

## Explicit offline and scope limits

The tree validation, geometry loader and their tests perform **no network
requests**, invoke **no PoB2 oracle**, and download **no data**; they read only
committed inputs. Checkpoint measurement remains the verifier's existing oracle
step and is unchanged. The tree tests run the algorithm against synthetic
sources or the committed geometry and do not touch the live game or download the
pinned snapshot.

The pinned-source smoke check in [Usage](#usage) is the single deliberate
network exception and is **manual** (maintainer-run, explicit download to a temp
path). No test, script default or library entry point performs network access.

The following are explicitly **not** validated by this slice and must not be
claimed from its output:

- Player-specific quest/trial completion and complete live-client legality.
  Merged #254 adds the source-backed ordinary rule of one point per character
  level after level 1; `assessOrdinaryPointLegality` checks that level budget.
- The pinned PoB2 point model now records `CountAllocNodes` counts separately:
  its `used` count includes weapon-set allocations, while global ordinary spend
  is derived by subtracting both weapon-set counts. PoB2's
  `EstimatePlayerProgress` minimum-level estimate is reproduced from the pinned
  `QuestRewards` data and source hashes; it is not a game-rule legality check.
  The estimate subtracts all cumulative weapon-set quest points even when none
  are spent, so it can be permissive. Its output is evidence only and does not
  establish available ordinary points at a level.
- The pinned 0.5.0 quest data has twelve two-point weapon-set rewards (24 total)
  and no ordinary-point quest rows. PoB2 models an ascendancy cap of eight but
  does not itself provide an ascendancy-trial award schedule. Merged #254
  records the ordinary level budget and four two-point trial routes in
  `scripts/poe2/tree/points.mjs`; neither source establishes player completion,
  patch-specific trial availability, extra-point legality or live-client
  behavior. See
  [`pob2-point-model.json`](../../src/poe2/builds/experiments/pob2-point-model.json).
- After the candidate correction in #235, the pinned oracle was rerun against
  both corrected Spark Chronomancer checkpoint codes. Both loaded without
  oracle errors or unsupported mechanics. The exact code hashes, input hashes,
  point counts, modifiers, diagnostics and model outputs are recorded in
  [`spark-corrected-point-accounting.json`](../../src/poe2/builds/experiments/spark-corrected-point-accounting.json).
  These observations validate the changed probe fields and UI estimate for
  these codes only:

  | Checkpoint | Code SHA-256 | Level | `used` / global ordinary | Ascendancy | Weapon sets | `ExtraPoints` / `PassivePointsToWeaponSetPoints` / `WeaponSetPassivePoints` | PoB2 estimate |
  |---|---|---:|---:|---:|---:|---:|---|
  | Campaign | `280bea671140141e7702285cfe78cf899207209a40740ff04aaddc99cdd24745` | 42 | 41 / 41 | 4 | 0 / 0 | 0 / 0 / 0 | level 34, Act 3 |
  | Endgame | `92d0c0d6d375d58253eab676185a1f3607d598f7052041db95a2ebd3fd0e3848` | 90 | 89 / 89 | 8 | 0 / 0 | 0 / 0 / 0 | level 66, model act index 7* |

  Independent execution of pinned `Build:EstimatePlayerProgress()` matched
  `points.mjs` exactly. The authored levels exceed these estimates; neither the
  estimates nor the displayed caps establish legal game-pool points or
  ascendancy-trial availability. Both codes have zero weapon-set allocations,
  so nonzero weapon-set behavior is supported by pinned-source inspection and
  synthetic tests, not by these two oracle fixtures.
  \* The pinned quest data ends at Act 6 (area level 62); 7 is the model's
  returned terminal index, not an Act 7 quest-data claim.
- Whether quests, respec points, or other in-game resources make a cited respec
  available. Reviewed evidence is an explicit input, not proof of game legality.
- Optimality or a globally best tree path (no global-optimality claim).
- Whether a progression matches gameplay or calibration evidence beyond the
  recorded oracle checkpoint allocation.
- Measured-vs-published equivalence.
- Supported live available-point validation.
- Global optimality (related issue: #39).

## Route comparison evidence and remaining limit

The owner-approved comparison alternative is a bounded, reproducible internal
comparison of authored candidate routes, not an exhaustive search. The corrected
comparison is recorded in
[`spark-sorceress-corrected-ascendancy-comparison.json`](https://github.com/lordgreg/exilefoundry/blob/730b9c8ee0512fe88fe650c35e3a3ac19392e3c2/src/poe2/builds/experiments/spark-sorceress-corrected-ascendancy-comparison.json)
at candidate-evidence commit `730b9c8` (artifact SHA-256
`82257f64a098af65905053271064a54eb5cd6d4b9340c21de91461451ed3c037`).
It uses the corrected candidate's same checkpoint-specific equipment, Spark /
Rapid Casting I / Controlled Destruction setup, ordinary allocation and
calculation context. Chronomancer has higher modeled Spark hit DPS at both
checkpoints; Stormweaver has slightly higher mana regeneration and lower modeled
mana spend, but lower cast speed. Gear and ordinary allocation are held fixed,
so life, Energy Shield, EHP, resistances and attributes are equal. The artifact
records the exact pinned PoB2 codes, input/code hashes, allocations,
gem/equipment requirements, metrics and diagnostics; consult it for the
checkpoint-by-checkpoint comparison rather than duplicating its table here.

These are modeled trade-offs between saved configurations, not gameplay results,
proof of game legality, or a global route ranking. Chronomancer's endgame route
grants Inevitable Agony as an active skill from node `42035`, not as a support;
that route-granted skill is an outcome of the route and means this is not a pure
ascendancy-stat comparison. Sands of Time is also granted by node `10731` but is
not reported as an enabled gem. The Stormweaver route does not allocate
Elemental Storm node `12882`.

The earlier
[`spark-sorceress-ascendancy-comparison.json`](../../src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json)
and its Satin-based measurements remain historical and are not evidence for the
corrected gear profile. The corrected experiment documents its bounded
methodology and the route sets searched; neither it nor the earlier public-source
lookup claims global optimality.

The bounded public-source lookup searched GitHub repositories for
`PathOfBuilding-PoE2 0.5.0 build` and returned zero repositories. A web-search
attempt failed with HTTP 402. No qualifying external code, source revision, and
verifiable 0.5.0 page metadata were found. The lookup did not query GGG or
poe.ninja build APIs, and its result is not proof that no compatible external
build exists. The owner has accepted this internal comparison as the
alternative; the exhausted lookup will not be repeated for this criterion.
This alternative satisfies only the route-comparison scope decision.

## Usage

```sh
node scripts/poe2/tree/validate.mjs <source.json> <allocation.json>
```

### Pinned-source smoke check (manual)

The pinned PoB tree (`contract.json`) was verified during development: Git blob
SHA-1 `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c`, byte length `1910409`, and a
clean structural validation.

To re-run the check against a freshly downloaded pinned snapshot (maintainer
only; the validator itself stays offline):

```sh
curl -sSL -o /tmp/opencode/poe2-tree.json \
  "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/TreeData/0_5/tree.json"
cat > /tmp/opencode/allocation-pinned-smoke.json <<'JSON'
{ "class": "Ranger", "nodes": ["50459"] }
JSON
node scripts/poe2/tree/validate.mjs /tmp/opencode/poe2-tree.json /tmp/opencode/allocation-pinned-smoke.json
```

Expected output:

```text
PoE 2 tree source and allocation are topology-valid (offline validation only).
```

The minimal smoke allocation `{"class": "Ranger", "nodes": ["50459"]}` is the
shared Ranger/Huntress start node in the pinned PoB tree.

Normal tests remain offline and synthetic-only; this check is manual and
downloads the pinned snapshot to a temp path before validating.

Library entry points live in `scripts/poe2/tree/validate.mjs`
(`validateSourceStructure`, `validateSourceFile`, `validateAllocation`,
`validatePair`) and are exercised offline.

The verifier loads the committed geometry through
`scripts/poe2/tree/geometry-source.mjs`, which checks the geometry git blob pin
and production scope, then rebuilds the validated `source` view. It calls
`validateProgression({ class, ascendancy, orderedCheckpoints }, source)` with
the oracle-returned allocations and the authored step order. Each checkpoint has
`id`, `kind`, `allocatedNodeIds`, `weaponSetAssignments:
[{ weaponSet, nodeIds }]`, and optional `respecEvidence: [{ nodeId, reviewed:
true, ... }]`. Node IDs may be strings or safe integers; numeric IDs normalize to
strings inside `validateProgression`, so the verifier does not call
`validateAllocation` with raw numeric IDs. Other ID types fail validation rather
than being coerced.

`respecEvidence` is a reviewed declaration attached to an authored step. It is
not proof that the live client grants the respec, and the verifier still reports
`pointBudget: 'unknown'` and `globalOptimality: 'not-claimed'`.

## Tests and fixtures

- Tests: `node --test scripts/poe2/tree/validate.test.mjs` (18 tests, all passing).
- Progression tests: `node --test scripts/poe2/tree/progression.test.mjs`.
- Verifier integration tests: `node --test scripts/poe2/builds/verify.test.mjs`
  cover the committed Spark draft progression, disconnected allocation, foreign
  ascendancy, missing/invalid weapon-set assignment, undeclared and declared
  node removal, geometry blob/scope pin mismatch, authored-order enforcement,
  per-award major notable routing and a small injected source view. Pinned oracle
  integration tests also cover gem level gates, support applicability and
  required Spirit outputs.
- Rendering evidence: `node --test scripts/poe2/tree/render-evidence.test.mjs`
  includes a bounded 2,000-node synthetic topology fixture; it does not measure
  or establish algorithmic complexity.
- Fixtures: `scripts/poe2/tree/fixtures/` (minimal synthetic graph and allocation
  files: valid source, bad edge endpoint, malformed source, valid/disconnected/
  empty/unknown-node/ascendancy-mismatch allocations).

## Browser rendering performance observation

The tree-specific browser assertions are in `scripts/browser/tree.ts`, run by
`scripts/browser/run.mjs`. They cover the pinned geometry, checkpoint states,
keyboard/pointer inspection, accessible zoom/Fit/All controls, and a PoE 1
progression-tree compatibility fixture.

Three current local runs observed **351.1 ms**, **381.1 ms**, and **345.4 ms**
mount-to-render times (median **351.1 ms**). These are local observations, not a
calibrated budget or a performance guarantee. Earlier timings were captured
before the 1-based geometry correction and are not comparable. The timer starts
before React mounts the component and stops when the SVG is ready; it includes
the lazy geometry chunk load and rendering, but excludes Vite startup, page
bootstrap, interaction assertions, and screenshot capture.

Conditions: Playwright `1.58.2`, Chromium `145.0.7632.6` (Linux Ubuntu 24.04
x64 fallback build), headless viewport `1280×720`, device scale factor `1`,
960 CSS-pixel fixture width. The fixture uses generated PoE 2 `0.5.0` geometry
from source blob `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c`, with 41 current
checkpoint IDs, 33 prior checkpoint IDs and a 72-node keyboard union. The
corrected render contains 4,914 node markers (including 7 ascendancy
rectangles) and 5,149 edges.

The refreshed screenshot baseline SHA-256 is
`e60b62d86daa7122cf361e05126136661b1d6f8b1b541aef55faa8a2d8aafc09`; the
current fixture rendered 19,924 DOM elements, 4,914 node markers and 5,149
connectors. These are deterministic local observations for the pinned fixture,
not performance budgets.
Browser and page deadlines are harness safety timeouts; the previous 8,000 ms
and 20,000-element assertions were removed rather than treated as performance
targets. No rendering optimization was made based on the DOM count.

## Known limitations

- Validation fixtures use small class/node/root-edge counts and inject
  expectations instead of relying on pinned production counts. The separate
  geometry test covers a bounded 2,000-node synthetic topology, not production
  performance or algorithmic complexity. The verifier integration reads the
  committed geometry only; its topology tests inject a small source view.
- The pinned PoB source itself was verified offline (hash and structure)
  during development; no live-game or client validation is claimed here. The
  maintainer-run pinned-source smoke check (see [Usage](#usage)) re-verifies a
  downloaded pinned snapshot on demand; normal tests stay offline.
- #67 remains partial. Verification records the pinned PoB2 minimum-level
  estimate, distinct allocation counts, and approved internal route-comparison
  evidence, but supported live/game-pool point-budget validation remains open.
  The point budget stays `unknown`; no live-client legality, trial availability
  or global-optimality claim follows from passing verification. Production
  verification now fails closed while legal point availability is unknown (and
  while ascendancy points lack trial-award timing evidence); draft measurement
  remains available and does not imply promotion.
