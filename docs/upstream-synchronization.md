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
The combined snapshot must pass the full build and both pinned PoB importer
checks before the write-enabled publisher receives it.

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
requirements and source failures. An entirely empty run reports in the Actions
summary. A failed combined validation leaves the existing remote proposal
untouched.

## Source policy

Use the canonical committed source pins and deterministic generators. Cache
downloads by source and version; the economy refreshers retain their existing
conditional requests and last-known-good snapshots. Latest upstream metadata
does not by itself establish compatibility with the current league or game.

- RePoE: regenerate dependent PoE1 data and verify the full suite before
  proposing the new snapshot.
- RePoE2: detect upstream movement; preserve the reviewed registry and its
  associated client-probe evidence until the new version is reviewed.
- Official GGG exports (PoE1 skill tree and atlas, PoE2 skill tree):
  refresh upstream metadata; adoption requires the existing licensing and
  manifest review process. See [asset licensing](ASSET-LICENSING.md).
- PoB1 and PoB2: detect releases, retain the approved runtime pins while
  checking on-demand import compatibility. Guide evidence, patch facts and
  reviewed importer differences cannot be upgraded automatically.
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
