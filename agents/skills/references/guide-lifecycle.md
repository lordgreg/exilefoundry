# Guide lifecycle and ladder adoption

Editorial deprecation is distinct from validation or publication evidence. A
retired guide may remain technically valid and retain a verified evidence
status. Do not edit frozen seeds, generated records, evidence locks, build IDs
or historic share links merely to retire a guide. PoE 1 lifecycle decisions
are recorded in `src/core/builds/deprecation.ts`; `publishedBuilds()` excludes
these IDs from active recommendations while raw lookups preserve them. PoE 2
has no retirement manifest in this policy; do not apply PoE 1 decisions to
PoE 2.

When recommending deprecation, refresh or replacement based on player adoption:

- Inspect the authored skill, actual main damage skill, ascendancy and variants
  rather than inferring them from the display name or stable ID.
- Record dated, filtered poe.ninja league and mode observations, counts and URLs
  for the exact pairing in Trade and SSF. Compare available Time Machine
  snapshots across early, middle and late league; call out unavailable modes or
  snapshots. Search for meaningful alternatives, including transfigured gems.
- Ladder populations are samples of listed characters, not the entire player
  population, playtest results, or proof of the viability of campaign leveling.
  Low adoption is an editorial maintenance signal, not proof of a nerf, and
  missing evidence is not a gameplay defect. Separately verify patch changes
  and leveling/endgame access before making gameplay claims.
- Recommend an active existing alternative only if it is relevant. Do not link
  a hypothetical or newly proposed guide as an existing replacement.
- Keep deprecated builds out of active catalogue, recommendation, ranking,
  default-selection and feedback surfaces. Preserve direct-guide access with a
  clearly labeled retirement notice and explicit alternative when available.
  Historical evidence, internal validity checks and audit coverage remain intact.

Review and record restoration decisions explicitly; do not automatically
reactivate a retired guide just because its seed compiles, a rating changes,
or one ladder observation rises.
