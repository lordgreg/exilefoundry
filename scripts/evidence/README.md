# Offline build evidence

Requires Python 3 (standard library only). From the repository root:

```sh
npm run evidence:import:poe2 -- --build minion-army-spirit-walker
npm run evidence:analyze:poe2 -- --build minion-army-spirit-walker
npm run evidence:compare:poe2 -- --build minion-army-spirit-walker
npm run evidence:pack:poe2 -- --build minion-army-spirit-walker
```

Replace poe2 with poe1 and supply a PoE1 guide ID for the other game.
At startup, confirm the repository's current patch and league (Enter accepts
each default, n allows a replacement for this session). These come from
`src/presets/<game>/league.yaml`, not the economy cache. Then paste raw PoB
share codes, one per line, in any level order. Do not paste URLs.
The active character level is automatically decoded from the PoB Build
record; allocated node count alone cannot determine a character's exact level.
Snapshot metadata is optional and is never needed for level grouping.
Each valid unique code is saved immediately. Invalid lines are skipped; duplicate
codes are ignored. Enter `:status` for the total, `:done` or EOF (Ctrl+D)
to finish. Import automatically analyzes the entire accumulated local collection
and compares against the authored PoE2 or compiled PoE1 guide if present.

Use `--file path/to/codes.txt` for a batch of multiple codes (one per line).
`--file` also accepts a directory, importing each non-hidden regular file in
sorted filename order; the inferred build, league and mode for each file (and any
skipped file) are shown before confirmation. For `--file` imports, `--build` may be omitted and is
inferred from the filename portion after the league and optional `ssf` mode
(for example `poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt`
is build `whirling-assault-martial-artist`; for a directory, each file can
name its own build and league). The league is read from the filename when
present and `--build` or `--league` explicitly overrides it. The resolved
version defaults to the pinned latest patch, league and mode are shown before
import and confirmed once interactively; non-interactive runs print the same
summary once and continue. Pass `--patch`, `--league` or `--mode` to override.
For `--file` imports, when `--mode` is omitted it is inferred from each
filename: `ssf` found after the league portion means `ssf`, otherwise `trade`
(for example `poe2-conquerorsofwraeclastssf-hollow-focus-martial-artist.txt` is
`ssf` and `poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt` is
`trade`).
Optionally supply
`--source URL --league NAME --patch VERSION --mode MODE --snapshot hour-3
--variant NAME --character ACCOUNT/CHARACTER` for provenance. Change defaults
between pasted batches with e.g. `:set snapshot=hour-6`.
Other unknown values remain unknown; repeat optional metadata changes before the relevant code.
Duplicate imports retain the original provenance. Do not mix unrelated build
archetypes under one ID; use distinct variants for different builds.

`evidence:pack` writes `.cache/evidence/<game>/<build>/review-packet.md`: a
compact local generator-to-reviewer handoff with guide changes against the base
revision (default `origin/develop`, else `HEAD`; override with `--base`),
evidence cohort coverage, checkpoint comparison excerpts and recorded read-only
preflight checks. Pass `--stdout` to print it without writing files (read-only
reviewer use). The packet is a derived pointer, never proof, and is ignored by
Git.

Outputs under `.cache/evidence/<game>/<build>/`: individual JSON records with
raw code, analysis.json / analysis.md, comparison.json / comparison.md,
review-packet.md.
All are ignored by Git. Never force-add raw or individual third-party data;
only separately reviewed rights-cleared derived summaries may be committed.
No external calls or AI are made; the generator/reviewer consumes the reports.

Only the active tree, skills and equipment are observed. Tree versions, patch,
league, mode, variant, class and ascendancy separate cohorts. Frequencies are
sample counts, not site-wide heatmaps. Full representative trees preserve
actual allocations; they are not generated consensus trees. Exact-level guide comparisons are descriptive and include raw allocation differences,
not legality judgments. If a cohort has no exact-level sample, comparison uses
its closest observed level(s) within five levels (ties retained). Set
`--level-window 0` for exact-only or choose a window from 0 to 10. Signed
`levelDelta` and `comparisonKind` identify nearby observations; they do not
establish earlier progression or equivalence. Incompatible contexts remain
visible but are flagged, not pooled. Unknown mode/variant/tree metadata and
a missing checkpoint signature require review even when the class matches.

Reports retain per-character linked groups, explicit set I/II assignments
and raw item headers for both weapon sets, including missing equipment.
The pinned gem registry helps identify supports, minion tags and persistent
skill candidates; unknown names/roles stay unknown. Reservation-related
stats are included only when present in the export, not calculated from
tags. The reports also include passive frequency, classified ascendancy
nodes where pinned data covers the tree, and the actual representative ID.
A linked-skill comparison counts matching groups per observation; it never
treats a support in an unrelated group as linked to the main skill.
Legacy profile codes are decoded in memory to enrich these fields, without
rewriting their original files or provenance; re-import is unnecessary. A level-100-only collection supports endgame targeting,
not historical leveling. Missing periods and unknown metadata are explicitly
uncertain. PoB exports do not establish acquisition, rotation or actual play.

