# Supported games

ExileFoundry serves Path of Exile 1 in production. Path of Exile 2 filter work is an explicitly gated local beta candidate that is not enabled on the public site; each game's data, capabilities, and verification stay strictly isolated.

## Current status

| Game | Loot filters | Verified build guides |
|---|---|---|
| **Path of Exile 1** | Live | Live (pinned PoB oracle measurements and technical validation) |
| **Path of Exile 2** | Gated local beta candidate, not enabled on the public site (assumed capabilities only) | Dedicated pinned PoB2 measurement and technical-validation pipeline; Spark Chronomancer remains an isolated draft |

No dates or unimplemented features are promised for Path of Exile 2 verified guides.

## Shared core, per-game adapters

ExileFoundry shares its framework-free domain core (`src/core/`) across games without sharing game assumptions:

- **Explicit capability contracts** — [`src/core/games/capabilities.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/games/capabilities.ts) is the single machine-readable source of evidence and enablement states (`unverified`, `documented`, `parser-accepted`, `matching-verified`, `target-verified`, layered with `beta-enabled` or `production-enabled`).
- **Nothing enabled by default** — missing observations stay `unverified`. `beta-enabled` requires an explicit assumption string and is typed to reject `target-verified` evidence; `production-enabled` requires `target-verified` evidence with no assumption.
- **Fail-closed rule emission** — an unsupported rule is rejected or omitted whole with a notice. ExileFoundry never drops a condition to force a rule to emit, and never widens a rule or falls back to Path of Exile 1 behaviour when handling Path of Exile 2.
- **No GGG API automation** — the site stays account-free with no client runtime network calls, and no GGG API is called at build time or in CI.
- **Game-scoped registry accessors** — base types, item classes, economy tiers, and presets are fetched through game-scoped accessors (`getGameBaseTypes`, `getGameClassRegistry`, `getGameEconomy`, `getGamePresets`) that throw if a dataset is missing rather than returning Path of Exile 1 data.

## Separate data, economy, and state

Each game maintains its own independent inputs and outputs:

- **Base-type and class registries** — extracted and reviewed separately per game (`extract:repoe` for PoE 1 from `repoe-fork/repoe-fork.github.io`, `extract:repoe:poe2` for PoE 2 from `repoe-fork/poe2`).
- **Economy snapshots** — refreshed independently (`economy:refresh` and `economy:refresh:poe2`) with no cross-game fallback.
- **Preset compilations** — validated against their own schemas (`presets:build` and `presets:build:poe2`).
- **Browser storage and compatibility** — Path of Exile 1 URL hashes, full-build and rules-only share codes, saved builds, My rules, directory handles, write snapshots, filter filenames, and emitted bytes for fixed inputs are preserved and isolated from Path of Exile 2 state.

The compatibility gate (`npm run test:compat:poe2`) runs three passes — the PoE 1 artifact baseline, cross-game saved-build and share isolation tests, and the baseline again — to confirm PoE 1 outputs and isolation invariants remain intact.

## Path of Exile 2 beta validation reference

Path of Exile 2 filter readiness is tracked in [`docs/poe2/readiness.md`](https://github.com/lordgreg/exilefoundry/blob/master/docs/poe2/readiness.md). The beta validation inputs pair:

- Client tag `0.5.5h` (Steam app `2694490`, build `26744644`, engine revision `329201`).
- RePoE PoE 2 export `0.5.5.10` (`repoe-fork/poe2`).

This pairing is a validation reference for beta work rather than proven release equivalence (`releaseEquivalenceProven: false`). Any beta surface that emits an assumed capability must state clearly that it is assumed rather than verified.

## Path of Exile 2 guide validation

Per the multi-game architecture decision in [Architecture plan](./plan.html) and [Build guides plan](./plan-builds.html), a Path of Exile 2 guide can only be published as verified when:

- A pinned Path of Building 2 verifier exists and reproduces measurements within documented tolerances.
- Current PoE 2 patch facts are hashed and committed.
- Technical correctness is checked for each measured checkpoint, including code identity, tree connectivity, point accounting, requirements and supported mechanics.
- The published PoE 2 build code round-trips through the verifier with matching configuration.

Measurements inform guide improvements; no performance floor or calibration verdict determines progression or catalogue eligibility. Drafts remain isolated until reviewed and explicitly authorized for promotion. Path of Exile 1 data or measurements are never substituted for Path of Exile 2.

## Further reading

- [Architecture plan](./plan.html) — multi-game architecture decision and PoE 1 compatibility guarantees.
- [Build guides plan](./plan-builds.html) — PoE 2 guide verification contract.
- [Architecture](./architecture.html) — where game capability contracts and registries live.
- [Validation and evidence](./validation.html) — how PoE 1 builds and filters are verified.
- [Usage](./usage.html) — how to select builds and generate filters in the web interface.
- [Contributing](./contributing.html) — rules for contributing multi-game and PoE 2 changes.
