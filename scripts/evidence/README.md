# Offline build evidence

Requires Python 3 (standard library only). From the repository root:

```sh
npm run evidence:import:poe2 -- --build minion-army-spirit-walker
npm run evidence:analyze:poe2 -- --build minion-army-spirit-walker
npm run evidence:compare:poe2 -- --build minion-army-spirit-walker
```

Replace poe2 with poe1 and supply a PoE1 guide ID for the other game.
Paste raw PoB share codes, one per line, in any level order. Do not paste URLs.
Each valid unique code is saved immediately. Invalid lines are skipped; duplicate
codes are ignored. Enter `:status` for the total, `:done` or EOF (Ctrl+D)
to finish. Import automatically analyzes the entire accumulated local collection
and compares against the authored PoE2 or compiled PoE1 guide if present.

Use `--file path/to/codes.txt` for a batch, and optionally
`--source URL --league NAME --patch VERSION --mode MODE --snapshot hour-3
--variant NAME --character ACCOUNT/CHARACTER` for provenance. Change defaults
between pasted batches with e.g. `:set snapshot=hour-6`.
Unknown values remain unknown; repeat metadata changes before the relevant code.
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
