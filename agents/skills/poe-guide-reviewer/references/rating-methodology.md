# Rating methodology

The reviewer evaluates five dimensions independently against
[`docs/RATINGS.md`](../../../../docs/RATINGS.md), which is canonical. This
reference restates the rules for review work; where the two disagree, the
canonical document wins.

The repository publishes four endgame axes on `ratings` and campaign leveling as
the nullable `ratings.leveling`. Each number may have a structured record on
`ratingEvidence.<axis>`. Campaign leveling is never part of the medal.

## 1. Repository mapping

| Review dimension | Review JSON key | Repository source | Published? |
|---|---|---|---|
| Tankiness | `tankiness` | `ratings.tankiness` + `ratingEvidence.tankiness` | yes |
| Single target | `singleTarget` | `ratings.singleTarget` + `ratingEvidence.singleTarget` | yes |
| Map clear | `mapClear` | `ratings.clear` + `ratingEvidence.clear` | yes |
| Cost | `cost` | `ratings.cost` + `ratingEvidence.cost` (10 = cheapest) | yes |
| Campaign leveling | `campaignLeveling` | `ratings.leveling` + `ratingEvidence.leveling` | yes, integer or `null` |

The index field is `clear`; the review JSON calls it `mapClear` to match the
issue vocabulary. Do not rename the repository field. `index.json`
`ratingSummary` repeats each axis's status, confidence, provisional and sign-off
state for catalogue work.

The medal is derived from the four published endgame ratings by
`src/core/builds/ratings.ts` (`medalFor`). It is not a rating and is never
edited by the reviewer. Campaign leveling is not an input to it.

## 2. Scale

| Score | Meaning |
|---|---|
| 1-2 | Very poor; major practical problems |
| 3-4 | Poor; substantial weaknesses or restrictions |
| 5 | Average; functional with clear compromises |
| 6-7 | Good; effective with noticeable limitations |
| 8 | Very good; strong performance with relatively minor compromises |
| 9 | Excellent; unusually strong and supported by compelling evidence |
| 10 | Exceptional; best-in-class or close to it, with very strong evidence |

A 10 does not mean "viable", "strong" or "meets its design goal". It means the
evidence supports an exceptional claim **in that dimension**. When in doubt,
score lower and explain the gap.

## 2a. Status, confidence and evidence

A rating's **status** is editorial, not a measurement state:

| Status | Meaning | Scores it may carry |
|---|---|---|
| `VERIFIED` | Reproducible evidence of the dimension itself settles the score, with a named reviewer sign-off. Rare for a gameplay axis. | Any, including 10 |
| `REVIEWED` | A named reviewer assessed the dimension from evidence with rationale and limitations. No single reproducible artifact settles it. | Up to 9 |
| `ESTIMATED` | Reasoned from mechanics, build data or proxy measurements with no representative gameplay evidence. Provisional. | Lower scores only; never a new 9/10 |
| `UNMEASURED` | Not enough evidence to defend a score. Keep the current value if one exists and record the gap. | No new score |

Status is not confidence, and neither is the build's validation state. A rating is
never `VERIFIED` because its PoB data is verified. `PROPOSED`, `UNCALIBRATED` and
`FAILED` are generator plan/measurement statuses and never apply to a rating;
legacy review files carrying them are migrated with a warning on validation.

**Confidence** is `high`, `medium` or `low`. A high score with low confidence is a
contradiction: raise the evidence or lower the score.

The support record is `ratingEvidence.<axis>`: rationale, evidence, limitations,
facts, comparator, gap and sign-off. A number with no record is unsupported; the
review records the gap, it does not fill it.

## 3. Tankiness

Evaluate practical survivability, not a single EHP figure.

- Maximum hit taken for the damage types the content deals.
- Physical mitigation, conversion, armour, evasion, block, suppression,
  resistances and other layers.
- Recovery: regeneration, leech, recoup, on-hit recovery, and whether it is
  reliable while moving or only while stationary.
- Conditional defence uptime, flask dependence and charge requirements.
- Ailment and damage-over-time mitigation.
- Chaos resistance where the content requires it.
- Melee exposure and the need to remain in danger.
- Campaign and early-gearing survivability, not only pinnacle gear.

Distinguish unconditional from conditional defence. EHP that includes a
refreshable aegis is not the same as max hit against a physical one-shot. Name
the node, gem, flask or ascendancy that supplies each conditional layer.

## 4. Single target

Evaluate realistic boss damage and the conditions required to achieve it.

- Correct PoB configuration and enemy level.
- Main skill and support setup.
- Realistic overlaps, projectiles, stages, simultaneous hits and minion counts.
- Ramp time, cooldown ceiling and damage uptime.
- Charges, flasks, buffs, debuffs, curses, exposure and ailments.
- Positioning, proximity and auxiliary setup time.
- Damage while moving and during mechanics.
- Resource sustain.
- Whether the number is sustained or an idealized burst window.

Report every configuration assumption. A window number divided by a known
multiplier may be used as a derived comparison only when the multiplier and the
calculation are stated.

## 5. Map clear

Map clear is not inferred from PoB DPS. Use these advisory dimensions:

| Dimension | Suggested weight | What to look for |
|---|---:|---|
| Pack coverage | 25% | Area, chaining, explosions, proliferation, projectiles |
| Pack kill speed | 25% | Damage against a realistic pack, not a boss |
| Actions per pack | 20% | Stops, aims, channels, ramps, repositioning |
| Range and target acquisition | 15% | Reach, auto-targeting, off-screen and spread packs |
| Movement and downtime | 15% | Movement skill, speed, downtime between packs |

The weights are a review framework, not a deterministic grade. Never present
them as an ExileFoundry score.

Skill mechanics can establish potential coverage, not measured clear speed. A
scoped gameplay observation is valid only with level, gear, content and setup.
A campaign observation of a melee skill hitting few enemies must not be
generalised to a fully geared endgame character.

## 6. Cost

Evaluate the cost of reaching the performance the guide advertises.

- Required items, early upgrades, optional upgrades and chase items.
- Alternative items and crafting routes.
- Resistance, attribute, socket, colour and link requirements.
- Items that materially change functionality.
- SSF viability versus trade-league assumptions.

A cheap starter setup does not prove a cheap advertised endgame. State the
league, date, source and assumptions for every price. An undated price is an
evidence gap, not a rating input.

`cost` is inverted: 10 is the cheapest to self-fund, 1 is the most expensive.

## 7. Campaign leveling

Evaluate the whole campaign, not the finished build.

- Skill and support availability by level and act.
- Main skill effectiveness at each stage.
- Number and timing of transitions.
- Links, weapon and gear dependency.
- Attribute requirements and mana sustain.
- Tree route and respec burden.
- Defensive progression.
- Movement and practical pace.
- Actions per pack and boss friction.
- Whether the leveling setup is coherent or a temporary workaround.
- Whether a fresh-league player can obtain the required items.

Distinguish leveling with the final skill, leveling with a temporary skill, and
leveling a different archetype with a substantial later respec.

Read the published score from `ratings.leveling`. It is an integer 1-10 when a
campaign score exists and `null` when it does not; `null` is a recorded gap, not
a zero. Set `campaignLeveling.current` to that value. A recommended score is
allowed only when the campaign evidence is strong enough to defend it; otherwise
recommend `null` with status `UNMEASURED`. A strong endgame build does not earn a
high campaign score, and a smooth campaign does not raise an endgame axis.

Rate the **whole route**. A route that levels with one skill and swaps later is
judged on the route, not on the endgame skill at low level. Endgame checkpoint
DPS and technical validation counts are not campaign evidence.

## 8. High-score bar

Before assigning, raising or recommending 9 or 10, answer all of these:

1. What dimension-specific evidence supports the claim?
2. Which published build scores lower on the same axis, and what is the
   dimension-specific difference? Name it; "this feels better" is not a comparator.
3. What are the gear stage, budget, content, configuration and conditions needed
   to reach the performance?
4. Is the evidence at the advertised stage, not only a fully optimised endgame?
5. Is the number sustained rather than a best-case window?
6. What limitations or contradiction with known gameplay behaviour remain?
7. Who is the named human signing this score off, at which revision? The
   reviewing agent is not the signer.

A **10** additionally needs the strongest available evidence, a statement that no
published build clearly does better in that dimension and scope, and why it is not
merely "very strong".

If any answer is missing, use a lower score, keep the current score, or record an
evidence-gap finding. A newly asserted or raised 9/10 without a comparator,
limitations or human sign-off fails validation. A retained legacy 9/10 may still
be unsupported; report it as a finding rather than inventing support.

## 8a. What never establishes a score

- Single-target DPS, EHP, legacy gate status, checkpoint count or legacy
  generator grade.
- An archetype label, a skill name or a class stereotype. Mechanics matter, not
  the category.
- A campaign impression generalised to endgame, or an endgame measurement read
  back as campaign experience.
- One player's observation generalised to "players report", or a recording or
  test that did not happen.
- A guide sentence that restates its own rating.

Scoped observations are evidence for their scope only: state patch, level, gear
or budget, content and frequency. A melee observation from Acts 4-6 does not
prove an endgame clear score, and an endgame benchmark does not describe the
campaign route.

## 9. Recommended-rating rules

- Change a score only when the evidence supports the change.
- Keeping the current score is a valid result; explain why.
- Give every rating an editorial status and confidence; never use the generator's
  `PROPOSED`, `UNCALIBRATED` or `FAILED` on a rating.
- Never change a score because another build's score is different; compare the
  evidence first.
- A rating change is a recommendation. Do not edit the seed.
- When the current score is unsupported but not clearly wrong, keep it and file
  an evidence-gap finding rather than inventing a replacement.
- A 10 with no rating record, no comparator and no dimension-specific artifact is
  an unsupported claim even if the build is strong.
- Never invent a gameplay result, recording, test or sign-off. A supplied
  observation is evidence only at its stated scope.
