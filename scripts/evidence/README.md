# Offline build evidence

Requires Python 3 (standard library only). From the repository root:

```sh
npm run evidence:import:poe2 -- --build minion-army-spirit-walker
npm run evidence:analyze:poe2 -- --build minion-army-spirit-walker
npm run evidence:compare:poe2 -- --build minion-army-spirit-walker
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
The same startup confirmation applies in a terminal. For piped input or
non-interactive execution, repository defaults apply without consuming any
code lines; pass `--patch` and `--league` to override. Optionally supply
`--source URL --league NAME --patch VERSION --mode MODE --snapshot hour-3
--variant NAME --character ACCOUNT/CHARACTER` for provenance. Change defaults
between pasted batches with e.g. `:set snapshot=hour-6`.
Other unknown values remain unknown; repeat optional metadata changes before the relevant code.
Duplicate imports retain the original provenance. Do not mix unrelated build
archetypes under one ID; use distinct variants for different builds.

Outputs under `.cache/evidence/<game>/<build>/`: individual JSON records with
raw code, analysis.json / analysis.md, comparison.json / comparison.md.
All are ignored by Git. Never force-add raw or individual third-party data;
only separately reviewed rights-cleared derived summaries may be committed.
No external calls or AI are made; the generator/reviewer consumes the reports.

Only the active tree, skills and equipment are observed. Tree versions, patch,
league, mode, variant, class and ascendancy separate cohorts. Frequencies are
sample counts, not site-wide heatmaps. Full representative trees preserve
actual allocations; they are not generated consensus trees. Exact-level guide
comparisons are descriptive and include raw allocation differences, not
legality judgments. A level-100-only collection supports endgame targeting,
not historical leveling. Missing periods and unknown metadata are explicitly
uncertain. PoB exports do not establish acquisition, rotation or actual play.
