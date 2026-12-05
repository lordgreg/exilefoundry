# PoE 2 gate calibration proposal — candidate only

**Scope:** PoE 2 0.5.0, PoB2 v0.23.1 at
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`. This is a review proposal, not
approved calibration. It does not change production gates or catalogue status.

## Reproduce

With the approved pinned PoB2 checkout and Lua runtime:

```sh
POB2_SOURCE=/path/to/pob2 \
POB2_LUA_UTF8_DIR=/path/to/lua-utf8 \
npm run builds:calibrate:poe2:candidate
```

The command remeasures the six saved reference codes and performs controlled
PoB2 ablations for each archetype/checkpoint: each elemental resistance family,
the attribute-providing amulet, and an unknown equipped-item modifier. It
rewrites `src/poe2/builds/calibration/candidate-report.json`. The report pins
the source evidence and proposal hashes, exact code hashes, XML input hashes,
measurements, diagnostics and case outcomes. A metric mismatch or a negative
case that no longer crosses its expected boundary fails the command.

The remaining synthetic boundary mutations exercise Life, positive damage,
Spirit and all three gem attributes. They test evaluator wiring; they are not
oracle recalculations and do not count as gameplay calibration.

## Reference evidence matrix

All six reference configurations share the same synthetic five-slot
life/resistance package at each checkpoint. Campaign item assumptions use
80 Life and 24% of each elemental resistance; endgame uses the recorded
source-tier item rolls. Spell/minion configurations assume a +50 Intelligence
amulet; attack assumes +50 Dexterity. These are scenario fixtures, not claims
of stage availability. Character level, enemy level, boss target and
resistance penalty are normalized; trees, gems, skill setup and offense remain
archetype-specific. Point-budget legality and actual sustain are unknown.

| Archetype | Checkpoint | Damage metric (not cross-archetype comparable) | Life | ES | EHP | Physical max hit | Fire/Cold/Lightning | Chaos | Attributes Str/Dex/Int | Spirit / unreserved | Mana regen / estimated spend |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Spell (Spark) | campaign-42 | hitDps 59.8 | 918 | 110 | 1973.21 | 1028 | 75/75/75 | 0 | 7/7/65 | 100/100 | 15.8 / 34.5 |
| Spell (Spark) | endgame-90 | hitDps 59.8 | 1859 | 129 | 3877.91 | 1988 | 75/75/75 | 0 | 7/7/65 | 100/100 | 25.1 / 34.5 |
| Minion | campaign-42 | minionHitDps 12.069 | 918 | 110 | 1973.21 | 1028 | 75/75/75 | 0 | 7/7/65 | 200/165 | 13.8 / 0 |
| Minion | endgame-90 | minionHitDps 6.3 | 1859 | 129 | 3877.91 | 1988 | 75/75/75 | 0 | 7/7/65 | 200/165 | 21.8 / 0 |
| Attack | campaign-42 | hitDps 15.799 | 918 | 110 | 1993.45 | 1028 | 75/75/75 | 0 | 7/65/7 | 100/100 | 8.9 / 15.75 |
| Attack | endgame-90 | hitDps 15.138 | 1859 | 129 | 3877.91 | 1988 | 75/75/75 | 0 | 7/65/7 | 100/100 | 17 / 15.75 |

These are harness reference probes, not independently reviewed or
gameplay-validated guides. In particular, mana spend is an estimate based on
cost times speed. Minion/player DPS is deliberately kept in separate fields.

## Proposed rules and enforcement evidence

| Gate | Candidate rule | Scope | Evidence and controlled negatives | Enforcement |
|---|---|---|---|---|
| Oracle/build validity | Require positive measured Life and positive damage; reject missing outputs, oracle diagnostics, unresolved enabled gems, unsupported mechanics and unparsed item mods. | Common validity | Six measured references pass. Synthetic zero-Life/zero-damage cases fail. Unknown modifier is independently rejected by PoB2 for all six references. | Reliable for the exact generated input and pinned PoB2 parser; not proof of arbitrary mechanics or live-client behavior. |
| Enabled-gem attributes | Every enabled gem's measured Str/Dex/Int requirements must be met. No universal attribute floor. | Common deterministic | All reference checks pass. Removing the +50 Intelligence/Dexterity amulet produces an oracle attribute shortfall in all six configurations. Equality and one-point-shortfall evaluator tests pass/fail at the boundary. | Reliable for resolved enabled gems and the pinned calculation. Availability/progression of the gear remains external. |
| Equipment validity | All relevant equipped item modifiers must parse; fail closed on unknown/unparsed item lines. | Common deterministic | Six references load; adding one unknown item modifier is rejected by PoB2 in each. | Reliable for parser diagnostics observed on those inputs; not a universal proof that every game modifier is supported. |
| Spirit | Require unreserved Spirit >= 0. | Common deterministic | Measured references have 100 or 165 unreserved. Exact zero passes and -0.01 fails in boundary tests. | Reliable for the PoB2 reservation calculation. Skill legality/unlock timing and actual gameplay effects need separate evidence. |
| Elemental resistances | Propose Fire/Cold/Lightning >= 75 at both checkpoints. | Common, provisional performance | All six references measure 75 for each resistance. Removing the corresponding elemental-resistance lines from the gear lowers only that resistance to -20 campaign or -50 endgame in each archetype. 74.99 fails; 75 and 75.01 pass. | Reliable measurement and controlled sensitivity under this pinned oracle. Whether 75 is the right gameplay threshold is not statistically calibrated; retain as review-only candidate. |
| Damage performance | No empirical minimum proposed. Candidate validity requires positive `hitDps` for spell/attack and positive `minionHitDps` for minions. | Archetype-specific metric; no shared floor | Six reference values are recorded above, but no independently judged pass/fail gameplay outcomes exist. | PoB2 measures the selected output; useful threshold requires more representative builds and human gameplay evidence. |
| Life / EHP / max hit | No numeric floor proposed. Require valid positive Life output only. | Common validity; performance unresolved | Six reference measurements are recorded above; no controlled gameplay outcome labels support a minimum. | PoB2 reports these metrics; survivability adequacy requires empirical gameplay review. |
| Chaos resistance | No floor proposed. | Common performance unresolved | All six probes report 0%; no threshold evidence or isolated chaos-ablation series is available. | PoB2 can measure the value; adequacy is unresolved. |
| Mana sustain | No pass/fail rule proposed from regen versus estimated spend. | Archetype-specific resource performance unresolved | Spark's estimated spend exceeds measured regeneration in these probes; the estimate is not continuous gameplay consumption. Attack/minion fixtures have different costs and cannot establish sustainability either. | PoB2 reports regen and cost/speed inputs, not actual sustained combat consumption or uptime. Needs gameplay evidence. |
| Equipment/progression legality | No claim beyond parsing, loaded slots, resolved content and attribute checks. | Common external evidence | PoB import does not establish point budget, progression/respec legality, quest/vendor availability, stage-obtainable equipment or live-client behavior. | Requires independent tree/progression and game-source evidence. |

## Calibration status

The report contains six pinned-oracle must-pass reference measurements, 30
controlled oracle must-fail cases (18 resistance ablations, six attribute-gear
removals and six invalid-modifier cases), and 54 evaluator-only negative
mutations. The positive references are not accepted gameplay must-pass seeds;
the evaluator-only mutations are not oracle measurements. Therefore this is a
reproducible **calibration candidate**, not completed #68 acceptance evidence.

Production gates, verification, catalogue eligibility and publication
restrictions remain unchanged. Review this proposal and replace fixture probes
with representative reviewed candidates and independently justified gameplay
outcomes before approving numerical performance thresholds.
