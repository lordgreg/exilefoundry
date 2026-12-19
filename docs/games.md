# Supported games

ExileFoundry serves Path of Exile 1 and Path of Exile 2 in production. Each game keeps its own data, capabilities, and verification, and never falls back to the other. The Path of Exile 2 filter builder runs on the beta capability channel and states every assumption it relies on.

## Current status

| Game | Loot filters | Build guides |
|---|---|---|
| **Path of Exile 1** | Live | Live (authored guide snapshots and technical validation) |
| **Path of Exile 2** | Public beta on the beta capability channel (each assumption stated in the rule's notice) | Live, with the official `1.0.0` passive tree and gem/item facts from the pinned RePoE `1.0.0.2.4` export |

No dates are promised for numerically verified PoE 2 guides.

Path of Exile 2 guides use the pinned `1.0.0` passive-tree geometry from GGG's `poe2-skilltree-export`; the pin lives in `src/core/assets/official-tree/sources.ts`. Gem and item facts use the pinned RePoE `1.0.0.2.4` export, and the share codes are exported with PoB2 `v0.26.0` on the `1_0` tree.

## Shared core, per-game adapters

ExileFoundry shares its framework-free domain core (`src/core/`) across games without sharing game assumptions:

- **Explicit capability contracts** — [`src/core/games/capabilities.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/games/capabilities.ts) is the single machine-readable source of evidence and enablement states (`unverified`, `documented`, `parser-accepted`, `matching-verified`, `target-verified`, layered with `beta-enabled` or `production-enabled`).
- **Nothing enabled by default** — missing observations stay `unverified`. `beta-enabled` requires an explicit assumption string and is typed to reject `target-verified` evidence; `production-enabled` requires `target-verified` evidence with no assumption. The public PoE 2 filter builder runs on the `beta` channel; nothing in the PoE 2 contract is production-enabled.
- **Fail-closed rule emission** — an unsupported rule is rejected or omitted whole with a notice. ExileFoundry never drops a condition to force a rule to emit, and never widens a rule or falls back to Path of Exile 1 behaviour when handling Path of Exile 2.
- **No GGG API automation** — the site stays account-free with no client runtime network calls beyond hotlinked YouTube guide thumbnails, and no GGG API is called at build time or in CI.
- **Game-scoped registry accessors** — base types, item classes, economy tiers, and presets are fetched through game-scoped accessors (`getGameBaseTypes`, `getGameClassRegistry`, `getGameEconomy`, `getGamePresets`) that throw if a dataset is missing rather than returning Path of Exile 1 data.

## Separate data, economy, and state

Each game maintains its own independent inputs and outputs:

- **Base-type and class registries** — extracted and reviewed separately per game (`extract:repoe` for PoE 1 from `repoe-fork/repoe-fork.github.io`, `extract:repoe:poe2` for PoE 2 from `repoe-fork/poe2`).
- **Economy snapshots** — refreshed independently (`economy:refresh` and `economy:refresh:poe2`) with no cross-game fallback.
- **Preset compilations** — validated against their own schemas (`presets:build` and `presets:build:poe2`).
- **Browser storage and compatibility** — Path of Exile 1 URL hashes, full-build and rules-only share codes, saved builds, My rules, directory handles, write snapshots, filter filenames, and emitted bytes for fixed inputs are preserved and isolated from Path of Exile 2 state.

Cross-game storage and share isolation is enforced by the ordinary game-scoped accessors and their unit tests. The separate compatibility gate and PoE 1 artifact baseline have been removed.

## Path of Exile 2 beta validation reference

Path of Exile 2 filter readiness is tracked in [`docs/poe2/readiness.md`](https://github.com/lordgreg/exilefoundry/blob/master/docs/poe2/readiness.md). The beta validation inputs pair:

- RePoE PoE 2 export `1.0.0.2.4` (`repoe-fork/poe2`), with the Steam build, client tag and engine revision recorded as unknown in the capability target.
- Historical filter-probe evidence from Steam build `26744644` (client tag `0.5.5h`, engine revision `329201`) remains labelled as probe evidence rather than current release equivalence.

This pairing is a validation reference for beta work rather than proven release equivalence (`releaseEquivalenceProven: false`). Any beta surface that emits an assumed capability must state clearly that it is assumed rather than verified.

## Path of Exile 2 guide validation

Both games' guides are authored as JSON and schema-validated, and each game has
its own verifier: `npm run builds:verify:poe1` and `npm run builds:verify:poe2`.
The PoE 2 verifier checks its point and ascendancy ledger. Path of Exile 1 data or snapshots are
never substituted for Path of Exile 2, and damage, life and Spirit stay
unmeasured.

## Further reading

- Architecture plan — multi-game architecture decision and PoE 1 compatibility guarantees.
- Build guides plan — PoE 2 guide verification contract.
- [Architecture](./architecture.html) — where game capability contracts and registries live.
- [Validation and evidence](./validation.html) — how PoE 1 builds and filters are verified.
- [Usage](./usage.html) — how to select builds and generate filters in the web interface.
- [Contributing](./contributing.html) — rules for contributing multi-game and PoE 2 changes.
