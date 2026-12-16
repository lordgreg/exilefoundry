# Validation and evidence

Build evidence is committed and reproducible. Historical calibration and
no-flask reports remain available as records; neither establishes a current
performance requirement or publication verdict.

## Technical correctness

The compiler and the PoE 2 verifier validate authored steps, legal connected
trees, point budgets and ascendancy awards, gem availability at the step's
level, capped-trigger links, item bases and pinned game data. A step may not
spend more passive points than its level and quests pay for, and its ascendancy
list must hold both nodes each lab awards. PoE 1 points come from the Book of
Skill rewards in `src/presets/poe1/quest-rewards.yaml`; PoE 2 points come from
`src/presets/poe2/quest-rewards.yaml`, where each weapon-set award is a Book of
Specialisation: its two normal points count in the normal budget and its two
weapon-set points are spent only on weapon-set nodes. Demonstrably impossible
configurations fail. Unknown acquisition information is identified as uncertain
and accompanied by practical alternatives rather than being presented as
automatic unlocks.

It does not simulate the game: support-to-skill compatibility beyond a capped
trigger, reservation and mana arithmetic, and any damage, life or resistance
figure are not checked. Those claims are authored and reviewed, not compiled.

Every authored YAML file and PoE 2 build seed is checked by
`scripts/yaml-validator.mjs` against its JSON Schema before compilation; the
compilers do not carry their own schema validators.

Guide snapshots — the passive tree, gear, gems and flasks shown per step — are
authored or frozen. The numeric PoB report was removed; no damage, life or
resistance figure gates a guide step or publication.

## Editorial retirement and evidence retention

A PoE 1 retirement is recorded separately in `src/core/builds/deprecation.ts`.
It excludes a guide from active recommendations without modifying its seed,
verification state, generated guide, or historical evidence. Retired IDs
continue to participate in technical validation and historic evidence audits.
For adoption reviews, use dated exact skill and ascendancy ladder filters in
both Trade and SSF and historical snapshots where accessible. Ladder counts
are not measures of gameplay correctness or proof of leveling viability;
record missing evidence separately from confirmed defects.

## Patch facts and game isolation

`src/generated/poe1/patch-facts.json` records the pinned PoE 1 tree and gem
data used by the committed guides. PoE 2 filter data keeps its own generated
tree, gem and preset namespaces, so changing one game's facts never substitutes
or overwrites the other game's data.

The shared `builds:*` dispatcher is PoE 1 only. PoE 2 has a structural verifier
(`npm run builds:verify:poe2`) but no numerical one. The schema validator checks JSON
guides in `src/builds-poe2/`, and the PoE 2 guide route is wired into the
catalogue.

## Filter evidence

Filter quality is independently tested against a labelled drop catalogue in
[`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit).
Generated filters are run through the real rule matcher, and the compact
summary is pinned by golden tests.

## Reproducible commands

All checks run offline:

```bash
npm test                 # compile presets + builds, PoE 2 verifier, unit + audit tests
npm run builds:build:poe1     # validate YAML seeds -> src/generated/poe1/builds/
npm run builds:verify:poe2      # PoE 2 budget, ascendancy and structure checks (run by npm test)
```

`npm test` runs `verify:poe2`. It checks node existence, connected checkpoints,
legal checkpoint-to-checkpoint respecs, the passive point budget, ascendancy
allocations of two points per trial, the trial level gates, gear slots and
gem-link sizes against the pinned 1.0.0 tree geometry. It is not a Path of
Building measurement and does not prove damage, life or Spirit.

### PoB1 export round-trip

Run `npm run pob:check:poe1` with the pinned Path of Building Community Fork
v2.69.0 checkout (commit `5606cc64fa9f15694e69001a52b90aa968d01a86`). The
runtime verifier uses `POB1_SOURCE` (default `.cache/pob`), LuaJIT via
`POB1_LUAJIT` and the optional `POB1_LUA_CPATH` directory containing
`lua-utf8.so`. It exercises the live-generated export, not a stored paste.
Check the level-1 opening state and all authored checkpoints against the
canonical snapshots. Compare actual allocated node IDs and masteries separately
from displayed point totals, as well as character level, ascendancy, equipment,
flasks, skills/supports and supported configuration choices. Record any
unsupported or normalized importer values rather than changing the author's
setup to force equality. Existing frozen measurements and patch provenance
remain separate source evidence. A successful round-trip is an export integrity
check, not a numerical performance floor or evidence of gameplay.

### Optional PoB 2 numerical check

The cached PoB 2 fork at `.cache/poe2-spike/upstream` has a headless wrapper that
can load a build XML and expose `build.calcsTab.mainOutput`. It is local-only,
not committed and not CI-gated. It requires LuaJIT plus `lua-utf8`; install the
module with `devbox global add lua51Packages.luautf8`. Use the result as evidence
for the source build, not as a measurement of an authored guide.

Build scripts acquire `.cache/builds/pipeline.lock`, so two runs cannot write the
same generated artifacts at once.

## Further reading

- [Methodology](./methodology.html) — how guides are compiled and rated.
- Build review — correctness and constructive review.
- [Architecture](./architecture.html) — generated data and audit data.
- [Development](./development.html) — local build commands.
- [Supported games](./games.html) — game data and pipeline isolation.
- [Usage](./usage.html) — guide steps and tooling.
