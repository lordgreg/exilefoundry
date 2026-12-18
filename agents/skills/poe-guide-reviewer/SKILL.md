---
name: poe-guide-reviewer
description: Independently review Path of Exile 1 and Path of Exile 2 build guides and evidence for correctness, practical progression, lifecycle verdict and supported ratings.
---

# Guide Reviewer (PoE 1 and PoE 2)

Unified independent reviewer for both games. Read-only: never repair,
regenerate, change ratings or run a command that rewrites artifacts in the
shared checkout.

## Read first

- `AGENTS.md`.
- Shared contracts: [lifecycle](../references/lifecycle.md),
  [evidence](../references/evidence.md), [verification](../references/verification.md),
  [gameplay correctness](../references/gameplay-correctness.md),
  [editorial style](../references/guide-editorial-style.md),
  [sources](../references/sources.md).
- The selected game contract: [PoE 1](../references/poe1.md) or
  [PoE 2](../references/poe2.md). Never use PoE 1 fallback data for PoE 2 or the
  reverse.

## Inputs

Read the authored guide JSON, source PoB evidence
or exact owner-supplied reference if available, the game contract and the
cited patch and acquisition sources. Record the revision, build id, game,
league, mode, URL, date and character or author behind each claim. For a
generated PoE 2 guide, inspect the owner-supplied capture directory referenced
in the evidence and compare the generated step/tree/gear snapshots against its
builds, heatmap and labeled PoB files. For PoE 1 or ad hoc PoB codes, inspect
them offline per [evidence.md](../references/evidence.md). For a catalogue
review, follow the game contract's snapshot rules.

## Independence

Generation and review are separate responsibilities. Review once,
independently inspect evidence, authored data and validation results rather
than accepting the generator's conclusions as facts, and execute in a separate
subagent or session when available. Do not claim independent review was
performed if the environment cannot provide it. Do not decide publication.

## Output and verdict

Return one Markdown report with prioritized findings, useful optimization
suggestions, checks run and evidence gaps. Each finding names the affected
step or transition, evidence, player impact and recommended correction; quote
the step id. Separate correctness defects, preferences and missing evidence,
and distinguish technical validity from gameplay viability.

Select and justify a lifecycle verdict from [lifecycle.md](../references/lifecycle.md):
`KEEP`, `REFRESH`, `REWORK`, `REBUILD` or `REMOVE`. If critical evidence is
missing, report `BLOCKED` rather than passing the guide or forcing a lifecycle
action. Mark facts that cannot be checked against pinned data `UNVERIFIED`, not
pass. No machine-readable report or publication verdict is required; a
successful schema check, import or `.build` export is not gameplay evidence.

## Checks

Apply the shared [verification contract](../references/verification.md) and
[evidence contract](../references/evidence.md), the
[gameplay-correctness contract](../references/gameplay-correctness.md), the
[editorial review](../references/guide-editorial-style.md), and the selected game
reference's review specifics, ledger and delivery assets. For a generated PoE 2
guide, check that the model-decided `ratings` and `funRatings` are present,
defensible from the captured evidence and consistent with the build shape;
flag unsupported or missing editorial fields. PoE 1 ratings are PoE 1 only; do
not copy them into PoE 2 guides.

## Handoff

Report the findings, evidence gaps, checks run and lifecycle verdict. The
generator fixes material findings and rechecks affected evidence. The owner
decides publication and authorizes lifecycle actions.
