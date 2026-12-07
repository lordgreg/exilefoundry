<!--
ExileFoundry delivery policy: AGENTS.md#permanent-delivery-policy-282-2026-12-05
Target `develop`. The owner merges the green PR; merging to `master` does not
deploy. Production is released only from an owner-authorized `v*` tag.
Delete this comment when opening the PR.
-->

## Related issues

Refs #

## What changed

<!-- Concise implementation summary: the scoped change, the components reused, and anything a reviewer must know. -->

## User-visible changes

<!-- What a user sees or can do differently. Write "None" for internal-only changes. -->

## Visual evidence (required for visual and design changes)

<!--
Before/after only, embedded directly in this description so they render in
GitHub (uploaded images or committed files served from the repo). No local
paths, session temp files or expiring CI artifact URLs. Desktop and mobile,
comparable data, states, themes and viewports. No credentials, private data or
unauthorized artwork. Do not ship these images in production bundles.
For non-visual changes, delete this section.
-->

| State | Desktop | Mobile |
|---|---|---|
| Before | | |
| After | | |

- Caption: <!-- what changed and why -->
- Tested commit: `<sha>`
- DEV acceptance URL: `https://dev.exilefoundry.app/...`

## Tests and CI

- [ ] `npm test`
- [ ] `npm run typecheck` / `npm run build`
- [ ] Browser check at desktop and mobile viewports (UI changes)
- [ ] `Required validation` green — run: <!-- link -->
- [ ] Specialist checks if paths matched — `validate-builds.yml` / `validate-poe2-builds.yml` / `validate-skill.yml` / `validate-assets.yml`
- [ ] Generated data committed and unchanged (`src/generated`)

## Known noncritical follow-ups

<!-- Focused follow-up issues, not work for this PR. -->

## Remaining blockers

<!-- Concrete blockers, or "None". -->

## Hosted DEV acceptance steps (after merge or with the `dev-preview` label)

1. Open `https://dev.exilefoundry.app/...`
2. <!-- expected result -->
