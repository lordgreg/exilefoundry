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
Before/after only, uploaded/attached directly to this PR description so they
render in GitHub. Do not commit evidence images to the repository. Upload the
files to this PR (drag-and-drop, or `gh pr comment --attach` to obtain the
attachment URLs) and embed the returned `user-attachments` URLs here. No local
paths, session temp files or expiring CI artifact URLs. Desktop and mobile,
comparable data, states, themes and viewports. No credentials, private data or
unauthorized artwork.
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

<!--
Agents: record the local checks you ran, open the PR, and end the turn. Do not
wait for CI; the owner merges when `Required validation` is green.
-->

- [ ] `npm test`
- [ ] `npm run typecheck` / `npm run build`
- [ ] Browser check at desktop and mobile viewports (UI changes)
- [ ] `Required validation` — run: <!-- link --> (the owner merges when green; the agent reports the run and does not wait for it)
- [ ] Specialist checks if paths matched — `validate-assets.yml`
- [ ] Generated data committed and unchanged (`src/generated`)

## Known noncritical follow-ups

<!-- Focused follow-up issues, not work for this PR. -->

## Remaining blockers

<!-- Concrete blockers, or "None". -->

## Hosted acceptance steps

1. With the `dev-preview` label: open `https://preview.exilefoundry.app/...`
2. After merge: open `https://dev.exilefoundry.app/...`
3. <!-- expected result -->
