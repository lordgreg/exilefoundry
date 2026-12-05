# Review checklist

Use the section for the mode being run. Every item is a question, not a box to
tick without evidence.

## 1. Before any mode

- [ ] The repository revision is recorded (`git rev-parse HEAD`).
- [ ] The catalogue snapshot is recorded (`index.json` `version`).
- [ ] The canonical published set was derived from
      `index.json` where `status === "verified"`, not from the README count.
- [ ] The build JSON, seed and patch facts are from the same revision.
- [ ] `docs/RATINGS.md` was read; ratings use its five axes, scale, statuses and
      9/10 bar.
- [ ] The review directory is outside the tracked tree.
- [ ] No source, generated build, rating, medal or site file is modified.

## 2. Individual build

### Identity and scope

- [ ] Build id, name, class, ascendancy, family, main skill and status recorded.
- [ ] Intended audience, budget and content are stated.
- [ ] Review scope and out-of-scope content are stated.
- [ ] Seed status is `verified`, `draft`, `rejected` or `stale`, and the review
      says which.

### Technical correctness

- [ ] Main skill is the damage source at every step, or a secondary skill is
      named.
- [ ] Every step's gems are usable at that level and attribute budget.
- [ ] Every gem acquisition route exists for the step.
- [ ] Link sizes match the budget band.
- [ ] Tree point count matches the checkpoint budget.
- [ ] Every required jewel is pinned to a socket.
- [ ] Required items and uniques are obtainable at the stated budget.
- [ ] Resistances, chaos resistance and attributes are met where required.
- [ ] Gem attribute exceptions are read and named.
- [ ] Mana and reservation leave the main skill castable.
- [ ] The published PoB code represents the red-map checkpoint.
- [ ] Guide claims resolve from the build JSON; no stale hard-coded number.

### Measured evidence

- [ ] Every checkpoint has `pass`, `failures` and `metrics` copied, not
      paraphrased.
- [ ] Exact input, code and report identities are bound to each claimed measurement.
- [ ] Any legacy gate/calibration records are labeled historical and are not used
      as active acceptance criteria.
- [ ] Flasks-off status is reported.
- [ ] Every number is labelled measured, derived or estimated.

### Five dimensions

- [ ] Tankiness distinguishes unconditional from conditional defence.
- [ ] Single target states config, enemy level and buff assumptions.
- [ ] Map clear is assessed from mechanics and actions, not DPS alone.
- [ ] Cost separates required, early, optional and chase items; prices are
      dated or marked unknown.
- [ ] Campaign leveling is evaluated from steps, gems and transitions; a
      published `ratings.leveling` integer or `null` is reported as-is, and the
      absence of a playtest is stated.
- [ ] Existing ratings are compared with the recommended ones dimension by
      dimension, with an editorial status and confidence for each.
- [ ] No score is derived from DPS, EHP, a technical validation result, an archetype label or a
      skill name.
- [ ] The medal is left unchanged and treated as derived.

### Findings and handoff

- [ ] Every finding has an id, category, severity, evidence, player impact,
      recommendation and confidence.
- [ ] Critical and major findings are separated from optional improvements.
- [ ] The report gives prioritized findings and limitations, not a publication
      verdict.
- [ ] The report names what was not tested.

## 3. Full catalogue

- [ ] The verified IDs are enumerated from the canonical index.
- [ ] The snapshot version, revision and count are recorded.
- [ ] Every build is present exactly once.
- [ ] No build is omitted for thin evidence; limitations are marked instead.
- [ ] The same five-dimension rubric is used for all builds.
- [ ] Similar-build cohorts are named.
- [ ] Ratings that appear inflated, conservative or unsupported are listed.
- [ ] Unjustified 9s and 10s are called out.
- [ ] A newly asserted 9/10 has a named comparator, limitations and a human
      sign-off, or is reported as an evidence gap instead.
- [ ] Per-build findings are prioritised by player impact.
- [ ] The catalogue comparison table is complete.
- [ ] The validator passes with exact coverage.

## 4. Rating-only audit

- [ ] All five dimensions are present.
- [ ] `campaignLeveling.current` is the published `ratings.leveling`: an integer
      1-10 or `null`, never a placeholder zero.
- [ ] Each current score is read from the repository, not remembered.
- [ ] Each recommended score is either the current score or supported by new
      evidence.
- [ ] Rating status and confidence are editorial and separate from the evidence
      item's plan/measurement status.
- [ ] A newly asserted or raised 9 or 10 names its dimension-specific evidence, a
      lower-scoring comparator, its limitations and a human sign-off.
- [ ] A retained score says why it is retained.
- [ ] An unsupported score becomes an evidence-gap finding rather than an
      invented replacement.
- [ ] No observation, recording or test is invented; any supplied observation
      names patch, level, gear, content and frequency.

## 5. Regression review

- [ ] Both revisions are recorded and differ.
- [ ] The same build id is compared on both sides.
- [ ] The same checkpoint, configuration and profile are used.
- [ ] Old and new artifacts are cited with `git show <rev>:<path>` or an
      equivalent immutable reference.
- [ ] Main skill and supports are compared.
- [ ] Campaign route and transitions are compared.
- [ ] Damage and configuration are compared.
- [ ] Defensive layers and maximum hit are compared.
- [ ] Recovery and sustain are compared.
- [ ] Gear and cost are compared.
- [ ] Clear mechanics and bossing execution are compared.
- [ ] Ratings and claims are compared.
- [ ] The verdict is improvement, regression, trade-off or no material change.
- [ ] Higher DPS alone is not treated as an improvement.
- [ ] An illegal or differently measured baseline is labelled, not hidden.

## 6. Validation

- [ ] `node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs
      <review.json>` exits 0.
- [ ] `review.md` and `review.json` are present.
- [ ] No tracked file changed during the review.
- [ ] Incomplete evidence appears as `null` / `UNMEASURED`, not as a silent
      omission.
