# Review report template

Every review produces `review.md` and `review.json` in the same directory. Replace
every placeholder; remove sections that truly do not apply and say why.

The JSON example is structural only. Its scores are placeholders, not
recommendations.

## 1. `review.md` - individual or rating-only

```markdown
# <Build name> review

- Reviewer: poe-guide-reviewer
- Date: <YYYY-MM-DD>
- Revision: <git sha>
- Catalogue snapshot: <index version>
- Mode: individual | ratings
- Build: <id> (<status>)
- Patch / PoB ref / tree: <patch> / <pobRef> / <treeVersion>
- Review artifacts: <scratch path>

## 1. Executive summary

<One paragraph: what the guide promises, what the evidence supports, and the
single most important finding. No hedging.>

## 2. Build identity and review scope

| Field | Value |
|---|---|
| Build id | |
| Class / ascendancy / family | |
| Main skill | |
| Intended content and budget | |
| Profile | advertised playstyle / budget / content |
| In scope | |
| Out of scope | |

## 3. Evidence available and unavailable

| Evidence | Value / path | Status | Confidence |
|---|---|---|---|
| Exact measurement input / code / report | | | |
| Flasks-off | `validation/no-flasks.json` | | |
| PoB code | `public/builds/<id>.pob` | | |
| Gameplay | none | UNMEASURED | low |

State what was not tested.

## 4. Technical correctness

<Gem legality, acquisition, tree budget, item legality, attributes, links,
reservations, schema and guide consistency. Cite the artifact.>

## 5. PoB and configuration audit

<Enemy level, charges, flasks, buffs, debuffs, minion count, window versus
sustained. Do not present a conditional maximum as sustained.>

## 6. Campaign leveling

<Steps, transitions, gem availability, respec burden, mana and defensive
progression. Report the published `ratings.leveling` as an integer or `null`;
null is a gap, not a zero. A strong endgame measurement is not campaign evidence.>

## 7. Mapping and clear

<Coverage mechanics, actions per pack, range, movement and downtime. Do not use
DPS as the only argument.>

## 8. Single-target damage

<Measured number, config, ramp, cooldown, uptime and realistic conditions.>

## 9. Tankiness and defences

<Maximum hit, EHP, resistances, recovery, conditional layers and the content
that breaks them.>

## 10. Gear and cost

<Required, early, optional and chase items. SSF route versus trade. Prices are
dated or marked unknown.>

## 11. Existing versus recommended ratings

| Dimension | Current | Recommended | Status | Confidence | Rationale |
|---|---:|---:|---|---|---|
| Tankiness | | | | | |
| Single target | | | | | |
| Map clear | | | | | |
| Cost | | | | | |
| Campaign leveling | integer or null | | | | |

Status is editorial (`VERIFIED`, `REVIEWED`, `ESTIMATED`, `UNMEASURED`), not a
technical evidence status. A newly asserted 9/10 also names
a comparator, limitations and a human sign-off in the JSON.

The medal is derived and unchanged.

## 12. Strengths

- <evidence-backed strength>

## 13. Weaknesses

- <evidence-backed weakness>

## 14. Critical and major findings

<F-01 ... detail blocks.>

## 15. Recommended improvements

<Dimension-specific, concrete, and separated from evidence. A recommendation
is not a measurement.>

## 16. Evidence gaps and confidence

<What is missing, what it would change, and what would resolve it.>

## 17. Handoff

<Prioritized findings, optimization suggestions, evidence limits and
uncertainties. Do not decide publication or promotion.>
```

## 2. `review.md` - catalogue

Add these sections to the individual skeleton:

```markdown
## 2. Catalogue snapshot and inventory

| Field | Value |
|---|---|
| Revision | |
| Catalogue version | |
| Verified builds | |
| Reviewed builds | |
| Builds not fully reviewable | |

## 3. Complete build inventory

| Build | Class / ascendancy | Main skill | Profile | Current ratings | Medal |
|---|---|---|---|---|---|

## 4. Catalogue comparison table

| Dimension | Best supported | Weakest supported | Notes |
|---|---|---|---|

## 5. Rating distribution by dimension

| Score | Tankiness | Single target | Map clear | Cost |
|---:|---:|---:|---:|---:|

## 6. Similar-build comparisons

| Cohort | Builds | Difference | Consistent? |
|---|---|---|---|

## 7. Rating consistency findings

| Build | Dimension | Current | Evidence | Finding |
|---|---|---:|---|---|

## 8. Highest-priority corrections

<Ordered by player impact.>

## 9. Builds that could not be fully reviewed

| Build | Why | What is still known |
|---|---|---|
```

## 3. `review.md` - regression

```markdown
# <Build name> regression review

- From revision: <sha>
- To revision: <sha>
- Build: <id>
- Mode: regression
- Catalogue snapshot: <version>
- Review artifacts: <path>

## 1. Summary

<Improvement, regression, trade-off or no material change, in one paragraph.>

## 2. Compared artifacts

| Artifact | From | To |
|---|---|---|
| Seed | `git show <from>:src/builds-poe1/<id>.yaml` | `git show <to>:src/builds-poe1/<id>.yaml` |
| Build JSON | `git show <from>:src/generated/builds/<id>.json` | `git show <to>:src/generated/builds/<id>.json` |
| PoB code | `git show <from>:public/builds/<id>.pob` | `git show <to>:public/builds/<id>.pob` |

## 3. Main skill and supports

## 4. Campaign route and transitions

## 5. Damage and PoB configuration

## 6. Defensive layers and maximum hit

## 7. Recovery and resource sustain

## 8. Gear requirements and cost

## 9. Map clear mechanics

## 10. Bossing execution

## 11. Ratings and guide claims

| Dimension | Before | After | Direction | Evidence |
|---|---:|---:|---|---|
| Tankiness | | | | |
| Single target | | | | |
| Map clear | | | | |
| Cost | | | | |
| Campaign leveling | | | | |

## 12. Findings

## 13. Limitations

## 14. Verdict

<IMPROVEMENT | REGRESSION | TRADEOFF | NO_MATERIAL_CHANGE, with the reason.>
```

## 4. `review.json` - structural example

```json
{
  "schemaVersion": 1,
  "reviewer": "poe-guide-reviewer",
  "reviewMode": "individual",
  "reviewedAt": "YYYY-MM-DD",
  "catalogueRevision": "<index version>",
  "provenance": {
    "repositoryRevision": "<git sha>",
    "reviewedFiles": [
      "src/generated/builds/index.json",
      "src/generated/builds/<id>.json",
      "src/builds-poe1/<id>.yaml"
    ],
    "tooling": [
      "node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs",
      "packages: ajv, ajv-formats, node 22"
    ]
  },
  "build": {
    "id": "<id>",
    "name": "<name>",
    "sourceRevision": "<git sha>",
    "status": "verified",
    "ratings": {
      "tankiness": {
        "current": 9,
        "recommended": 9,
        "confidence": "medium",
        "status": "REVIEWED",
        "rationale": "<why this dimension scores what it does, at the advertised scope>",
        "limitations": ["<caveat that could move the score>"],
        "comparator": "<named lower-scoring build and the dimension-specific difference>",
        "signOff": {
          "by": "<human reviewer>",
          "at": "YYYY-MM-DD",
          "revision": "<git sha>"
        },
        "evidence": [
          {
            "type": "Repository-derived",
            "status": "VERIFIED",
            "confidence": "high",
            "source": "<artifact or 'no measurement available'>",
            "detail": "<optional>"
          }
        ]
      },
      "singleTarget": { "...": "same shape" },
      "mapClear": { "...": "same shape" },
      "cost": { "...": "same shape" },
      "campaignLeveling": { "...": "current is the published ratings.leveling, an integer or null" }
    }
  },
  "catalogue": null,
  "regression": null,
  "findings": [
    {
      "id": "<BUILD-ID>-001",
      "buildId": "<id>",
      "category": "evidence",
      "severity": "MODERATE",
      "title": "<short title>",
      "description": "<what is wrong and why it matters>",
      "evidence": [
        {
          "type": "Repository-derived",
          "status": "VERIFIED",
          "confidence": "high",
            "source": "src/generated/builds/<id>.json step measurement",
          "detail": "<field or value>"
        }
      ],
      "playerImpact": "<what a player may wrongly expect>",
      "recommendation": "<specific action for a human>",
      "confidence": "medium"
    }
  ],
  "limitations": ["No in-game playtest was performed."],
  "reviewerNotes": ["No source file was modified."]
}
```

A review file written before the editorial vocabulary split may carry
`PROPOSED`, `UNCALIBRATED` or `FAILED` on a rating. The validator migrates those
values on a copy and prints a warning; new reviews use `VERIFIED`, `REVIEWED`,
`ESTIMATED` or `UNMEASURED`.

For catalogue mode, replace `build` with `null` and fill:

```json
{
  "catalogue": {
    "snapshotRevision": "<index version>",
    "publishedCount": 0,
    "builds": [
      {
        "id": "<id>",
        "name": "<name>",
        "sourceRevision": "<git sha>",
        "status": "verified",
        "ratings": { "...": "five dimensions" }
      }
    ]
  }
}
```

For regression mode, keep `build` and fill:

```json
{
  "regression": {
    "fromRevision": "<sha>",
    "toRevision": "<sha>",
    "buildId": "<id>",
    "verdict": "IMPROVEMENT",
    "changes": [
      {
        "area": "singleTarget",
        "description": "<what changed>",
        "before": "<value>",
        "after": "<value>",
        "direction": "IMPROVEMENT",
        "evidence": [
          {
            "type": "Repository-derived",
            "status": "VERIFIED",
            "confidence": "high",
            "source": "git show <sha>:src/generated/builds/<id>.json"
          }
        ]
      }
    ]
  }
}
```
