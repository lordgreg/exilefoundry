# Chromium browser harness

This is a local, opt-in Chromium proof for game-scoped persistence, the
cross-game builder route/export flow, keyboard-only candidate export, and PoE 2
tree rendering. It checks synthetic PoE 1 and PoE 2 directory handles and
snapshots, navigates the real PoE 1 builder into the explicitly enabled local
PoE 2 beta candidate, compiles and downloads a candidate `.filter`, then checks
the tree renderer against a deterministic screenshot baseline.

## Local production performance baseline

From the repository root, install the normal lockfile dependencies and the
pinned Chromium runtime as below, then run:

```sh
npm run performance:browser
# Optional repeat count (default 5):
PERF_ITERATIONS=10 node scripts/browser/performance.mjs
```

The runner forces `DEPLOY_ENV=production` and removes
`VITE_POE2_BETA_CANDIDATE`, runs the full production build, then launches Vite
preview against `dist/` and measures `/filter.html` (PoE 1 builder) and
`/poe2-builds.html` (the production PoE 2 guides route), and the published PoE 1
guide `/build.html#build=absolution-guardian&step=endgame-pinnacle` in headless
Chromium. The guide sample waits for its passive-tree SVG and reports elapsed
render readiness from navigation start plus the rendered SVG circle/line element
counts. It also reports the geometry chunk transfer when the emitted resource is
identifiable by its `tree-geometry` name; otherwise that value is `null`.
It reports each page's title, heading and visible main text alongside raw
navigation samples, script transfer bytes, and per-file production JavaScript
sizes (raw, gzip, Brotli). It also reports browser, OS, CPU and runtime
conditions. JSON is printed to stdout and is not committed automatically.

The PoE 2 guides route may have an empty or restricted catalogue. Its recorded
visible state describes only that built artifact and must not be treated as
representative performance for a populated guide catalogue. The Absolution
Guardian route is one real published PoE 1 guide and one selected endgame step;
it does not represent every guide, step or visitor state. Circle and line counts
are rendered SVG element counts, not counts of unique passive nodes or edges.

These are reproducible local observations, not a performance budget or pass
threshold. Browser version, Node version, viewport and iterations are reported;
machine load, OS, CPU scheduling, cache state and browser scheduling still affect timings.
Each sample uses a fresh browser context, but shares the same browser process.
HTTP failures, incomplete documents, missing route headings, failed requests,
console errors and uncaught page errors fail the run before that sample is
reported as a successful measurement.
Every measured route must render a `<main>` landmark; the published guide keeps
its shared site header outside that landmark.
The measurements cover static route loading and initial passive-tree render
only, not saved-state restoration, user interactions, exports,
mobile/network throttling, real folder pickers or the PoE 2 candidate flow. The
production `/poe2-builds.html` route is measured with candidate mode disabled;
on the recorded baseline it displayed no published verified guides. This
route-shell result does not represent a populated guide catalogue or imply that
the local candidate flow is public.

## Tree interaction proof

After building the production site and installing the pinned browser runtime,
run `npm run tree:browser`. It opens the published PoE 1 Absolution guide and
the explicitly enabled local PoE 2 draft in Chromium at 1365×900 and 375×812.
It captures each game's actual SVG before and after **Fit**, then records
node/edge counts and animation-frame intervals during twelve real wheel events
and a 12-step drag (mouse on desktop, emulated touch at the mobile viewport).
The runner checks that both renderers expose a zoom control and that neither
route logs browser errors. Screenshots are written to `docs/review/tree-135/`.

The PoE 2 sample uses the local Spark draft only; it is not a verified or
published guide. The probe is a repeatable local observation, not a performance
budget or mobile-device simulation. Frame intervals include browser scheduling
and machine load; results should be compared only under similar conditions.

The directory is an OPFS directory handle, not a handle returned by the
operating-system directory picker. This proves Chromium IndexedDB structured
cloning and reload persistence; it does **not** prove picker permissions,
permission re-prompting, picker cancellation, or behavior with user-selected
folders.

## Run

From the repository root, install the normal lockfile dependencies once, then
install this harness's pinned Playwright and Chromium:

```sh
npm ci
node scripts/browser/install.mjs
node scripts/browser/run.mjs
```

The pinned Playwright package and Chromium browser are installed under
`scripts/browser/.runtime/`; these are disposable, ignored artifacts. The
runner uses the repository's npm-ci-installed Vite and real `vite.config.ts`,
starts it on a loopback-only ephemeral port, and uses a fresh temporary Chromium profile under
`/tmp/opencode`. It prints the assertion result and performs bounded cleanup of
the profile and Vite process. Browser installation requires network access. A
launch failure is an error; it must not be reported as a passing browser test.
The runner enables `VITE_POE2_BETA_CANDIDATE=1` for its local Vite process only;
this is not a public route or production feature.

The browser assertions prove real IndexedDB structured-clone/reload persistence,
same-name values in separate synthetic OPFS directories, `isSameEntry`
identity, PoE 2 create/overwrite/backup, wrong-game write/delete rejection
without changing bytes, game-scoped clearing, and that `writeFilter` aborts an
actual OPFS writable stream after an injected interruption while preserving the
existing primary bytes.

The route/export path verifies that the public builder initially selects PoE 1,
the visible game selector navigates to the PoE 2 local-candidate hash, and the
downloaded bytes exactly match the same local candidate compiler's validated
output for that hash state and an empty My rules list. It also checks the
compiler-provided filename. This is a local beta artifact consistency check; it
does not certify the filter for game use. PoE 2 guides remain unpublished; no
PoB/export artifact is tested.

The keyboard slice opens the local PoE 2 candidate route and uses only Tab and
Enter to compile and download a candidate filter. It checks the exact
compiler-provided filename and bytes as well as primary keyboard reachability.
This is not a full accessibility audit, screen-reader test, or
focus-visibility/contrast certification.

The tree slice renders a deterministic allocation fixture in Chromium, checks
the accessible tree name, node/edge/DOM counts and a pinned screenshot SHA-256.
It supplements `scripts/poe2/tree/render-evidence.test.mjs`; it does not claim
browser-tree timing as a general performance measurement.

Uncaught page errors and console errors fail each tested page: the persistence
fixture, cross-game builder route/export, keyboard candidate route, and tree
render page. The harness uses one runner and one real-app-config Vite server for
all browser assertions.

Permission assertions are deliberately separated: Chromium's actual OPFS
`ensurePermission` result is checked as granted, while a Proxy permission
adapter injects denial followed by retry success to test `ensurePermission`
control flow. This wrapper does not change OPFS grants and does not simulate
native picker behavior. OS picker permissions, native denial/revocation, and
picker cancellation remain untested.

## Follow-up coverage

- #63 should use real picker handles in a user-gesture test to cover
  `queryPermission` / `requestPermission`, denied/revoked access, and picker
  cancellation. These OPFS assertions are not a substitute for OS-picked
  directory permission coverage.
