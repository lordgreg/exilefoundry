# PoE 2 filter probes

These are reproducible fixtures, not confirmed valid filters. The target
validation evidence was collected on Steam build 26744644 (client tag 0.5.5h),
paired with the then-pinned RePoE export 0.5.5.10; the pairing is not a proven
release equivalence, and current game data uses the separate pin in
`src/core/data/poe2-facts-pin.json`.
The 2026-12-01 manual run is recorded in
[`../filter-syntax.md`](../filter-syntax.md).
The `bp57-*` exact-name probes and their 2026-12-02 load results are recorded
in the [starter preset probe notes](../registry.md#starter-preset-probes-2026-12-02).

## Safety and runbook

1. Do not launch/update the client or touch user state without the recorded
   target validation reference and the desktop owner's confirmation of a safe
   testing session. Stop if the desktop is active or the client needs an
   update. Use a disposable test character only after those confirmations.
2. Record client version, platform, date, target validation reference, and
   test environment. On Linux Steam, the supported local filter folder documented by the
   upstream filter project is
   `steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/My Documents/My Games/Path of Exile 2`
   under the Steam library. In this environment the library root is
   `/mnt/Secondary/SteamLibrary`; do not access it unless the desktop owner
   explicitly confirms a safe test window. Create one uniquely named temporary
   copy per fixture (for example `bp48-waystone-tier.filter`) in that folder.
   Leave every existing filter untouched; never overwrite a file. Select the
   temporary copy via the game's filter selector.
3. If loading fails, stop that file's test and capture only the visible parser
   error text. Do not collect account identifiers, credentials, or personal
   logs. A failed file gives no matching result.
4. If loading succeeds, test only the positive and negative item described in
   the table. Record load acceptance separately from which style appears.
   Restore the previously selected filter, then remove only the uniquely named
   temporary copy. If the previous selection is unknown or restoration is
   unsafe, stop and leave the temporary file in place for the owner.
5. Re-run the full set when the target validation reference changes. Until a
   capability has a recorded load and match test, mark it unverified.

The harness used for this commit cannot carry out those GUI steps. The manual
run on the target client from 2026-12-01 is recorded in
[`../filter-syntax.md`](../filter-syntax.md); item-dependent paths that were
not exercised remain **not run**.

## Fixtures and expected outcomes

Fixtures are individual candidate tests. Expected results are hypotheses, not
assertions. Control styles use magenta borders on candidate misses. Use the
specific matched item pairs named below; do not substitute Waystones for
gear-socket probes.

| File | Variable | Source / patch | Expected |
|---|---|---|---|
| `operators.filter` | `WaystoneTier <= 14` | Pinned blob line 2927 uses `WaystoneTier <= 14` | Tier 14 or lower Waystone green; tier 15+ blue. |
| `class-known.filter` | `Class "Waystones"` | Pinned blob uses `Class == "Waystones"` | Waystone gets green border; non-Waystone control gets magenta. |
| `class-unknown.filter` | Unknown Class value | Synthetic `BuildPath Definitely Not A Class` (probe fixture text, kept verbatim) | Record load/rejection only; the observed target-build load rejection is in `../filter-syntax.md`. |
| `basetype-known.filter` | `BaseType == "Gold"` | Exact BaseType appears in pinned PoE2 blob | Gold currency item gets green; non-Gold control gets magenta. Confirm item tooltip base name exactly `Gold`; do not test an item merely named/unique Gold. |
| `basetype-unknown.filter` | Unknown BaseType | Synthetic invalid value | Record load/rejection only; the observed target-build load rejection is in `../filter-syntax.md`. |
| `waystone-tier.filter` | `WaystoneTier >= 15` plus Class control | Official PoE2-only docs; pinned blob | Tier 15+ gets green; lower-tier Waystone gets magenta. |
| `sockets.filter` | `Sockets >= 3` with pinned exact class/base guards | Pinned blob lines 319-324 uses `Sockets >= 3`, class `Crossbows`, base `Desolate Crossbow` | Same-base `Desolate Crossbow` with 3+ sockets green; same base with 2 or fewer blue. This source evidence is not client verification. |
| `linked-sockets.filter` | `LinkedSockets >= 2` | Generic docs only; PoE2 evidence absent | Parser/load probe only. No positive matching item is specified; it remains unverified and must not be presented as verified. Beta emission requires an explicit assumption notice. |
| `quality.filter` | `Quality >= 1` | Pinned blob contains `Quality 0` | Compare same-class quality 0 and positive-quality items. |
| `stack-size.filter` | `StackSize >= 2` | Pinned blob uses StackSize | Compare same-base stack sizes 1 and 2+. |
| `gold-area-stack-size.filter` | `BaseType == "Gold"` + `AreaLevel` bands + `StackSize >=` | Thresholds from #234/#259; `Gold` with `AreaLevel`/`StackSize` appears in pinned blob lines 152-192; no target-client area/stack match recorded | Boundary matrix below; every expected style is a hypothesis. |
| `operator-equal.filter` | `Class ==` | Pinned blob uses `Class == "Waystones"` | Waystone green; non-Waystone control magenta. |
| `continue.filter` | Continue on first matching Waystone rule | Pinned blob uses Continue | Tier 15+ Waystone should retain green border and get blue background from second rule; lower-tier Waystone gets blue background only. Compare styles independently. |
| `show-hide.filter` | Show then Hide ordering | Both directives occur in pinned PoE2 filter | Tier 15+ Waystone shown green; lower-tier Waystone hidden; non-Waystone shown by fallback. Only test harmless ground drops in a disposable session. |
| `set-font-size.filter` | SetFontSize 42 | Pinned blob uses 42 | Waystone label appears larger than baseline control; visual rendering only. |
| `set-text-color.filter` | SetTextColor | Pinned blob uses this action | Waystone text teal; control unchanged. |
| `set-border-color.filter` | SetBorderColor | Pinned blob uses this action | Waystone border teal; control magenta. |
| `set-background-color.filter` | SetBackgroundColor | Pinned blob uses this action | Waystone background green; control unchanged. |
| `play-alert-sound.filter` | PlayAlertSound | Pinned blob uses `PlayAlertSound 3 300` | Audible alert on matching Waystone; sound depends on game settings. |
| `play-effect.filter` | PlayEffect Blue | Pinned blob uses PlayEffect | Blue effect on matching Waystone; record whether visible. |
| `minimap-icon.filter` | MinimapIcon | Pinned blob uses MinimapIcon | Blue diamond on matching Waystone minimap marker. |

Use actual dropped items as inputs. For gear sockets use the exact source
fixture selectors `Class == "Crossbows"` and `BaseType == "Desolate Crossbow"`
with 3+ versus 2-or-fewer sockets. The pinned source condition at lines 319-324
confirms those names in that filter only; it does not verify obtainability or
matching in the target client. Waystones must be confirmed in-game by class
and tier. The BaseType probe positive must have exact displayed base `Gold`.
Unknown-name probes have no matching item; their only result is load outcome.
The pinned filter's `Class == "Waystones"` and `WaystoneTier >= 15` example is
at blob lines 2918-2923; `WaystoneTier <= 14` is at line 2927; more socket
examples are at lines 4453-4468.

The comparator fixtures test `<=`, `==`, and `>=`; do not claim coverage for
`!`, `!=`, `<`, `=`, or `>` from them. Avoid editing fixtures.

### Gold area/stack probe (unverified development probe, #234/#259)

`gold-area-stack-size.filter` covers the proposed Gold thresholds: areas 1-10
any stack; 11-30 `StackSize >= 11`; 31-60 `>= 21`; 61-74 `>= 51`; 75+
`>= 1000`. Each band has a distinct border colour. The Gold-only `Hide` precedes
the magenta catch-all, so below-threshold Gold should stay hidden and a
non-Gold item should reach magenta.

| AreaLevel | StackSize | Expected observation |
|---|---|---|
| 10 | 11 | band 1 green: areas 1-10 have no stack gate |
| 11 | 10 | hidden by the Gold-only fallback |
| 11 | 11 | band 2 blue |
| 30 | 11 | band 2 blue |
| 31 | 20 | hidden: below the band 3 threshold |
| 31 | 21 | band 3 cyan |
| 60 | 21 | band 3 cyan |
| 61 | 50 | hidden: below the band 4 threshold |
| 61 | 51 | band 4 orange-red |
| 74 | 51 | band 4 orange-red |
| 75 | 51 | hidden: below the band 5 threshold |
| 75 | 999 | hidden: below the band 5 threshold |
| 75 | 1000 | band 5 purple |
| any | any non-Gold (for example Divine Orb) | magenta catch-all |

Evidence status: `BaseType == "Gold"` has a recorded target-client match
(`basetype-known` PASS). `StackSize >=` and `AreaLevel <=` appear in the pinned
PoE 2 Gold rules (blob lines 152-192); `AreaLevel >=` appears in later pinned
area gates; `Hide` + `BaseType` appears elsewhere in the same filter (for
example line 2318). That source evidence shows the forms were used in a real
PoE 2 filter, but no target-client match is recorded for any area or stack
rule. The exact thresholds and every expected outcome above are hypotheses;
this probe does not establish client syntax or semantics. The shipped preset
emits these bands as a beta assumption (`src/core/filter/poe2/presets.ts`);
run the probe before marking any of them verified.

AreaLevel is not printed by the filter: derive it from the area the item
dropped in using a cited reference, or mark that row `NOT RUN`. Exact boundary
stacks may be impractical to obtain; record the actual displayed stack size and
leave unproduced cells `NOT RUN`. No manual run of this fixture has been
recorded.

The `wiki-class-*` fixtures cover class names taken from the PoE 2 wiki items
table (`Bows`, `One Hand Maces`, `Two Hand Maces`, `Quivers`,
`Quarterstaves`, `Staves`). They are name and syntax checks only: no
target-client load or match is recorded, and the registry marks them
`clientLoad: not-tested`.

## Observation record

Copy this per fixture. Mark `BLOCKED` when target/safety prerequisites are
unmet; `NOT RUN` when no attempt was made; `NO MATCH` only after a successfully
loaded filter was tested on a valid input item and the candidate did not match.
A parser/load failure is neither a no-match nor proof of runtime rejection.

```text
Fixture:
Target validation reference:
Observed client version/build (if run):
Platform/date:
Target and safe-session confirmation: yes / no
Load: accepted / rejected / blocked / not run
Visible parser error only:
Positive input (exact displayed base/class/tier/property):
Positive: matched / no match / unavailable / not run
Negative control (exact displayed base/class/tier/property):
Negative: did not match / matched / unavailable / not run
Rendered effect (separate from matching):
Original filter restored: yes / no / not applicable
Temporary copy removed: yes / no / not applicable
Notes:
```

For `show-hide.filter`, test only harmless ground drops in a disposable
session: tier 15+ Waystone shown, lower-tier Waystone hidden, and non-Waystone
control shown by fallback. Do not run if any valuable loot could be hidden.
Restore the previous filter immediately after observation.

## Probe limitations

The official docs and exact pinned filter blob are cited in
[`../filter-syntax.md`](../filter-syntax.md). Do not label a candidate
runtime-rejected based on missing evidence. Until a capability has a recorded
load and match test, it is not production-enabled for ExileFoundry. Beta
emission requires the capability contract to mark it `beta-enabled` with an
explicit assumption notice.
