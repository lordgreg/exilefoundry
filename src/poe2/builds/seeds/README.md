# PoE 2 build seeds

Authored production candidates belong here only after their progression and
checkpoint evidence are reviewed. Uncalibrated candidates may be stored as
explicit draft seeds when accompanied by checkpoint verification inputs; they
remain absent from the verified catalogue. Synthetic infrastructure fixtures
belong under scripts/poe2/builds/fixtures/.

The Spark Sorceress Chronomancer seed is currently an unsigned, uncalibrated
draft. Its exact checkpoint codes and scenario assumptions are retained for
local review; no gate thresholds or ratings are authored. The pinned-source
correction audit and fail-closed attribute counterfactuals are in
`experiments/spark-sorceress-corrected-candidate-evidence.json`; the separate
corrected Chronomancer-vs-Stormweaver route comparison is in
`experiments/spark-sorceress-corrected-ascendancy-comparison.json`. It holds the
corrected gear, base skills and ordinary allocation fixed, varies only the
ascendancy identity/start/route nodes, and makes no global-optimality claim.
The pre-correction lifecycle files were overwritten by the candidate
correction; only their baseline hashes and metrics are retained in the evidence
sidecar. The later route-comparison run left those corrected files unchanged;
their hashes at measurement are recorded in the route-comparison artifact.

The #74 guide draft (`spark-sorceress-chronomancer-guide-draft`) and its
eight-checkpoint level-1-to-endgame progression are in
`docs/poe2/guides/spark-sorceress-chronomancer-draft.md`. It preserves the
original candidate's evidence and binds eight exact PoB2 calculator scenarios
in a separate input/report bundle. Campaign availability, point legality, trial
timing, campaign-to-maps unlock and item acquisition remain explicit blockers.
Local development renders the draft through the shared PoE 2 guide page; draft
compilation writes only to `.cache/poe2-builds/drafts`.
