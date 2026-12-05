# poe-guide-reviewer - how to use it

Independent, read-only review of Path of Exile 1 build guides in ExileFoundry.
The skill contract is [`SKILL.md`](./SKILL.md); this README is the operator
manual.

The reviewer answers whether a guide is technically correct, practical, honestly
rated and consistent with comparable builds. It does not generate or optimize
builds and never reimplements the generator's PoB measurement or technical
validators. Legacy gate and checkpoint-grade artifacts are historical only.

---

## 1. Requirements

| Need | Why | Without it |
|---|---|---|
| Node 22 and the repo's `npm ci` | validator, scripts, tests | validation does not run |
| Python 3.10+ | optional reuse of generator checks | skip the generator bridge and cite the committed evidence only |
| PoB + LuaJIT + pinned checkout | optional live measurement | PoB values stay `UNMEASURED`; do not estimate |

No network access is required for a normal review. Economy claims must carry a
league, date, source and assumption; an undated price is not evidence.

---

## 2. Layout

```
agents/skills/poe-guide-reviewer/
  SKILL.md                              the contract
  README.md                             this file
  references/
    rating-methodology.md               five-dimension rubric and repo mapping
    review-checklist.md                 the checklist per mode and dimension
    evidence-standards.md               status, evidence type, confidence, provenance
    comparison-methodology.md           catalogue consistency and regressions
    report-template.md                  review.md skeleton and JSON example
    review-schema.json                  machine-readable review schema
  scripts/
    validate-review.mjs                 Ajv validator and catalogue coverage check
  tests/
    validate-review.test.ts             offline schema, mode, coverage and read-only tests
    fixtures/                           small valid and invalid review fixtures
```

Review artifacts belong outside the tracked tree:

```
/tmp/opencode/exilefoundry-review-<issue-or-build>/
  individual/<build-id>/review.md
  individual/<build-id>/review.json
  catalogue/review.md
  catalogue/review.json
```

---

## 3. Quick start

```bash
# Work from the repository root.
cd /path/to/exilefoundry
export REVIEW=/tmp/opencode/exilefoundry-review-31
mkdir -p "$REVIEW/individual/arc-elementalist"

# 1. Read the canonical catalogue and the build artifacts.
node -e "const i=require('./src/generated/builds/index.json'); console.log(i.version, i.builds.length)"

# 2. Write review.md and review.json from the template.
#    Cite the revision, files and evidence.

# 3. Validate before reporting.
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs \
  "$REVIEW/individual/arc-elementalist/review.json"
```

The validator reads `src/generated/builds/index.json` by default. It exits `0`
for a valid review, `1` for a missing input and `2` for an invalid review.

---

## 4. Scenarios

### 4.1 Individual build review (published or unpublished)

```bash
REVIEW=/tmp/opencode/exilefoundry-review-31/individual/arc-elementalist
mkdir -p "$REVIEW"
# ... write review.md and review.json ...
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs "$REVIEW/review.json"
```

- `reviewMode` is `individual`.
- `build.id` names the build; it does not have to be in the published catalogue.
- Add `--require-published` when the review is meant to cover a catalogue entry.
- Record the seed status (`draft`, `verified`, `rejected`, `stale`) and whether
  the review used committed evidence or a fresh isolated measurement.

### 4.2 Full verified catalogue review

```bash
REVIEW=/tmp/opencode/exilefoundry-review-31/catalogue
mkdir -p "$REVIEW"
# ... write review.md and review.json for every verified build ...
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs "$REVIEW/review.json"
```

The validator computes the verified IDs from
`src/generated/builds/index.json`, then requires
`review.catalogue.builds` to match them exactly:

- every verified ID appears once;
- no duplicate ID;
- no missing ID;
- no unknown ID.

Review a different snapshot with `--catalogue path/to/index.json`. Record the
snapshot `version` in `catalogueRevision`.

### 4.3 Rating-only audit

```bash
REVIEW=/tmp/opencode/exilefoundry-review-31/ratings/crushing-fist-gladiator
mkdir -p "$REVIEW"
# ... write review.md and review.json; no full prose audit is required ...
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs "$REVIEW/review.json"
```

- `reviewMode` is `ratings`.
- All five dimensions are still required.
- A score is changed only when the evidence supports the change. Keeping the
  current score is a valid audit result.
- Campaign leveling reads the published `ratings.leveling`: `current` is an
  integer 1-10 or `null` when the site carries no measured campaign score.
- Each rating's `status` and `confidence` are editorial and separate from the
  evidence item's plan/measurement status. Use `VERIFIED`, `REVIEWED`,
  `ESTIMATED` or `UNMEASURED`; legacy `PROPOSED`/`UNCALIBRATED`/`FAILED` values
  are migrated with a warning so old review files still validate.
- A newly asserted or raised 9/10 needs a comparator, limitations and a named
  human sign-off in `signOff`.

### 4.4 Regression review between two revisions

```bash
REVIEW=/tmp/opencode/exilefoundry-review-31/regression/summon-skeletons-necromancer
mkdir -p "$REVIEW"
# ... write review.md and review.json ...
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs "$REVIEW/review.json"
```

- `reviewMode` is `regression`.
- `regression.fromRevision` and `regression.toRevision` are both required and
  must differ.
- `regression.changes` names each area, the before and after values, the
  direction and the evidence.
- `regression.verdict` is `IMPROVEMENT`, `REGRESSION`, `TRADEOFF` or
  `NO_MATERIAL_CHANGE`.
- Compare the same checkpoint, configuration and profile. If the old evidence
  was illegal or measured differently, say so and do not call the delta clean.

---

## 5. Evidence workflow

1. **Fix the revision.** Run `git rev-parse HEAD`, read the catalogue
   `version`, and record both. For regression mode, add `git show <rev>:<path>`
   for each compared artifact.
2. **Enumerate the catalogue.** Use
   `src/generated/builds/index.json` filtered by `status === 'verified'`.
3. **Read the build.** Seed, compiled JSON (`ratings`, `ratingEvidence` and
   nullable `ratings.leveling`), guide prose, PoB metadata and exact measurement
   evidence. Treat any legacy gate or grade fields as historical context, never
   as current acceptance criteria.
4. **Check the generator outputs.** Reuse `bridge.py --validate --strict` and
   `pob_calc.py batch --offline` when useful; point outputs outside the tracked
   tree.
5. **Assess the five dimensions separately.** Do not let one strong number
   carry another dimension.
6. **Record limitations.** Name every missing measurement, unplayed campaign and
   undated price.
7. **Validate the JSON.** The review is not finished until the validator passes.

### 5.1 Safe commands

```bash
# Offline PoB code decode check; writes only the scratch report.
python3 agents/skills/poe-build-generator/scripts/pob_calc.py batch --offline \
  --dir public/builds --out /tmp/opencode/exilefoundry-review-31/scratch/pob-batch.json

# Compile and validate every committed guide against the generator's Phase 7 rules.
python3 agents/skills/poe-build-generator/scripts/bridge.py \
  --builds src/generated/builds \
  --out-dir /tmp/opencode/exilefoundry-review-31/scratch/bridge \
  --validate --strict
```

### 5.2 Commands that need isolation

These rewrite committed build JSON or published codes. Do not run them in the
shared checkout while reviewing. Use a scratch `git worktree` if a genuinely new
measurement is needed:

```bash
git worktree add /tmp/opencode/bp-review-wt <revision>
cd /tmp/opencode/bp-review-wt
# run builds:build / builds:verify here, keep the output here
```

---

## 6. Discovery and installation

OpenCode discovers project skills from `.opencode/skills/<name>/SKILL.md`. This
repository has `.opencode -> agents`, so
`agents/skills/poe-guide-reviewer/SKILL.md` is the project-scoped skill and no
copy under `.opencode` is needed. The `name` and `description` are distinct from
`poe-build-generator`, so both skills stay available and the generator keeps its
activation.

To verify discovery after adding or renaming the skill:

```bash
ls -l .opencode
sed -n '1,6p' agents/skills/poe-guide-reviewer/SKILL.md
```

If a client only reads `~/.config/opencode/skills`, symlink this directory there
rather than duplicating the files:

```bash
ln -s "$PWD/agents/skills/poe-guide-reviewer" \
  ~/.config/opencode/skills/poe-guide-reviewer
```

---

## 7. Validation and tests

```bash
# Validate one review.
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs <review.json>

# Run the reviewer's offline tests (the root Vitest config excludes this
# directory, so run the skill as the root).
npx vitest run --root agents/skills/poe-guide-reviewer

# Full repository validation (the root Vitest include does not cover this skill).
npm test
npm run typecheck
```

The tests cover:

- schema acceptance and rejection;
- all five nullable 1-10 scores, including an integer or `null` campaign score;
- the editorial status vocabulary and the legacy-status migration warning;
- missing status, confidence, evidence or provenance fields;
- the comparator, limitations and human sign-off required for a newly asserted
  9/10, and the retained-high-score warning;
- mode-specific shape;
- exact verified catalogue coverage, including duplicates, missing and unknown
  IDs;
- explicit incomplete evidence;
- read-only behaviour (the source build files and the caller's review object are
  unchanged after validation);
- presence of the skill documents and internal references.

Subjectivity is not tested. The tests prove the contract and the deterministic
guards, not whether a rating is wise.

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `review: INVALID ...` | schema or mode-shape violation | read the JSON pointer in the message |
| `catalogue: missing ...` | a verified build is absent | add it to `catalogue.builds`; do not drop it |
| `catalogue: duplicate ...` | the same build appears twice | keep one review entry |
| `catalogue: unknown ...` | the ID is not in the snapshot | remove it or review the correct snapshot |
| `review.json was not found` | wrong path | pass the file, not the directory |
| `build.id ... not published` | `--require-published` on an unpublished build | drop the flag or review a verified build |
| `fromRevision and toRevision must differ` | regression compared one revision | name both revisions |
| `UNMEASURED has a recommended score` (warning) | a missing measurement was given a recommendation | set `recommended` to `null` or state the gap |
| `legacy rating status ... migrated` (warning) | an older review used a generator status on a rating | new reviews use `VERIFIED`/`REVIEWED`/`ESTIMATED`/`UNMEASURED` |

---

## 9. Done when

- `review.md` explains the evidence, the five dimensions, prioritized findings
  and limitations. Do not issue a publication verdict.
- `review.json` validates and, for catalogue mode, covers every verified build.
- Every score is supported by dimension-specific evidence or explicitly
  unmeasured, and carries an editorial status and confidence.
- Every newly asserted 9/10 names a comparator, its limitations and a human
  sign-off; no gameplay evidence is invented.
- No source, generated build, rating, medal or site file changed.
- The report states the revision, the comparison basis and what was not tested.
