# Passive tree browser review

## Method

Measured the production PoE 1 Absolution Guardian guide and the explicitly
enabled, local-only PoE 2 Spark draft in Chromium 145.0.7632.6. Each route ran
at 1365×900 and 375×812. Playwright sent twelve browser wheel inputs and a
12-step pointer drag over each desktop SVG; mobile viewport tests used
Chromium-emulated touch drag events. The probe recorded animation-frame
intervals; this is a local headless-browser observation, not a physical-device
test or performance budget.

The trees contain 5,005 circles / 2,970 lines (PoE 1) and 4,483 circles /
4,737 lines (PoE 2). The same machine, browser, routes and actions were used
before and after the PoE 2 change.

## Results

P95 and maximum frame intervals, in milliseconds:

| Game / viewport | Action | Before | After |
|---|---|---:|---:|
| PoE 1 · 1365×900 | Zoom | 16.7 / 16.8 | 16.7 / 16.8 |
| PoE 1 · 1365×900 | Pan | 16.7 / 16.7 | 16.7 / 16.7 |
| PoE 1 · 375×812 | Zoom | 16.7 / 16.8 | 16.7 / 16.8 |
| PoE 1 · 375×812 | Pan | 16.7 / 16.7 | 16.8 / 16.8 |
| PoE 2 · 1365×900 | Zoom | 66.7 / 166.5 | 16.8 / 16.8 |
| PoE 2 · 1365×900 | Pan | 66.6 / 166.6 | 16.7 / 16.7 |
| PoE 2 · 375×812 | Zoom | 66.7 / 183.3 | 16.8 / 16.8 |
| PoE 2 · 375×812 | Pan | 83.3 / 183.3 | 16.7 / 16.7 |

Before the #253 change, each PoE 2 action produced 12 frame intervals above
33 ms; none did afterward. At that time PoE 1 stayed near the 16.7 ms frame
cadence and was left unchanged. The separate local-only official-art experiment
below profiles the later asset renderer.

## Screenshots

These are real browser renders from the routes above. “Initial” shows the
default whole-tree view; “fit” frames the selected allocation; “after-pan”
records the result of a pointer drag.

| Game | Desktop initial | Desktop fit | Mobile fit |
|---|---|---|---|
| PoE 1 | ![PoE 1 passive tree, desktop](poe1-1365x900-before.png) | ![PoE 1 fitted allocation, desktop](poe1-1365x900-fit.png) | ![PoE 1 fitted allocation, mobile viewport](poe1-375x812-fit.png) |
| PoE 2 | ![PoE 2 passive tree, desktop](poe2-1365x900-before.png) | ![PoE 2 fitted allocation, desktop](poe2-1365x900-fit.png) | ![PoE 2 fitted allocation, mobile viewport](poe2-375x812-fit.png) |

The PoE 2 guide is a local draft fixture only. The measurements and screenshots
above used the neutral renderer and no restricted artwork.

## Local-only PoE 1 official-art experiment

This follow-up used the same Chromium 145.0.7632.6 browser, Absolution Guardian
guide, 1365×900 desktop and 375×812 touch-emulated viewports, twelve wheel
inputs and a 12-step drag. Separate Vite servers served the neutral renderer
and the explicitly enabled official-art renderer. Each action sampled browser
animation-frame intervals once; headless-host scheduling varied between runs,
so these are observations, not a performance threshold.

| Viewport | Renderer | Zoom p95 / max (ms) | Pan p95 / max (ms) | SVG circles / lines |
|---|---|---:|---:|---:|
| 1365×900 | Neutral | 50.1 / 200.1 | 16.8 / 16.8 | 5,005 / 2,970 |
| 1365×900 | Local official art | 16.8 / 83.3 | 16.7 / 16.7 | 2,504 / 0 |
| 375×812 | Neutral | 16.7 / 16.8 | 16.8 / 16.8 | 5,005 / 2,970 |
| 375×812 | Local official art | 16.7 / 16.8 | 16.8 / 16.8 | 2,504 / 0 |

The local-art path paints export sprites, frames and connections to one
development-only canvas; the SVG keeps the delegated node hit targets and
interactive overlays. Browser screenshots were saved outside the repository.
Restricted exports and artwork remain local and are not included in the build
or this review.

The local-only Spark draft was measured separately with
`VITE_POE2_BETA_CANDIDATE=1` and `EXILEFOUNDRY_OFFICIAL_ASSETS=1`; it remained an
explicitly uncalibrated draft. Its exported node art is drawn to a development-
only canvas beneath the SVG interaction layer:

| Viewport | Renderer | Zoom p95 / max (ms) | Pan p95 / max (ms) | SVG circles / lines / image elements |
|---|---|---:|---:|---:|
| 1365×900 | Neutral | 16.8 / 16.8 | 16.8 / 16.8 | 4,486 / 5,381 / 0 |
| 1365×900 | Local official art | 16.8 / 16.8 | 16.7 / 16.7 | 4,486 / 5,381 / 0 |
| 375×812 | Neutral | 16.8 / 16.8 | 16.7 / 16.7 | 4,486 / 5,381 / 0 |
| 375×812 | Local official art | 16.8 / 16.8 | 16.7 / 16.7 | 4,486 / 5,381 / 0 |

The canvas resolves 4,417 icon/frame pairs (8,834 crops) without creating
thousands of SVG image elements. These are single exploratory runs on a
headless browser, not device benchmarks.

## Export-derived topology and progression binding

- PoE 1 group backgrounds use each pinned export group's `background` image and
  optional offsets. Ascendancy node positions use the export's group centers,
  orbit radii and per-orbit node counts; connections come from exported node
  edges. The local portrait and sprite crops are resolved from that same pinned
  export.
- PoE 1 major-notable slugs map through
  `src/ui/assets/poe1-ascendancy-node-ids.json`. All 84 authored notable slugs
  across the 11 supported ascendancies resolve uniquely by exact exported name,
  ascendancy and notable classification against
  `grindinggear/skilltree-export@550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3`
  (3.30.0). Runtime rendering uses those pinned numeric skill IDs; it does not
  fuzzy-match names. A future PoE 1 ordered allocation contract is still
  needed to highlight intermediate ascendancy path allocations and refunds.
- PoE 2 sprite identity, topology, and main-tree positions use exported
  `skill` IDs (not internal export object keys); the export geometry replaces
  corresponding PoB2 positions while retaining fallback records for IDs absent
  from the export. Spark's authored eight-node order resolves to Chronomancer
  nodes in the pinned 0.5.0 export. When the #269 contract is available, the
  ascendancy panel binds its complete allocation to the selected checkpoint ID,
  filters it by official ascendancy membership and preserves unknown trial
  award availability as unknown.
- For PoE 1 normal guide zoom, allocated connections use a dark 6 CSS-pixel
  casing with a 3.25 CSS-pixel gold stroke; newly added edges are green.
  Offscreen sprites, group backgrounds and edges are culled before canvas
  painting. This addresses the low-contrast allocation-path feedback without
  changing authored allocations.

All artwork remains local-development-only. The ID map and rendering code are
safe to commit; restricted export files, sprites, and visual-review captures
remain outside the repository. Public artwork use still requires the separate
source/operation rights review in #112.

## Window 1 final pass

- **A17 — sizing:** the PoE 2 renderer now uses the pinned export crop dimensions
  for node icons and their matching frame overlays. The outer frame dimension
  also determines the node radius used for connection clipping and pointer
  targets, so art and interaction geometry scale together. Synthetic sizing
  tests cover small nodes, notables, keystones and the neutral fallback. Local
  restricted-art browser captures remain outside the repository at
  `$HOME/.cache/opencode/exilefoundry/visual-review/window1-2026-12-05-local-art/`.
- **A18 — route focus:** numbered route entries focus their exact payoff node
  without changing the selected checkpoint or zoom. Desktop/mobile browser
  smoke tests passed at 1365×900 and 375×812; focused component tests cover
  keyboard activation and both game renderers.
- **A19 — adjacency:** official-export mode now uses the pinned export's complete
  skill-ID node set, coordinates and `out` adjacency. PoB-only fallback nodes are
  retained as unpositioned records, but fallback edges are not drawn in this
  mode. All eight previously reported common-ID fallback edges are absent from
  official adjacency; none of their endpoint IDs occurs in any Spark checkpoint.
  The 51 fallback-only IDs (42 occur in 44 fallback edges) are absent from
  Spark's authored allocations. See `docs/review/window1-handoff.md` for the
  per-edge audit and exact unpositioned-ID list.

The browser smoke updated the neutral PoE 1/PoE 2 screenshots above; no
restricted artwork is stored in this repository. Representative Arc and Spark
progression screenshots using the explicitly enabled local official-art mode
remain in the external visual-review cache. Production output contains no
byte-identical official-cache files; the Vite asset-serving plugin is dev-only.
