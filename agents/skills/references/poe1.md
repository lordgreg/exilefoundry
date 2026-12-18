# Path of Exile 1 build contract

Read with the shared references ([lifecycle.md](lifecycle.md),
[evidence.md](evidence.md), [verification.md](verification.md),
[gameplay-correctness.md](gameplay-correctness.md),
[guide-editorial-style.md](guide-editorial-style.md),
[sources.md](sources.md)). Never use PoE 2 data, facts or commands.

## Pinned inputs and game scope

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`, an
existing guide in `src/builds-poe1/`, and the pinned PoE 1 data. Use the
repository's PoE 1 quest rewards (`src/presets/poe1/quest-rewards.yaml`) and
gear presets for acquisition and budget assumptions. Record the patch,
playstyle, budget and trade/SSF assumptions. Use the shared evidence sources;
public guides and ladder characters are dated leads, not proof. Late-league
ladder snapshots may contain respecs and luxury gear; use actual early Time
Machine characters instead where available. Never infer power from rank or copy
a character wholesale.

## Generator: guide output

Create or revise `src/builds-poe1/<id>.json`: one stable id per main skill and
ascendancy. Use three roots (Leveling, Maps, Endgame) with at least five
meaningful playable substeps total; target 8–12 where useful. End with a
level-100 setup using a legal point budget; separate aspirational gear from
starter needs. Give each playable step a short milestone for the displayed
label `Lv <level> — <milestone>`, such as `Lv 28 — Sunder`. Use the step's exact
modeled `level`, even if it covers a range, not a gem level, area level, trial
recommendation or estimated trigger. Label-only edits must not change step IDs
or the underlying exported allocations and equipment.

Reuse existing notes. For each step show the tree, ascendancy, skills/supports,
gear, requirements, meaningful transition and prioritized **What to work on
next**. Explain the ordered legal tree changes, including refunds or no change,
and select legal ascendancy allocations for gameplay value. Next actions are
advice, not equip or use requirements. Keep step ids stable when updating a
guide. Edit the source JSON directly; derived fields are computed at load time.

### Point and ascendancy ledger

- Passive points are a budget, not a target: `level - 1 + quest points`, with
  quest points read from the Book of Skill rewards in
  `src/presets/poe1/quest-rewards.yaml`.
- Most books award one point. `An End to Hunger` awards two, `Web of Secrets`
  awards none, and `The Way Forward` is earned after reaching Act 2.
- A `kill-all` bandit choice adds the 24th point; the full campaign total is 24.
- `ascendancyOrder` lists both nodes each lab awards: the selected connected
  nodes, two per completed lab. No mandatory notable.
- Lab gates are level 33, 55, 68 and 75; a step that has cleared a lab must
  have reached its level.
- Respecs are allowed at any step; explain material transitions. A step may
  refund points and spend them elsewhere as long as the total stays legal.
- Never exceed the budget. `npm run builds:verify:poe1` fails a step that spends
  more points than its level and quests pay for, lists a lab early or assigns
  the wrong number of ascendancy nodes.

### Delivery assets

- **Cover art** at `public/builds/<id>.webp`, its **link-preview social card**
  at `public/builds/og/<id>.jpg` (run `npm run assets:build-og` after cover
  changes; the site build emits `/build/poe1/<id>.html` automatically), and the
  **on-demand PoB1 export** are required as defined in
  [verification.md](verification.md). The browser generates the code from the
  compiled guide; never add a `pob` block, share code, generated hash or `.pob`
  delivery file to a guide.

## Checks (generator)

Run `npm run yaml:validate` and `npm run builds:verify:poe1`. Check connected
allocations and budgets, gem/support compatibility, attributes, links,
resource sustain, item parsing and guide facts. Confirm the cover art and
link-preview social card exist at the guide id and validate the on-demand
PoB1 code with the pinned importer
(`npm run pob:check:poe1`), including every authored checkpoint, not just the
default selection. Compare canonical snapshots as described in
[verification.md](verification.md). Label unknown acquisition and use only
evidenced, obtainable fallbacks; block critical unknowns. Compare a small
number of promising tree, support or gear alternatives at matched level and
budget. Record source metadata (URL, league, mode, date, rank/level and
character when relevant) and keep ladder-derived choices directional. Label
late-respec trees, mandatory expensive items and any acquisition you could not
verify. Editorial ratings are separate; use the reviewer rubric below.

## Reviewer specifics (PoE 1)

Read the authored JSON in `src/builds-poe1/`, source PoB
evidence if available, the citations and the game contract above. For a
catalogue review, use the `src/builds-poe1/*.json` guides as the snapshot and
reconcile the reviewed IDs with their verified status.

Apply the shared checks in [verification.md](verification.md) and
[evidence.md](evidence.md), then verify the contract independently:

- Recompute the budget independently from the quest-reward data: `level - 1`
  plus the Book of Skill points earned by then, including the two-point
  `An End to Hunger`, the zero-point `Web of Secrets` and the Act 2 placement
  of `The Way Forward`, plus the bandit point when the guide takes `kill-all`.
- Check that `ascendancyOrder` holds exactly two nodes per lab, both real nodes
  of the stated ascendancy, and eight in total; every published guide takes all
  four labs, so the verifier requires the full plan.
- Check that each step that has cleared a lab meets the lab gate: 33, 55, 68
  and 75.
- Accept a legal respec between steps with transition instructions; a step may
  refund and respend points. Do not require the order list to repeat a node
  that was refunded.
- PoE 1 connectivity is a manual check: the official ascendancy topology is not
  committed. The verifier checks node existence, two per lab and the lab gates.
- Quote the step id in every finding. Mark a fact that cannot be checked
  against the pinned data `UNVERIFIED`, not pass.

### Ratings (PoE 1 only)

Review ratings separately by dimension: tankiness, single target, map clear,
cost (10 = cheapest), and campaign leveling. Don't infer clear from single
target or survivability from ratings alone. A new 9/10 needs dimension-specific
evidence, a named lower-scoring comparator, limits and human sign-off; a 10
also needs evidence that no published peer clearly does better on that axis.
Do not copy these PoE 1 ratings into PoE 2 guides; decide PoE 2 `ratings` and
`funRatings` independently under [poe2.md](poe2.md).
