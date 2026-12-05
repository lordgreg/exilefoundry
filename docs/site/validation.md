# Validation and evidence

Build evidence is committed and reproducible. Historical calibration and
no-flask reports remain available as records; neither establishes a current
performance requirement or publication verdict.

## Technical correctness

The active pipeline validates authored allocations, legal connected trees,
point budgets, gem/support compatibility, item parsing, character and gem
requirements, resource reservation, exact evidence binding, and pinned game
data. Demonstrably impossible configurations fail. Unknown acquisition
information is identified as uncertain and accompanied by practical
alternatives rather than being presented as automatic unlocks.

Pinned Path of Building / Path of Building 2 measurements report the actual
configuration's damage and relevant defenses. They inform prioritized
  improvements; no performance floor is required to advance a guide step or
compile a guide.

## Patch facts and game isolation

`builds:patch-facts` records the pinned PoE1 tree and gem data. PoE2 maintains
independent tree/gem hashes and evidence under its own generated directory.
Changing one game's facts never substitutes or overwrites the other game's
data. Stale evidence is rejected until it is remeasured.

The shared `builds:*` dispatcher accepts `--game=poe2` only for implemented
operations. Unsupported operations fail explicitly instead of falling back to
PoE1.

## Read-back and supplementary evidence

- **PoB code check (`builds:check`)** — reads exported code through the pinned
  oracle and checks its bound tree, gear, gems, and evidence.
- **Gem attribute legality** — checks enabled gem requirements against
  character attributes.
- **Historical no-flask and ablation reports** — provide context about flask
  reliance and unique-item contributions; they do not gate compilation or
  publication.

Filter quality is independently tested against a labelled drop catalogue in
[`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit).
Generated filters are run through the real rule matcher, and the compact
summary is pinned by golden tests.

## Reproducible commands

Offline checks run without network access. PoB commands require pinned local
checkouts and their documented runtimes:

```bash
npm test                    # compile presets + builds and run unit + audit tests
npm run builds:build        # validate YAML seeds -> src/generated/builds/
npm run builds:verify       # measure and technically validate with pinned PoB
npm run builds:check        # read back exported PoB codes
npm run builds:build:poe2   # compile isolated PoE 2 seeds
npm run builds:verify:poe2  # measure and technically validate with pinned PoB2
npm run builds:patch-facts:poe2 # hash pinned PoE 2 tree and gem data
```

Pooled variants (for example `builds:verify:pool`) run one seed per child
process and merge results in deterministic order.

PoE1 scripts acquire `.cache/builds/pipeline.lock`; PoE2 build, verify, and
patch-fact commands acquire `.cache/poe2-builds/pipeline.lock`. Each game's
artifacts and lock state remain independent.

## Further reading

- [Methodology](./methodology.html) — technical validation, measurements, and
  editorial ratings.
- [Build review](./build-review.html) — correctness and constructive review.
- [Architecture](./architecture.html) — generated reports and audit data.
- [Development](./development.html) — local oracle prerequisites.
- [Supported games](./games.html) — game data and pipeline isolation.
- [Usage](./usage.html) — guide steps and measurements.
