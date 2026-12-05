# Comparison methodology

Comparison is how a catalogue stays honest. A rating that is defensible in
isolation can still be inconsistent with the build next to it.

## 1. Comparable cohorts

Compare like with like:

- the same content goal (campaign, mapping, bossing, all-round);
- the same budget band (`starting`, `early`, `ssf-start`, `ssf-week1`, `trade`);
- the same advertised playstyle profile (for example low-APM, tanky,
  league-start);
- the same playstyle profile (low APM, tanky, fast mapper, bosser);
- the same progression stage (league start versus fully geared);
- the same dimension and rubric.

A build is not penalised for intentionally choosing a different profile. State
which promise is being compared; no profile defines a mandatory performance
floor.

## 2. Preserve profiles

- Do not silently move a build from `dad` / low-APM to a high-performance
  profile during review.
- Do not compare a `dad` clear rating with a bow mapper's clear rating as if the
  builds made the same promise.
- If a guide advertises low APM, reward sustained, low-action performance and
  do not reward a theoretical burst the profile cannot use.
- If a guide advertises a low budget, compare the gear the guide actually
  requires, not the reviewer's ideal endgame.

## 3. Same dimension, same evidence

For each dimension, compare the same kind of evidence:

| Dimension | Comparable evidence |
|---|---|
| Tankiness | Maximum hit, EHP, resistances, recovery, conditional uptime |
| Single target | Same checkpoint, enemy level, config and buff assumptions |
| Map clear | Mechanics, actions per pack, coverage and movement; not DPS alone |
| Cost | Same league/date/source assumptions, required items only |
| Campaign | Same acts, level transitions, gem availability and respec burden |

Do not compare a red-map measurement with a pinnacle measurement. Do not compare
a windowed burst with sustained damage. Do not compare a six-link endgame setup
with a four-link campaign setup.

## 4. Catalogue consistency checks

For every pair of similar builds, ask:

1. Do they receive the same score for the same evidence?
2. If not, what dimension-specific difference explains it?
3. Is the difference visible in the artifacts, or only in the prose?
4. Does one build get a 9/10 from a single number while another needs several?
5. Does one build's rating depend on a condition the guide hides?

Record the pair, the difference and the explanation. "Different build" is not
an explanation.

## 5. Regression comparisons

A regression review compares two revisions of one build.

Rules:

- Name both revisions and the artifact path used on each side.
- Compare the same checkpoint, config, budget and profile.
- Prefer like-for-like seed changes. If the old revision used an illegal jewel,
  gem, item or configuration, the delta is not a clean improvement or
  regression; label it a correction and state the confound.
- Compare more than DPS: tree, gems, gear, sustain, recovery, maximum hit,
  clear mechanics, cost, ratings and guide claims.
- Report a trade-off when one dimension improves and another regresses.
- Do not call a revision better because one headline number rose.
- Do not call a revision worse because a previously inflated number fell; that
  can be an honesty improvement.

## 6. Regression classifications

| Verdict | Use when |
|---|---|
| `IMPROVEMENT` | The new revision is better on the advertised intent without a material regression |
| `REGRESSION` | A material dimension got worse and the change does not justify it |
| `TRADEOFF` | One dimension improved and another declined; the guide must state the trade |
| `NO_MATERIAL_CHANGE` | Evidence is equivalent within the measurement's scope |

This classification summarizes only the comparison. It is not a score or a
publication recommendation; editorial ratings stand on their own evidence.

## 7. Prioritisation

When the catalogue has many findings, order corrections by:

1. illegal, unsafe or misleading claims (`CRITICAL`);
2. unsupported high ratings that change a player's choice (`MAJOR`);
3. missing evidence behind a published score (`MAJOR` or `MODERATE`);
4. consistency corrections with no evidence change (`MODERATE`);
5. wording and clarity (`MINOR`).

A catalogue review that lists every build but never prioritises is not
actionable.
