# Path of Building 2 feasibility spike

## Decision: scoped production GO

The production GO is the owner authorization recorded in the exact
[issue #65 approval comment](https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634).
The oracle freezes this provenance together with the approved 0.5.0,
PoB2 v0.23.1 commit and eight-class scope. Missing or changed provenance or a
wider scope disables production. This approval makes no claim of support for a
later game patch; unsupported mechanics remain fail-closed.

## Qualification against the current target (checked 2026-12-02)

The pinned Docker run establishes technical feasibility for the PoB2 measurement
oracle. Production is approved only for PoE 2 version **0.5.0 (Return of the
Ancients)**, using PoB2 tag `v0.23.1`, commit
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`. It does not establish support for
the current 0.5.5h patch or for every mechanic PoB2 can represent.

| Qualification question | Evidence and status |
|---|---|
| Is a newer appropriate PoB2 release available? | No. The [GitHub Releases endpoint](https://api.github.com/repos/PathOfBuildingCommunity/PathOfBuilding-PoE2/releases) was checked 2026-12-02; v0.23.1 (published 2026-07-28) is latest. Keep this release pin rather than chasing unreleased `dev`. |
| Which game version is approved? | PoE 2 **0.5.0, Return of the Ancients**. The [v0.22.0 changelog](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.23.1/CHANGELOG.md) names that game version; v0.23.1 contains subsequent calculator fixes on the same PoB data line. Later game versions, including current 0.5.5h, are outside this approval. |
| Which classes are approved? | The eight classes in PoB2 v0.23.1's embedded `0_5` tree: Ranger, Huntress, Warrior, Mercenary, Druid, Witch, Sorceress and Monk. Only ascendancies and mechanics resolvable by that pinned PoB data are eligible. |
| Why do official and PoB tree counts differ? | The pinned official export has 12 class entries and 5,153 nodes; PoB2 has 8 classes and 4,914 nodes. The official export includes Marauder, Duelist, Shadow and Templar in addition to the eight PoB classes; those four are not supported by this scope. The additional nodes are consistent with broader class coverage, but exact node-by-node provenance is not asserted. The PoB tree is authoritative for measurement; the raw count difference is not a production blocker. |
| What does the Docker qualification establish? | The exact pinned PoB2 source boots with its declared runtime; all three fixture imports, repeatability/state-isolation checks, round trips, controls and documented GUI comparisons pass. This is sufficient technical feasibility evidence for using PoB2 as the measurement oracle. It is not a requirement to independently reimplement or certify every PoB calculation against the game client. |

This is a deliberately bounded production GO, not a claim that PoB2 is
error-free. Generated guides must be limited to the approved version, classes
and mechanics; a build that uses unsupported or unrecognized content fails
closed. The oracle's measurement is not gameplay validation, a rating, or
evidence of item/quest availability.

### Passive-tree comparison against the current target

The pinned official 0.5.5 export and PoB2 v0.23.1's embedded `0_5` tree have
different class coverage and node counts. The official export includes four
additional legacy class entries (Marauder, Duelist, Shadow and Templar), while
PoB2 exposes the eight classes listed above. Use the pinned PoB tree for
allocations sent to the oracle. The official export remains useful as a
separately sourced dataset, but its broader counts do not override PoB's
supported-class boundary.

## Production adapter status

Issue #65's build-time adapter is approved for the scope above. It pins the
source/runtime, gives each request a separate working directory and process,
and reloads the decoded payload of the exact exported PoB2 code. Production
generation must also validate the class and mechanic boundary and fail closed
on PoB errors or unrecognized required content. Unsupported mechanics detection
is intentionally bounded to the generated-build allowlist and parser evidence;
it is not claimed complete for arbitrary user-authored PoB codes.

The full pinned harness passes for three representative offline fixtures.
This supports using the pinned headless oracle within the approved scope.
Headless source and desktop build were PoB Community Fork
v0.23.1 at
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; the portable archive SHA-256 is
`7e190d3b66191b09416a9cd4d12394d37df374d6d6e59ab4f2366f3d9e81baf7`.
Source: `https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git`,
tag `v0.23.1`. Runtime: Linux x64, LuaJIT `2.1.1767980792`, lua-utf8
`0.3.0`, Node `22.23.1`.

The three authored fixture XMLs cover an attack bow, a supported spell and a
minion build. The retained desktop screenshots show the imported build and
visible calculations. Their values and fixture/screenshot hashes are pinned
in `scripts/spikes/pob2/expected.json`. The screenshots are evidence only;
they are not generated by the headless harness.
For GUI reproduction, launch the pinned portable archive in the disposable
offline Wine environment, import each fixture's exact share code, and open
Configuration. Check class/level, enemy level and boss setting, then read Life
and Hit DPS (or minion Hit DPS and Spirit values) in the left calculation
panel. The committed screenshot is the reading record. Exact imported share
code SHA-256 values are pinned with fixture/screenshot hashes.

The harness (`node scripts/spikes/pob2/run.mjs`) pins the upstream commit and
clean state, runtime versions, fixture identity, cold independent imports,
SaveDB/share-code round trips, interleaved warm imports, weapon/support
positive controls, and modifier parser outcomes. Its desktop parity check
compares to the manually read, pinned GUI values (exact integer display and
±0.05 for one-decimal display). Repeatability is constrained to 1e-9.

The modifier probe identifies `+50 to maximum Life` as parsed and effective;
`Mirrored` as listed but unsupported; a synthetic unknown modifier and
`Trigger Spark Skill on killing a Shocked Enemy` as unrecognized in custom
modifiers. The trigger line is retained on an item but has no effect in this
probe. These are findings for this pinned version and samples only, not a
general unsupported-modifier safety guarantee.

### Limitations

- The production scope is PoE 2 0.5.0; later game versions, including 0.5.5h,
  require a deliberate PoB data/version update before verification.
- PoB measurements do not prove gameplay quality, actual drop rates,
  quest/vendor availability, or client behavior.
- Unknown or unsupported mechanics block an individual build. Detection is
  bounded to generated build inputs and PoB diagnostics; arbitrary imported
  builds are not eligible for verification.
- A release or patch update may change class, skill, item or modifier support;
  stale builds must be delisted until reverified against an approved pin.

## Reproduction

Install Docker and use host Node `22.23.1`, then run:

```sh
scripts/spikes/pob2/run-docker.sh
```

The script builds the pinned Docker runtime (LuaJIT source commit
`707c12bf00dafdfd3899b1a6c36435dbbf6c7022`, lua-utf8 `0.3.0`), checks the
exact clean PoB2 source commit, and runs the existing harness with networking
disabled. It refuses to overwrite an existing source checkout. The report is
written under `.cache/poe2-spike/results`. The harness verifies source and
runtime pins, fixture identities, cold imports, SaveDB/share-code round trips,
interleaved warm state, positive controls, modifier parser/effect probes,
screenshot hashes and GUI readings. Repeatability tolerance is 1e-9; desktop
integer readings must match exactly and one-decimal GUI readings (including
minion Hit DPS) use ±0.05.
