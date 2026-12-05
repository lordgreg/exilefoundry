# Issue #259 — Window 3 filter experience checklist

Status: implementation in progress on `feat/poe2-filter-experience-259-v3`.
PR: [#268](https://github.com/lordgreg/exilefoundry/pull/268) (draft).
Primary source: owner scope supplied in the Window 3 execution prompt, together
with issue #259, plans, current code and available PR history.

## Identifier reconciliation

The repository, `docs/review/`, issue #259, and PR #268 history were searched
for the original R2-01–R2-28 and R3-01–R3-16 review records. They were not
present in the available sources. Issue #259 contains the Window 3 acceptance
list, not those numbered findings; PR #268 has no line-review comments. This
checklist therefore does not invent a mapping. The 44 original IDs remain
unmapped pending recovery of their source. The consolidated C01–C23 identifiers
below preserve the current authoritative requirements. Where this owner scope
supersedes prior palette-swatches, candidate-legend, or separate-PoE2-interface
directions, this checklist records the new requirement.

Status vocabulary:

- **PASS** — the listed acceptance point has implementation and evidence.
- **FAIL** — it is incomplete or failed the acceptance point.
- **BLOCKED** — a named external dependency or missing source prevents a safe
  completion. Do not treat this as a pass.

## Consolidated acceptance checklist

| ID | Requirement | Status / evidence |
|---|---|---|
| C01 | Shared page header, title, filename, layout, and responsive structure; remove separate PoE2 filename input | **FAIL** — both use `FilterPageHeader`; PoE2 filename is generated (no separate filename field). Matched selected-state captures exist at desktop/mobile, but page layouts are not yet parity-verified. |
| C02 | Empty fresh/reset state; mode-triggered defaults; only functional family/ascendancy/meta/verified modes | **FAIL** — fresh state is empty and candidate selection applies defaults, but PoE2 catalogue completeness and mode coverage are not established. |
| C03 | Authoritative PoE2 families and pinned ascendancies; meaningful, distinct rules/priorities; remove DPS from verified selection cards in both games | **BLOCKED** — local families are gear-focus only; three ascendancy records cite unverified community sources. No authoritative, release-equivalent 0.5.0 catalogue/evidence supports requested coverage. |
| C04 | Shared league selector and correct game leagues; preserve stale-data behavior; remove ordinary economy diagnostics | **FAIL** — shared selector and game-specific league labels are present; stale-data interaction has not been browser-verified. |
| C05 | Shared eight themes, hidden until selected, names only, actual generated styling, persistence and custom-rule overrides | **FAIL** — shared name-only selector is present and hidden before selection; persistence, emitted theme output, and custom-rule override behavior lack end-to-end evidence. |
| C06 | Shared summary and truthful concise status; relevant counters/download/copy/import/name; no save/folder card or repeated disclaimer in summary | **PASS** — shared `PresetSummaryCard` presents PoE2 counts, generated filename, one ownership-validated download, and share/import controls; save/folder UI is outside it. Rendered in matched selected-state screenshots. |
| C07 | Inline and dedicated previews render the same compiled filter/match/style result with diverse representative items | **FAIL** — PoE2 inline preview uses the simulator sample pool and shared label styling; representative coverage and inline-vs-dedicated browser equivalence remain unverified. |
| C08 | One shared Save build/folder UI with ordered hierarchy, game-isolated persistence, share/import, save/restore, folder and download | **FAIL** — shared save shell/fields remain; PoE 2 now writes selection/rule restore metadata into its owned filter and restores only after ownership, selection, and payload validation. A component test exercises folder restore; browser coverage does not yet cover the full flow matrix. |
| C09 | Dirty indicators, navigation cancellation, beforeunload, save/restore clearing, and real dialog testing | **FAIL** — dirty PoE 2 drafts now trigger `beforeunload`; a Chromium interaction dispatched the real registered handler successfully. Native reload/tab-close prompts, all restore/import paths, and dialog coverage remain incomplete. |
| C10 | Advanced rules collapsed by default/reset; shared disclosure and two-column responsive layout | **FAIL** — shared shell, default-closed/reset behavior and two-column desktop structure exist; responsive stack/reset interaction lacks current browser evidence. Locked preset inspection is now open by default inside the collapsed parent. |
| C11 | Shared capability-based rule editor with game-valid fields, chips/templates, style controls, validation and locked-rule inspection | **FAIL** — PoE 1 and PoE 2 now share editor cards, fields, action controls, submit/cancel controls, and row actions while PoE 2 validation remains capability-limited. Responsive and complete interaction parity remains to be verified. |
| C12 | Development-only PoE2 compiler, presets and matcher with meaningful authoritative pinned-data differences; never production-enabled | **BLOCKED** — local candidate compiler is isolated, but candidate evidence does not establish authoritative, 0.5.0 client-valid differences. Production isolation remains required. |
| C13 | Clipboard-based Test an item using actual selected filter, matcher, style, visibility, area context and honest unsupported-data feedback | **FAIL** — documented English clipboard parsing and candidate matching exist; broad formats and full shared UX/visibility/area behavior are not established. |
| C14 | Shared expandable generated source with filename/counts/copy; bytes identical to download | **FAIL** — source preview is present and download uses the validated artifact; shared presentation and exact browser-level source/download byte comparison remain unverified. |
| C15 | Shared install instructions with correct game-specific paths, game name and Steam app ID | **BLOCKED** — shared component and PoE 2 app ID/path hints are implemented and unit-covered; actual OS-specific client paths require live-client confirmation. |
| C16 | Shared simulator layout/components and expanded, diverse, meaningful PoE2 item pool with visible/hidden outcomes | **FAIL** — shared simulator now distinguishes an explicit offline Hide rule from a no-match outcome; unit and Chromium checks verified Hide Waystones. The nine-item fixture pool and its candidate behavior remain unverified against the client. |
| C17 | Shared rule-derived legend, minimap/style entries, sound/voice preview and configured alert playback on item click | **FAIL** — shared legend and alert implementation are unit-covered. Chromium verified PoE 2 sound/voice preference persistence and clicked a styled item without runtime errors; audible output and the complete PoE 1/PoE 2 settings matrix remain unverified. |
| C18 | Shared attractive Behaviour audit with real matcher outcomes, representative samples, search/filter/inspection | **FAIL** — PoE2 audit exists; full parity and representative matcher coverage are not verified. |
| C19 | Pin/game isolation/licensing, unverified PoE2 production exclusion, no production download/publish, preserve #233/#234 | **PASS** — PoE 2 remains development-only and production exclusion is exercised by the browser check. Full tests and `test:compat:poe2` pass, including the #233 gem-quality and #234 Gold threshold regressions. Live-client validity remains a separate documented limitation. |
| C20 | Verify running server identity, exact routes, real rendered components/interactions, viewport parity, all browser flows and requested screenshot coverage | **FAIL** — `browser:shared-site` now passes at 1365px and 375px against the current level-100 guide step and dedicated PoE 2 filter route. It covers shared catalogue, guide progression and builder routing, but not the complete acceptance interaction/capture matrix. |
| C21 | Full tests, typecheck, build, diff check, focused compiler/matcher tests, browser regressions, production exclusion checks | **PASS** — consolidated validation passed: `npm test`, `npm run typecheck`, `npm run build`, `npm run test:compat:poe2`, `npm run browser:shared-site`, and `git diff --check`. |
| C22 | Update PR description with implementation summary and checklist; monitor CI; preserve draft/no merge/publish/release | **FAIL** — PR #268 remains draft; description and CI status are being refreshed for the integrated head. No merge, publication or release was performed. |
| C23 | Keep checklist current, preserve prior commits, commit/push completed work, leave verified dev server running, provide direct builder/simulator URLs | **PASS** — integrated work is committed locally; push and CI monitoring remain in progress. The existing Vite server responds at `127.0.0.1:5175`. Builder: `http://127.0.0.1:5175/poe2-filter.html#game=poe2`; simulator: `http://127.0.0.1:5175/demo.html#game=poe2`. |

## Superseding decisions recorded

- Theme cards show names and selected state only. The adjacent loot preview,
  not per-theme swatches, demonstrates palette output.
- Remove the PoE2 candidate-style legend; use the actual shared, rule-derived
  legend and authorized sound/voice previews.
- Reuse actual PoE1 builder, save, installation, simulator, and rule components
  where behavior is shared. Similar-looking independent PoE2 implementations
  do not satisfy parity.
- Development-only PoE2 rules may evolve from pinned authoritative data, but
  must remain excluded from production downloads and publication until the
  appropriate verification/owner authorization exists.
- No claim of live-client syntax, visuals, matching, or gameplay verification
  is made by offline tests or browser audio.

## Evidence log

- `fa819cf` was the initial reviewed head. Its full test suite (202 tests),
  typecheck, production build, and diff check passed before this checklist
  revision.
- Current Playwright captures are in `/tmp/opencode/exilefoundry-poe2-filter-v3/`
  with `window3-` filenames (empty/selected builder, save/rules, simulator and
  audit at desktop/mobile sizes). They are interim evidence and do not satisfy
  C20's full capture matrix.
- Browser smoke checks exercised PoE 2 selection, phase/name update, theme
  selection, reset, save/restore confirmation and advanced-rules expansion.
  PoE 1 builder and simulator rendered at mobile width without horizontal
  overflow or page errors. Production preview showed both PoE 2 candidate routes
  unavailable as intended.
- Latest matched selected-state builder captures at 1365px and 390px are
  `acceptance-side-by-side-desktop.png` and
  `acceptance-side-by-side-mobile.png` in that directory. They are comparison
  evidence, not proof of client-valid PoE 2 syntax or full interaction acceptance.
- GitHub reports issue #259 as **In progress** in its existing Exile Foundry
  Project item; no duplicate item or status change was needed. PR #268 remains
  draft. The implementation increment was pushed as `e9d0c4b`; CI `check` and
  `validate` passed for that commit. The follow-up checklist commit `bad010b`
  had both checks in progress at the last status query. The PR description was
  updated with implementation and validation notes.
- The task worktree is
  `/home/gregor/.cache/opencode/worktrees/exilefoundry/issue-259-poe2-filter-v3`.
- In-progress implementation adds shared league/theme/install/legend presentation,
  collapsible two-column PoE2 rules, and common item-label/match styling.
- Current follow-up adds shared rule-editor primitives, exact-probe-only Hide
  for Waystones, an explicit hidden-vs-no-match simulator label, and validated
  same-browser folder restore metadata. Unit coverage includes folder restore,
  candidate metadata round-trip, and simulator outcome presentation.
- Chromium checks verified rule authoring, the dirty `beforeunload` handler,
  a Waystones Hide outcome in the simulator, and PoE 2 sound/voice preference
  persistence with a styled-item click. This does not claim audible output or
  live-client behavior. The full `browser:shared-site` run still stops at its
  PoE 1 guide's unavailable `Lv 42` button before reaching later checks.
- `npm test`, `npm run typecheck`, `npm run build`,
  `npm run test:compat:poe2`, focused `gems.test.ts`/`gold.test.ts`, and
  `git diff --check` passed. A first parallel `npm test` collided with the
  single-writer build lock; the serial rerun passed.
- DeepSeek Flash routing remained unavailable through the review bridge; no
  DeepSeek review is claimed. PoE 2 production exclusion and live-client
  verification remain release blockers.
- Integration includes merged master commits `79f24ac` (#270 tree artwork) and
  `466856b` (#269 Build Generation v3). The shared-site browser test now follows
  the authored `Level 100 optimization` endpoint and the dedicated
  `poe2-filter.html` route. No guide content was changed to satisfy the test.
- A bounded simulator-fixture worker's `773cce1` was reviewed and integrated
  as `837de4b`. It adds evidence-bound fixtures and matcher tests. Unsupported
  categories remain explicit; it does not claim client visibility.
- The worktree cache measured approximately 19 GiB across repositories; this is
  an advisory cleanup warning, not a capacity blocker. Its backing filesystem
  is `/home` on Btrfs with approximately 1.5 TiB free.

Update the status and evidence row-by-row as implementation and verification
proceed. Do not mark a requirement Verified based only on source inspection.
