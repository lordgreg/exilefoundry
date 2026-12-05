# Step template

Use one authored step for each meaningful playable snapshot. Keep step ids stable
when triggers change. Use repository seed/schema fields as canonical; this
template is an authoring aid, not a parallel validator or scoring system.

## Identity and transition

| Field | Value |
|---|---|
| Stable step id | |
| Title and root | Leveling / Campaign / Maps / Endgame |
| Level and supported trigger | |
| Previous step | |
| Transition rationale | |

## Complete snapshot

- Class and ascendancy:
- Skills, supports, gem levels, links and acquisition:
- Equipment by slot, requirements and acquisition assumptions:
- Attributes and resource/reservation fit:
- Complete passive tree and ascendancy allocation:
- PoB configuration, exact measured checkpoint and evidence reference:
- Measured damage metric, life and relevant defences:
- Unknowns and practical alternatives:

## Ordered tree delta

Record allocations in legal order from the previous complete tree. Include
refunds/reallocations, keystones, masteries and weapon-set points where
applicable. Explain an unchanged tree. Validate intermediate connectivity,
point budgets and requirements with the repository tooling.

| Order | Node | Action (allocate/refund) | Reason |
|---:|---|---|---|
| | | | |

## What to work on next

Prioritize next allocations, skill/support upgrades, attributes, gear,
resistances and ascendancy trials. These are recommendations, not prerequisites;
state actual equip/use prerequisites separately.

## Comparison notes

For each useful alternative, record the changed variable, comparable level,
budget and PoB configuration, measured impact on the appropriate damage metric,
life and relevant defences, plus cost and usability trade-offs. Do not assign a
threshold, pass/fail grade or global-optimality claim.

## Editorial notes

Record editorial ratings separately from measurements using
`docs/RATINGS.md`. Include evidence, limitations, confidence and required human
sign-off. Never derive ratings from a PoB number.

## Historical fields

Older copies of this template may contain gate thresholds, calibration keys or
checkpoint grades. Those fields and outputs are historical and inactive; do not
recreate them in current authoring or use them as acceptance criteria.
