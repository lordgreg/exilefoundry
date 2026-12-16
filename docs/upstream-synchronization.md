# Upstream synchronization

The daily `refresh-economy.yml` workflow (04:23 UTC) and manual dispatch check
upstream sources in one serialized refresh. Schedule definitions only take
effect on the repository's default branch. The existing separate
`refresh-assets.yml` schedule is retired. Feedback and quest reward review
remain separate; neither is an upstream game data generator.

## Transactions and proposals

The read-only generation job starts with latest `develop` and, when present,
merges it into the existing bot-owned rolling branch. Each source is checked
in a fixed order, working against the accumulated result of earlier sources.
An update may affect shared generated files (for example RePoE and market
tiers both affect compiled filter data); the next source sees the previous
source's output, not a stale independent snapshot.

Only changed allowlisted paths are committed, one commit per source per run.
A failure rolls back that source's tracked and untracked changes, retains
ignored download caches, and reports the failure. Authored guide YAML,
manual review decisions and gameplay configurations are not automation output.
Each changed data transaction is staged, allowlist-checked and must pass the
complete local test suite before committing; non-market candidates also run
both pinned PoB importers. Validators may not modify staged or authored files.
Review-signal-only commits do not execute candidate data. The combined snapshot
must pass the full build and both pinned PoB importer checks independently before
the write-enabled publisher receives it. An individual compatibility failure
rolls back only that candidate, allowing independent sources to continue.

The publisher checks that `develop`, the rolling head and open PR have not
changed since preparation, then uses a normal fast-forward push and creates
or updates the single PR targeting `develop`. The ExileFoundry GitHub App
publication triggers normal pull-request CI without approval or duplicate
dispatch. The legacy workflow token fallback explicitly dispatches `ci.yml`.
The original `automation/refresh-economy` PR is reused; if a closed PR left an
obsolete branch, a new bot branch is created instead of overwriting history.
Conflicts or non-bot commits block publication. If a legacy asset PR is still
open, merge or close it before the consolidated refresh. No workflow merges
a PR or changes the default branch.

No changes means no new PR or commit. An already pending proposal is retained
and revalidated. The PR table shows detected versions, actual changes, review
requirements and source failures. Every run writes a native Actions job summary with one row per source, previous
and discovered versions, duration, path counts, changed paths, validation and
rollback details (including not-checked sources if generation stops). Market
rows include the resolved league, validated price counts, comparable price
changes and added/removed price keys, changed tiers, freshness and snapshot
disposition. Price comparisons use the prior validated endpoint cache, not the
committed tier snapshot. Unknown or incomparable values are shown as —, not
zero. A 304 revalidation is distinct from a fresh response; endpoint timestamps
make cache age visible. Actual combined validation outcomes and publication
status (App authentication, PR link) appear in the generation and publisher job
summaries. No-change runs do not claim skipped validation succeeded. A failed
combined validation leaves the existing remote proposal untouched.

## HTTP request resilience

Read-only upstream HTTP requests retry up to four total attempts on transient
network errors, HTTP 408, 429, 500, 502, 503 and 504, and GitHub rate-limit
403 responses. Each attempt has a fresh timeout; exponential backoff has
jitter. Retry-After (seconds or HTTP date) and GitHub rate-limit resets are
honored up to 60 seconds; longer server waits defer that source to the next
run. Permanent HTTP, TLS and data-validation errors are not retried. The
immutable commit/blob checks and conditional market requests remain unchanged.
Retry and recovery diagnostics are recorded per source in logs, the PR and
Actions summary, without request credentials, query parameters, response bodies
or raw exception text. Git subprocesses retain their existing handling; the
HTTP retry policy does not retry publication, git mutations or data validation.

## Source policy

Use the canonical committed source pins and deterministic generators. Cache
downloads by source and version; the economy refreshers retain their existing
conditional requests and last-known-good snapshots. Latest upstream metadata
does not by itself establish compatibility with the current league or game.

- RePoE: regenerate dependent PoE1 data and verify the full suite before
  proposing the new snapshot.
- RePoE2: advance the separate live facts pin and regenerate gems, items,
  icons and the shared planner if the reviewed export version, base items and
  item classes are byte-identical. An altered registry input needs current-client
  filter probes; the original registry provenance is never restamped.
- Official GGG exports (PoE1 skill tree and atlas, PoE2 skill tree): adopt a
  newer stable immutable release if its existing approved artwork inventory
  and notice cover the candidate. Verify source hashes and import assets.
  Passive root-data changes remain gated because frozen guide/tree gameplay
  compatibility has not been established by an artwork import. Atlas data can
  advance independently. See [asset licensing](ASSET-LICENSING.md).
- PoB1 and PoB2: advance newer stable runtime pins, regenerate compact browser
  metadata (and PoB2 gem inputs/shared planner), then check all exports using
  the exact pinned runtimes. Historical measurement provenance, frozen guide
  evidence and reviewed importer differences remain unchanged. Retags,
  downgrades and incompatible runtime candidates are not adopted.
- Market: refresh PoE1 and PoE2 independently. PoE2 defaults to
  `src/presets/poe2/league.yaml`, resolving its slug to exactly one poe.ninja
  league ID/name, never relying on API order. No GitHub repository variable is
  required. Manual dispatch accepts an optional exact league ID; local runs
  may explicitly override with `POE2_LEAGUE`. Scheduled runs ignore any
  legacy repository variable. Missing or ambiguous matches fail the source
  safely and retain the last valid economy snapshot.

A reviewer can adopt a review-required movement in a separate reviewed data
migration, regenerate the affected artefacts, verify guide compatibility and
update the pins. Never change the evidence solely to make validation pass.

## GitHub App setup

Register a private GitHub App (webhook inactive), install it only on
`lordgreg/exilefoundry` and grant repository Contents: read/write and Pull
requests: read/write (Metadata: read is automatic). No Actions write,
administration, workflow-file write or branch-protection bypass permission is
required for the App. Keep its credentials in GitHub Actions settings:

- Repository variable `EXILEFOUNDRY_APP_CLIENT_ID`: the App's client ID.
- Repository secret `EXILEFOUNDRY_APP_PRIVATE_KEY`: the complete generated PEM.

Both upstream synchronization and feedback use a short-lived token scoped to
the current repository, with the two explicit permissions. They mint it only
after generation/validation and use it for **both** git push and PR API
operations. Commit identity remains the existing automation identity, so the
rolling branch history guard continues to protect existing bot PRs. Neither
publisher merges PRs.

Until the client ID is configured, publication retains the legacy workflow
token and explicit CI dispatch. Once configured, a token creation failure fails
publication rather than silently falling back. Do not commit the PEM or share
it in chat. Keep branch protection unchanged and never give the App merge or
ruleset bypass privileges. The new workflow definitions need to reach the
default branch before the scheduled runs use this configuration.
