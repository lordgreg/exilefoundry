# Spark Sorceress candidate provenance

This is an internally authored candidate, not an externally validated build.
It has no human gameplay review or editorial ratings and no calibrated gates.
Checkpoint values are PoB2 oracle measurements only; they do not establish
gameplay quality, item legality, or item/quest availability. Gear is a
scenario assumption. The candidate is uncalibrated and must remain a draft,
outside the catalogue. No public PoB links are provided.

The pinned-source correction audit, pinned file hashes, corrected profile hash,
fail-closed attribute counterfactuals and exact checkpoint measurements are in
[`experiments/spark-sorceress-corrected-candidate-evidence.json`](./experiments/spark-sorceress-corrected-candidate-evidence.json).
The separate corrected Chronomancer-vs-Stormweaver route comparison is in
[`experiments/spark-sorceress-corrected-ascendancy-comparison.json`](./experiments/spark-sorceress-corrected-ascendancy-comparison.json).
It holds the corrected gear, base skills and ordinary allocation fixed and varies
only the ascendancy identity/start/route nodes; the route sets are the
previously approved internal comparison sets, not an exhaustive search. This
correctness evidence supports #67 and remains a draft fixture for #74. It is an
uncalibrated draft experiment with no global-optimality claim. The old
Satin-based comparison remains historical; PR #230 may relabel terminology-only
metadata in five historical files without changing their pinned measurement
identity. The pre-correction lifecycle seed, verification inputs and report were
overwritten by the candidate correction; only their baseline hashes and metrics
are retained in its sidecar. The later route-comparison run did not modify the
corrected lifecycle files; their hashes at that measurement are recorded in the
route-comparison artifact.
