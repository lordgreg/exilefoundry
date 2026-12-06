# Validation and evidence

Build evidence is committed and reproducible. Historical calibration and
no-flask reports remain available as records; neither establishes a current
performance requirement or publication verdict.

## Technical correctness

The active pipeline validates authored allocations, legal connected trees,
point budgets, gem/support compatibility, item parsing, resource reservation,
exact evidence binding, and pinned game data. Character and gem attribute
requirements are reported in each measurement rather than used as a pass/fail
gate. Demonstrably impossible configurations fail. Unknown acquisition
information is identified as uncertain and accompanied by practical
alternatives rather than being presented as automatic unlocks.

Every authored YAML file and PoE 2 build seed is checked by
`scripts/yaml-validator.mjs` against its JSON Schema before compilation; the
compilers no longer carry their own schema validators.

Pinned Path of Building / Path of Building 2 measurements report the actual
configuration's damage and relevant defenses. They inform prioritized
  improvements; no performance floor is required to advance a guide step or
compile a guide.

## Patch facts and game isolation

`builds:patch-facts` records the pinned PoE 1 tree and gem data. PoE 2 filter
data keeps its own generated tree, gem and preset namespaces, so changing one
game's facts never substitutes or overwrites the other game's data.

The shared `builds:*` dispatcher is PoE 1 only. PoE 2 build verification is
paused. The schema validator checks JSON guides in `src/builds-poe2/`, but
only `placeholder.json` is wired into the catalogue.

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
npm run builds:build        # validate YAML seeds -> src/generated/poe1/builds/
npm run builds:verify       # measure and technically validate with pinned PoB
npm run builds:check        # read back exported PoB codes
```

Pooled variants (for example `builds:verify:pool`) run one seed per child
process and merge results in deterministic order.

Build scripts acquire `.cache/builds/pipeline.lock`, so two runs cannot write the
same generated artifacts at once.

## Further reading

- [Methodology](./methodology.html) — technical validation, measurements, and
  editorial ratings.
- Build review — correctness and constructive review.
- [Architecture](./architecture.html) — generated reports and audit data.
- [Development](./development.html) — local oracle prerequisites.
- [Supported games](./games.html) — game data and pipeline isolation.
- [Usage](./usage.html) — guide steps and measurements.
