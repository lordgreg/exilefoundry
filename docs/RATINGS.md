# Build ratings: five editorial axes

> **Build Generation v3 policy (2026-12-05):** This document's historical
> references to gates, calibrated floors, checkpoint grades, and GO/FIX/STOP
> are superseded. Current guides use PoB measurements to inform prioritized
> improvements, not as performance certification. Editorial ratings remain
> independent, evidence-backed editorial judgments; they are not derived from
> measured values. See `PLAN.md` for the binding policy.

> PoB tells us what the build measures. A rating tells a player what the build is
> like to play.

**Status:** active · **Audience:** guide authors, reviewers, maintainers ·
**Scope:** the published 1–10 ratings and the derived medal · **Companions:**
[BUILD-REVIEW.md](./BUILD-REVIEW.md), [STEPS.md](./STEPS.md),
[rating-methodology.md](../agents/skills/poe-guide-reviewer/references/rating-methodology.md)

This is the canonical policy for ExileFoundry's build ratings. It defines what
each axis means, the scale, the evidence a score needs, when a score may be 9 or
10, and how the ratings relate to the PoB gates and the checkpoint grade. The
reviewer reference restates these rules for review work; where the two disagree,
this document wins and the reference is corrected.

## 1. Three systems, three different jobs

ExileFoundry publishes editorial ratings next to machine measurements. They
answer different questions and are never interchangeable.

| System | Question it answers | Produced by | Is it a rating? |
|---|---|---|---|
| **PoB checkpoint validation** | Does the build meet the published life, EHP, max-hit, DPS, resist and chaos-res floors at each checkpoint, with the pinned config? | The pinned PoB oracle and `scripts/builds/gates.yaml`, through `builds:verify` | No |
| **Checkpoint grade** | Is this build plan valid and ready at this checkpoint? (The generator's six categories: damage, survivability, progression, gear accessibility, playability, tree efficiency.) | The deterministic generator script, from gate results | No |
| **Published gameplay ratings** | How is this build expected to play, and how does it compare with the other builds we publish? | Reviewed editorial judgement against this document | Yes |

Hard separations:

- **A gate pass proves the floor was met.** It does not prove the build is tanky,
  strong, fast or recommended. "Meets the gate" is not a rating.
- **The checkpoint grade measures plan quality**, not play experience, and keeps
  its existing meaning. It is never published in place of a rating, and no rating
  may be derived from it.
- **No rating is computed from gate metrics, DPS, EHP or checkpoint count.** If a
  number in one system moves, a score in the other does not move with it.
- **No score in one system raises a score in another.** A verified build with a
  `PASS` grade can still be an average mapper and an awkward campaign. Changing a
  rating changes no gate result and no checkpoint grade.
- **Gates, gate profiles and checkpoint definitions are not retuned to move a
  rating.** A rating that disagrees with a gate is a rating finding, not a reason
  to change the gate.

The site publishes the four endgame ratings and the medal. The checkpoint grade
stays an authoring and review artefact.

## 2. The five axes

Each axis is rated independently, on the same 1–10 scale, and describes a
different part of the experience.

| Axis | Published field | Direction | The question it answers | Scope |
|---|---|---|---|---|
| Tankiness | `ratings.tankiness` | 10 = toughest | How reliably does it survive the content it advertises? | Endgame |
| Single target | `ratings.singleTarget` | 10 = highest realistic boss damage | How much damage does it actually land on a boss, under real conditions? | Endgame |
| Map clear | `ratings.clear` | 10 = fastest, cleanest mapping | How efficiently and comfortably does it clear ordinary maps? | Endgame |
| Cost | `ratings.cost` | 10 = cheapest | How much does the advertised performance cost to reach? | Across the advertised progression |
| Campaign leveling | `ratings.leveling` (nullable) | 10 = smoothest campaign | How good is the whole campaign route the guide tells a player to follow? | Campaign (Acts 1–10) |

Rules that apply to every axis:

- **Independence.** A strong axis never compensates for a weak one. A build may
  be excellent at bossing and average at mapping; both ratings appear as they are.
- **Scoped claims.** Every rating is a claim about the build the guide actually
  advertises, at the budget and stage it advertises. A rating that only holds
  with unlimited currency is a different claim and must be stated as such.
- **Conditions are named.** If a rating depends on a flask, charge, ramp, unique,
  proximity, uptime or party member, the rationale names it. An unconditional
  score for a conditional performance is wrong even when the number is right.
- **One scale.** The published meaning of every score is the one in §3. Do not
  invent axis-specific ladders: a 9 on one axis means the same thing as a 9 on
  another, allowing for the inverted `cost` axis.

## 3. The 1–10 scale

The scale is the same for all five axes, including campaign leveling. `cost` is
inverted because cheap is good: 10 is the cheapest to self-fund, 1 the most
expensive.

| Score | Meaning | Guidance |
|---:|---|---|
| 1–2 | Very poor | Severe practical weaknesses; unusually slow, fragile, expensive or awkward in this dimension. |
| 3–4 | Poor | Clearly below average; significant limitations dominate the experience. |
| 5 | Average / functional | Works, with noticeable trade-offs; neither a strength nor a major weakness. |
| 6–7 | Good | Solid performance with visible limitations; a reasonable choice for the intended content. |
| 8 | Very good | Strong performance; weaknesses exist but rarely dominate normal play. |
| 9 | Excellent | Consistently among the stronger options we publish for this dimension; needs convincing evidence and a comparator. |
| 10 | Exceptional | Best-in-class or close to it in this dimension; rare and evidence-heavy. |

Apply the scale as follows:

- **A 10 does not mean** viable, strong, meets its design goal, passes its gates
  or recommended. It means the evidence supports an exceptional claim **in that
  dimension**, for the advertised scope.
- **When in doubt, score lower** and explain the gap in the rationale and
  limitations. A conservative score with a stated gap is better than an
  optimistic score with none.
- **Scores are integers.** A half-point is a decision someone avoided.
- **Do not reuse a score across axes.** An excellent single-target build is not
  thereby a good mapper, and a smooth campaign does not imply good endgame clear.
- **High scores are uncommon by design.** If every strong build receives 9 or 10,
  the scale has stopped discriminating. There is no quota in either direction;
  each score is justified on its own evidence.

## 4. The axes in detail

### 4.1 Tankiness

Evaluate practical survivability, not one defensive number.

- Largest hit survived for each damage type the content deals: physical, fire,
  cold, lightning and chaos.
- Layers: life or energy shield, armour, evasion, block, suppression, avoidance,
  resistances and overcap, conversion, damage taken modifiers.
- Recovery: regeneration, leech, recoup, on-hit recovery, flasks; whether it works
  while moving or only while stationary.
- Uptime of conditional defence, and what supplies it: a node, gem, flask,
  ascendancy, charge or enemy state.
- Ailment and damage-over-time mitigation.
- Playstyle exposure: melee range, stationary casting, channelling, minion
  proximity, the need to stand in the pack.

Must not be inferred from: EHP alone, maximum life alone, one max-hit figure, or
a defensive gate pass. A gate pass means the floor was met; a 10 means the build
is exceptional across realistic damage types, recovery and uptime, which is a
much stronger claim.

A 10 requires that the strongest layers hold under realistic encounter
conditions, that no damage type is a soft spot the guide hides, and that the
defence does not collapse when a flask, charge or on-hit condition is removed.

### 4.2 Single target

Evaluate realistic boss damage and the conditions required to achieve it.

- The PoB configuration and enemy level must match the advertised checkpoint.
  Name every enabled input: flasks, charges, ailments, curses, exposure,
  ascendancy buffs, ramping stacks, banners, totems, minion counts.
- Sustained damage versus an idealised burst window. Label each headline number
  as sustained, ramped or window.
- Ramp time: Trauma, poison, ignite, Wither, charge generation, brand or totem
  setup, minion travel.
- Uptime during mechanics: damage while moving, during invulnerability phases,
  while repositioning or refreshing.
- Required proximity, channelling, standing still, attack or cast windows.
- Resource sustain: can the character pay for the rotation at boss pace?
- Whether every included skill and minion is actually active and sustainable for
  the duration of a boss fight.

An enabled flask is not a proven flask. A flask that cannot be sustained through
a boss encounter belongs in the window configuration, not the sustained one, and
the score uses the sustained number. Any conditional maximum is published and
labelled as such; it is never quoted as guaranteed damage.

Must not be inferred from: a DPS field with unnamed inputs, a gate floor, or a
mapping setup's damage.

### 4.3 Map clear

Map clear evaluates how efficiently and comfortably the build clears ordinary
map content. It is **not** inferred from PoB DPS, single-target damage, a gate
pass, a checkpoint grade, the skill's archetype label or its name.

Advisory dimensions for the assessment:

| Dimension | Suggested weight | What to look for |
|---|---:|---|
| Pack coverage | 25% | Effective area, projectile spread, chaining, explosions, proliferation, persistent area, hitting more than one pack |
| Pack kill speed | 25% | Time and actions to kill ordinary white and magic packs at the advertised gear stage, not boss damage |
| Actions per pack | 20% | Attacks, casts, placement, targeting decisions, setup actions, repeated engagements |
| Range and target acquisition | 15% | Melee contact requirement, projectile or spell range, auto-targeting, minion acquisition, enemies outside immediate proximity |
| Movement and downtime | 15% | Can damage continue while moving? Does the skill require stopping, recasting, waiting, ramping or repositioning? |

These weights are a review framework, not a published score computation. Use them
to structure the argument; never present a weighted result as an ExileFoundry
score.

Evaluate the mechanics, not the archetype:

- **Melee strikes and slams:** actual area, splash or secondary effects, overlap,
  attack speed, pack density and how often the player re-engages. Being melee is
  not an automatic penalty, but short effective range and repeated single-target
  engagement are real costs.
- **Chaining skills:** chain count, range, damage falloff and whether chains
  propagate through realistic packs rather than idealised clusters.
- **Projectile and bow skills:** projectile count, spread, pierce, fork and chain,
  and how much of a pack is hit per attack. Being ranged is not an automatic 10.
- **Brands, totems, traps and mines:** placement and setup actions, activation
  delay, target acquisition, coverage, and whether the player can move while
  damage is dealt.
- **Minions:** count, attack range, acquisition, travel and ramp, uptime, and how
  much the player must intervene. Minion count alone is not clear speed.
- **Damage over time, contagion and proliferation:** spread mechanics, radius,
  kill threshold, time to kill, stragglers, and reapplication to isolated enemies.
- **Persistent area and walking builds:** effective radius, required proximity,
  movement continuity, and whether the defence allows continuous movement.
- **Automatic-movement skills:** traversal and acquisition against loss of
  control, safety and consistency.

A cluster-clearing melee shockwave is still a real strength and must be credited.
The score reflects practical coverage, acquisition and actions per pack, not
whether the skill has any area damage at all.

### 4.4 Cost

Cost rates access to the performance the guide advertises, for the economy and
stage it is written for. It is not DPS per currency unless that is explicitly the
documented definition, and it is not a shopping list price.

- **Mandatory versus luxury.** Separate the items without which the build does
  not function from upgrades that only add headroom. A luxury item must not
  inflate the cost rating; a missing mandatory item must not be hidden by a cheap
  starter.
- Required uniques and their availability, including rolls and corruption.
- Required influenced, crafted, enchanted, implicit or special-base items, and
  the crafting difficulty and determinism of getting them.
- How many mandatory high-tier rare affixes the build needs, and whether it
  functions on league-start rares.
- Whether basic functionality depends on trade at all, and whether an SSF or
  deterministic acquisition route exists.
- Cost at the relevant stage: league start, early maps, red maps, pinnacle. One
  number cannot describe all four; say which stage the rating addresses.
- Resistance, attribute, socket, colour and link requirements that force
  purchases.

Every price quoted as evidence carries a **league, a date, a source and the
assumptions behind it**, plus a sample size where the source offers one. An
undated price is an evidence gap, not a rating input. Where price data is
missing or thin, the answer is unknown with lower confidence, never "cheap by
default".

Cost is inverted: 10 is the cheapest to self-fund, 1 the most expensive. A cheap
starter setup does not prove a cheap advertised endgame, and an expensive
endgame does not by itself earn a low score if the mandatory core is cheap.

### 4.5 Campaign leveling

Campaign leveling rates the **complete campaign route the guide recommends**,
from the first skill to entering maps. It is not the endgame build viewed at low
level, and it is not inferred from checkpoint DPS or the number of gates passed.

- The starting skill: how early it is available, how effective it is, and whether
  it is naturally acquired or needs trade.
- The intended skill: when it becomes available and practical, and what the route
  does before then.
- Number, timing and clarity of skill, support and gear transitions; whether each
  transition is an upgrade in practice, not only in PoB.
- Dependencies on specific links, weapon bases, attributes, uniques or purchases,
  and what happens when a player has none of them.
- Campaign pack clear and single-target performance at representative points,
  judged from mechanics and, where available, scoped observation.
- Defensive comfort and recovery through Acts 1–10, including act resistance
  penalties and the first genuinely dangerous stretch.
- Mana and resource sustain, flask reliance.
- Passive-tree detours, respec cost and whether the route arrives at the endgame
  tree coherently.
- Movement, actions per pack and boss friction.
- SSF compatibility when the build claims it.
- How much the campaign playstyle differs from the advertised endgame playstyle.

A route that levels with one skill and later swaps to another is rated on the
**whole route**. A different leveling skill is not a penalty by itself: evaluate
whether the transition is clear, practical and worth its cost. Conversely, a
strong endgame skill does not make the campaign smooth, and a smooth campaign
does not raise any endgame score.

### 4.6 Endgame and campaign are separate claims

- The four published axes describe endgame performance, and for `cost` the access
  to it, at the advertised budget, gear and content. Campaign leveling describes
  the Acts 1–10 route into maps.
- Endgame evidence settles endgame scores; campaign evidence settles the campaign
  score. Neither substitutes for the other.
- A scoped campaign observation must not be generalised to a fully geared
  endgame character, and an endgame measurement must not be read back as campaign
  experience.
- If a build's identity is "league starter" or "SSF-friendly", the campaign score
  and the cost score are where that claim is tested, and both must survive the
  guide's own route.

## 5. Evidence, status and confidence

A score without support is an opinion with a number attached. Every published
rating must therefore be backed by a record containing, alongside the number:

- the **rationale** — why this score, in this dimension, for this scope;
- the **limitations** — the known caveats that could move it;
- the **evidence** — the artifacts, measurements, mechanics or observations it
  rests on, each with its scope;
- the **evidence status** and a **confidence** label;
- the **sign-off** — who reviewed it and at which revision, or that nobody has.

The seed and the compiled JSON currently carry the number only. The record above
is required for every rating that is reviewed, changed or re-signed; how it is
stored is an implementation decision (§10). A numeric rating with no record is
unsupported, and the fix is to establish the record, not to lower the number.

### 5.1 Evidence status

| Status | Meaning | Scores it may carry |
|---|---|---|
| `VERIFIED` | Reproducible evidence of the dimension itself settles the score, and a named reviewer signed it off. The record names the artifacts. Rare for a gameplay axis. | Any, including 10 |
| `REVIEWED` | A named reviewer assessed the dimension from evidence that includes scoped gameplay or mechanic-level analysis, with rationale and limitations recorded. No single reproducible artifact settles it. | Up to 10, when the exceptional-evidence requirements of §6 are met |
| `ESTIMATED` | Reasoned from mechanics, build data or proxy measurements with no representative gameplay evidence. Honest, useful, and provisional. | Up to 8 |
| `UNMEASURED` | Not enough evidence to defend a score. Keep the current value if one exists and record the gap; never invent a replacement. | No new score |

Status describes the support behind a score, not the reviewer's confidence in
their own opinion, and not the build's validation state. **A rating is never
`VERIFIED` merely because the build's PoB data is verified**; that is a claim
about the build, not about the dimension being rated.

The rating status set is `VERIFIED`, `REVIEWED`, `ESTIMATED` and `UNMEASURED`.
It extends the repository's existing status glossary rather than competing with
it: the generator's `PROPOSED`, `UNCALIBRATED` and `FAILED` describe plans,
measurements and gates, never an editorial score, and `REVIEWED` and `ESTIMATED`
have no plan or gate counterpart. Use each word only for what it already means
and do not invent a further vocabulary for ratings.

### 5.2 Confidence

| Confidence | Meaning |
|---|---|
| high | The evidence directly supports the claim at the stated scope; another reviewer with the same artifacts would reach the same score. |
| medium | The evidence supports the direction but leaves a material assumption or scope gap. |
| low | The claim is plausible but rests on unmeasured behaviour, a proxy metric, or a single unverified observation. |

A high score with low confidence is a contradiction. Either raise the evidence or
lower the score.

### 5.3 Scoped gameplay observations versus benchmarks

Player experience is evidence, and it is evidence with a scope. Record it as an
observation, and say what it covers.

| Claim | What it needs |
|---|---|
| "During Acts 4–6 this route often hits only the enemies directly in front of the character." | A scoped observation: patch, character level, gear or budget, content, how often, and what the player did. It supports a campaign assessment at that scope. |
| "This build deserves 9/10 map clear." | Endgame evidence at the advertised budget: representative mapping behaviour, pack coverage, acquisition and actions per pack, a same-stage comparator and reviewer sign-off. |
| "This build is the fastest mapper we publish." | Benchmark-grade evidence: a comparable method across builds (same content, same gear stage, recorded or reproducible runs). Scoped observations and mechanics arguments cannot establish a catalogue-wide ranking. |

Rules for observations:

- One player's experience is a data point, not a universal benchmark. Record it
  as such and do not restate it as "players report".
- State the setup: patch, level, budget, gear, content, controls and ping where
  relevant.
- A scoped observation may justify lowering a score whose claim it contradicts.
  It does not by itself prove an endgame score, up or down.
- Never invent an observation, a recording or a test to fill a gap. "No
  representative gameplay evidence" is a complete and acceptable answer.

### 5.4 Recorded revisions

A rating whose rationale cites a measurement is bound to that measurement. The
record names the facts it was written against, so a declared fact that moves
makes the sign-off stale. A change to the advertised scope, gear stage or
content makes the rationale stale even when no declared fact moved. Either way
the rating must be re-reviewed before it can be re-signed. Do not carry a signed
rating across a revision it was not reviewed against.

## 6. High scores: 8, 9 and 10

High scores are claims about the scale, so they need arguments, not adjectives.

**8 — very good.** Requires dimension-specific evidence, the limitations named,
and evidence at the advertised stage. A same-stage comparison is strongly
preferred: what is it being compared with, and why is the difference real?

**9 — excellent.** Requires all of:

1. a dimension-specific argument explaining why the build is unusually strong;
2. a **comparator**: a same-stage comparison that names what is being compared —
   a published build, an archetype baseline or another documented reference — and
   states the dimension-specific difference and the equivalent conditions (gear
   stage, budget, content, configuration). It does **not** have to be a build that
   already carries a lower published score; requiring one would make every 9 wait
   on another review and make the scale circular;
3. **context**: the gear stage, budget, content, configuration and the conditions
   needed to reach the performance;
4. evidence at the advertised stage, not only a fully optimised endgame;
5. **human sign-off** by a named reviewer against a named revision;
6. no unresolved material contradiction between the score and known gameplay
   behaviour, including scoped observations.

**10 — exceptional.** Requires everything a 9 requires, plus the strongest
available evidence in that dimension, a claim that no published build clearly
does better in that dimension and scope, and a statement of why the score is not
merely "very strong". A 10 is rare by definition; if the argument would also
justify several other builds, the scale is being used as a synonym for "good".

If any requirement is missing: use a lower score, keep the current score, or
record an evidence-gap finding. Do not add the missing evidence after the fact in
prose, and do not describe an unvalidated score as gameplay-verified.

## 7. The medal

The medal is derived from the four published endgame ratings by
`src/core/builds/ratings.ts` (`medalFor`). It is not a rating, it is never
hand-set, and it is not edited by a reviewer.

| Medal | Rule (first match wins) |
|---|---|
| `S+` | minimum of the four axes ≥ 9 **and** average ≥ 9.5 |
| `S` | average ≥ 8 **and** minimum ≥ 6 |
| `A` | average ≥ 6.5 **and** minimum ≥ 5 |
| `B` | average > 5.5 |
| `C` | otherwise |

Consequences of that formula, which are intended:

- **A single weak axis caps the medal.** The minimum conditions are why a build
  cannot claim `S` while publishing a 4.
- **`S+` is deliberately hard.** Every axis must be 9 or 10 and the average 9.5
  or better, so `S+` is a statement about the whole build, not one dimension.
- **Cost participates.** Because `cost` is inverted, the medal rewards builds that
  are cheap to self-fund. That is the existing meaning, not an accident.

The medal formula is unchanged by this document. Campaign leveling is **not** an
input: the medal describes the four published endgame axes exactly as it does
today. Folding campaign leveling in, reweighting the axes or changing the
thresholds is a product change with its own versioned decision and migration; it
must not arrive as a side effect of adding a rating. Until such a decision, a
campaign score never moves a medal, and never appears inside the medal's
definition.

A high medal does not license a high axis score, and a low medal does not refute
one. The per-axis ratings and their evidence are the detailed claim; the medal is
a summary of four numbers.

## 8. Reviewing and changing a rating

- **Read the source, not the prose.** Check the seed, the compiled build JSON and
  the gate report. A guide sentence is not evidence for its own number.
- **Propose only what the evidence supports.** A rating change is a
  recommendation with a rationale, a status, a confidence, its limitations and a
  sign-off. Keeping the current score is a valid outcome and must be explained.
- **Never move a score because another build's score differs.** Compare evidence
  first, then scores.
- **Never edit the seed to change a rating.** Reviewers recommend; the owner
  applies and the record names who accepted.
- **Review the catalogue at one revision.** Ratings are comparable only when they
  were reviewed against the same catalogue snapshot. Flag builds reviewed against
  a different patch in the audit rather than silently comparing them.
- **Treat an unsupported current score as an evidence gap, not a licence to
  guess.** When the current score is unsupported but not clearly wrong, keep it
  and record the gap.
- **Keep the three systems separate in the write-up.** Report gate results, the
  checkpoint grade and the editorial rating as three findings, not one.

## 9. Terms

| Term | Meaning |
|---|---|
| **Editorial rating** | A 1–10 reviewed judgement about how a build plays, distinct from any measurement. |
| **Comparator** | A same-stage reference — a published build, archetype baseline or documented comparison — used to show the dimension-specific difference is real. It need not already carry a lower published score. |
| **Context** | The gear stage, budget, content, configuration and conditions under which a score is claimed to hold. |
| **Sign-off** | A named reviewer's acceptance of a score at a named revision, recorded with its rationale. |
| **Scoped observation** | A player's reported experience with patch, level, gear, content and frequency stated; evidence for that scope only. |
| **Benchmark** | A comparison across builds or runs made with a shared method, strong enough to support a catalogue-wide ranking. |
| **Mandatory item** | An item without which the advertised build does not function. |
| **Luxury upgrade** | An item that adds headroom or comfort but is not needed for the advertised performance. |

## 10. What this document does not decide

- Whether any of the four endgame axes may become nullable. They stay required
  integers so `medalFor`, the catalogue sort and the existing UI/types keep
  working. An endgame axis without support keeps its legacy value as
  provisional (`UNMEASURED`), never `null`. A nullable endgame axis would be a
  product decision with its own medal, sorting and display semantics.
- Gate thresholds, gate profiles and checkpoint definitions. They stay as they
  are; a rating never justifies changing them.
- Any individual build's scores. This document defines the rules; applying them
  to the catalogue is a separate, evidence-backed audit.

## 11. Implementation and generated artifacts

The storage shape decided for this repository is:

- `ratings.tankiness`, `.singleTarget`, `.clear` and `.cost` are the four
  canonical endgame integers; `ratings.leveling` is the optional campaign score
  and may be `null`. Only campaign is nullable.
- `ratingEvidence` (a sibling of `ratings`) is the authored per-axis record:
  status, confidence, rationale, evidence, limitations, scoped facts, comparator,
  gap and sign-off. The compiled build publishes the resolved records, and the
  catalogue index publishes a compact `ratingSummary` per axis. A comparator is a
  same-stage `stage` and `comparison`; its optional `build` must be a published
  build id when used as a link, and is omitted for an archetype or external
  reference. No comparator is required to carry a lower published score.
- A seed with no record for an axis keeps its number as `UNMEASURED` and
  provisional, with no invented rationale. Legacy scores therefore stay visible
  but are never presented as reviewed or verified. Legacy eligibility is not
  "any number left without evidence": the exact id/axis/value must appear in the
  immutable pre-migration manifest (`src/builds/config/rating-legacy.yaml`), which
  is pinned by an inline map in the regression tests. A new seed, a
  raised score or a changed score has no legacy entitlement and must author
  evidence; a new build is never added to the baseline. An explicit `UNMEASURED`
  record can keep only the pre-migration value and is never signed. Campaign
  leveling has no legacy values.
- The verify path re-resolves every rating record after it writes new
  measurements. A measured fact that moved leaves the old signature stale: it is
  published as `signOff: stale`, provisional, with no verified claim and no Boss
  killer chip, so the new numbers stay available for a human re-sign. Verify also
  re-derives every seed-owned field and stamps the mechanics `seedHash` it
  measured (from the authored seed, before PoB-only derived fields are injected)
  and refreshes the catalogue index from the details. No stale summary, seed
  identity, medal or chip is left behind.
- A complete `REVIEWED`/`VERIFIED` claim, including a 9 or 10, may compile before
  it is signed. It compiles as a **draft**: provisional, not listed as published,
  no Boss killer chip, and blocked from becoming `verified` until the signature
  is valid. The supported first-time flow is **author → `builds:build` (unsigned
  draft) → `builds:verify` (measure and expose facts) → `builds:sign-rating` →
  `builds:build` (publishes)**. A mechanics edit can go **edit → verify → sign →
  compile** directly; verify refreshes the seed fields and hash. Partial sign-offs
  on several high axes keep the build in draft until every reviewed axis is
  signed. Existing verified legacy `UNMEASURED` scores are not draft blockers.
  The first compile of an unmeasured seed writes a draft and may hold gate facts
  as not-yet-resolved; verify and signing resolve those facts strictly.
- A sign-off is a named reviewer's acceptance of one claim. Its claim digest
  covers the score, dimension, status, confidence, rationale, evidence,
  limitations, comparator and fact paths; its facts digest covers the resolved
  values of the declared facts. Both use the repository's SHA-256 content-hash
  convention. Changing any signed part invalidates the sign-off; a high score
  with an invalid sign-off fails the build.
- `builds:sign-rating` signs only when the seed's current mechanics hash and the
  current patch facts match the compiled build, the timestamp is valid and not in
  the future, the axis is scored (not `UNMEASURED`), and the candidate claim
  passes the same validation the compiler uses. It validates before writing the
  stamp.
- Facts must be scoped scalar game facts such as
  `gates.maps-red.metrics.ehp`. Ratings, their evidence, the guide prose, the
  published PoB code and whole objects/arrays are rejected: they are editorial,
  self-referential or too coarse to bind a score.
- **Generated PoB notes contain no ratings or rating statuses.** The committed
  PoB codes created before this rule still carry an old baked `Ratings:` line;
  they are deliberately left unchanged, and no PoB code or paste was regenerated
  for this change. Verify reuses a committed payload when its **only** XML
  difference is that exact historical line inside the notes block; any real
  measurement, configuration or prose change still produces a fresh code without
  it, so the old numbers retire on the next genuine PoB change. This keeps
  `builds:verify` byte-stable and the existing pastes valid for rating-only
  edits. The next real `builds:verify` regeneration is followed by
  `builds:publish-pobs` as usual.
