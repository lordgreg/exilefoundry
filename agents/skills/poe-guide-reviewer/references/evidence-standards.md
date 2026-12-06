# Evidence and confidence standards

Every material finding names where its support comes from. The reviewer may
describe evidence in prose, but the machine-readable review keeps four
independent fields:

- **rating status** - the editorial vocabulary for a score;
- **evidence status** - the generator's validation vocabulary for the artifact;
- **evidence type** - the nature of the support;
- **confidence** - how strongly the support justifies the claim.

They are not interchangeable. A `VERIFIED` repository fact can still have low
confidence for a gameplay claim; a gameplay observation can be direct evidence
with medium confidence.

## 1. Rating status vocabulary

An editorial score uses exactly these values (`docs/RATINGS.md` §5.1):

| Status | Meaning |
|---|---|
| `VERIFIED` | Direct, reproducible evidence of the dimension itself settles the score, signed off by a named reviewer |
| `REVIEWED` | A named reviewer assessed the dimension from evidence with rationale and limitations |
| `ESTIMATED` | Reasoned from mechanics or proxy data without representative gameplay validation; never a new 9/10 |
| `UNMEASURED` | Not enough evidence to defend a score; keep a current value if one exists and record the gap |

`PROPOSED`, `UNCALIBRATED` and `FAILED` are plan/measurement statuses and must not
be put on a rating. Legacy review files that do are migrated by the validator on
a copy, with a warning.

## 1a. Evidence status vocabulary

A finding's evidence item uses the generator vocabulary. Use exactly these values.
Do not redefine them.

| Status | Meaning |
|---|---|
| `VERIFIED` | Directly confirmed by a reliable source, reproducible calculation or repository artifact |
| `PROPOSED` | A recommendation or design choice not yet validated |
| `UNMEASURED` | No relevant measurement is available |
| `UNCALIBRATED` | Historical status only; not used by active v3 review |
| `FAILED` | Historical status only; active review reports the specific technical defect |

Active v3 review uses `VERIFIED`, `PROPOSED` and `UNMEASURED` for evidence. A
reviewer must never convert a measured metric into an editorial rating or treat
a preference as a technical defect.

## 2. Evidence type

| Type | Use for |
|---|---|
| `PoB-measured` | A number produced by the pinned PoB oracle or an existing committed measurement |
| `Script-validated` | A deterministic repository check (schema, decode, compilation or verification) |
| `Mechanically-researched` | Game mechanics established from authoritative game data or documented skill text |
| `Repository-derived` | A value read directly from a seed, compiled JSON, index or config file |
| `Gameplay-observed` | A direct observation with level, gear, content and revision stated |
| `Community-reported` | A credible third-party report with source, date and scope |
| `Estimated` | Reasoned inference where direct evidence is unavailable; never presented as measurement |
| `Unknown` | The evidence is missing; use with `UNMEASURED` |

## 3. Confidence

| Value | Meaning |
|---|---|
| `high` | The evidence directly supports the claim at the stated scope; another reviewer would reach the same conclusion |
| `medium` | The evidence supports the direction but leaves a material assumption or scope gap |
| `low` | The claim is plausible but depends on unmeasured behaviour, a proxy metric or a single unverified source |

Confidence is about the claim, not the reviewer's mood. A `VERIFIED` static fact
can be high confidence; a clear-speed judgment from DPS alone is low confidence
and should normally be left unmeasured.

## 4. Evidence hierarchy

Prefer evidence in this order, while weighing relevance to the specific claim:

1. Reproducible calculations from the project's PoB tooling.
2. ExileFoundry source data and deterministic validation output.
3. Current, authoritative game data and documented mechanics.
4. Direct gameplay observations with setup and scope recorded.
5. Credible community testing and reports.
6. Reasoned estimates where direct evidence is unavailable.

The hierarchy is not absolute. PoB cannot establish practical clear speed; a
scoped gameplay observation can be better evidence for that question. State the
scope.

## 5. Mandatory rules

- Never invent PoB numbers, prices, gameplay results or mechanics.
- Never claim in-game testing that did not occur.
- Never infer clear speed solely from DPS.
- Never infer survivability solely from EHP.
- Never infer campaign smoothness from endgame checkpoint DPS.
- Never treat an archetype label, class or skill name as a rating.
- Legacy gate and six-category grade data, if encountered, is historical only
  and is not an active quality or acceptance criterion.
- Record configuration assumptions and conditional effects.
- State when evidence is missing, stale or from a different revision.
- Separate facts, interpretations and recommendations.
- Scope observations to the exact setup and content tested; one player's report
  is not "players report".
- A 9/10 needs a named comparator, stated limitations and a named human sign-off
  when it is newly asserted or raised.
- Do not write "excellent clear" or "very tanky" without the reason.

## 6. Repository evidence map

| Evidence | Path / field |
|---|---|
| Catalogue snapshot | `src/generated/builds/index.json` `version` |
| Published status | `index.json` and build JSON `status` |
| Ratings and medal | `index.json` `ratings`, `ratingSummary`, `medal`; build JSON `ratings`, `ratingEvidence`; `src/core/builds/ratings.ts` |
| Rating policy | `docs/RATINGS.md`; sign-off hashes in `ratingEvidence.<axis>.signed` |
| Campaign leveling | build JSON `ratings.leveling` (integer or `null`) and `ratingEvidence.leveling` |
| Measured metrics | Compiled step measurements and exact provenance |
| Flasks-off | `src/generated/builds/validation/no-flasks.json` |
| Gem attribute debt | `src/builds-poe1/config/gem-attribute-exceptions.yaml` |
| Leveling steps | build JSON `steps`, seed `steps` |
| Gem acquisition | `src/generated/gem-levels.json`, `src/builds-poe1/config/gem-sources.yaml` |
| Gear and budgets | `src/builds-poe1/gear/*.yaml` and step-plan guidance |
| Patch identity | `src/generated/patch-facts.json`, build JSON `pipeline` |
| PoB code | `public/builds/<id>.pob`, build JSON `pob.byStep` |
| Guide claim | build JSON `guide.<section>.text` |
| Review protocol | `docs/BUILD-REVIEW.md` E0-E4 tiers |

## 7. Provenance

Every `review.json` records:

- `catalogueRevision` - the catalogue snapshot reviewed;
- `provenance.repositoryRevision` - `git rev-parse HEAD`;
- `provenance.reviewedFiles` - the artifacts actually read;
- `provenance.tooling` - the commands or tool versions used, including "none"
  when the review was document-only.

A regression review additionally records both revisions in `regression` and
names the compared artifact path for each.

## 8. Limitations

`limitations` is mandatory and may be empty only when the review genuinely
verified everything in scope. Typical entries:

- no in-game playtest;
- no campaign score in the repository (`ratings.leveling` is `null`), or no
  campaign playtest log;
- no dated economy snapshot;
- clear speed inferred from mechanics, not measured;
- a build excluded from a live PoB check because the pinned toolchain was not
  available;
- a rating kept because the replacement would itself be unsupported.

## 9. What not to do

- Do not cite a guide sentence as proof of its own number.
- Do not compare measurements from different stages or configurations.
- Do not mix profiles (`standard`, `dad`, `league-start`) without naming it.
- Do not quote a private chat, video timestamp or screenshot as the only source
  for a required number.
- Do not fill a missing value with a plausible estimate and omit the label.
