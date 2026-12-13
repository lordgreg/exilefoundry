# Shared gameplay correctness contract (PoE1 and PoE2)

Apply to every authored checkpoint, not only endgame. The generator constructs
a complete playable configuration; the reviewer independently challenges it.
Use the pinned game/version facts and the actual PoB configuration. A snapshot
shows what a character equipped, not whether it was obtainable earlier or how
it was played. Never silently substitute one game/version's mechanics.

- **Resources:** enumerate each simultaneously active reservation and its
  effective cost including support multipliers, efficiency and gear. Itemize
  base costs, applicable modifiers and rounding; distinguish additive
  increased/reduced from multiplicative more/less. Check
  mana/life reservation in PoE1 and Spirit in PoE2, separately for every active
  weapon set. Never sum inactive equipment or assume a granted skill persists
  after swapping. Check mana/life costs and sustain separately.
- **Dependencies and targeting:** identify eligible targets, resource/charge/
  corpse generators, minion type and count, triggers, required weapons and
  conditions. A linked skill is not necessarily usable. Verify the actual
  rotation for clear and bosses, including recovery when a prerequisite fails.
- **Acquisition and sockets:** verify minimum level, attribute, quest/vendor/
  drop and socket/link/support tier requirements independently. Show the
  minimum functioning links and prioritized upgrades as sockets become
  available; distinguish currently obtainable sockets from the maximum.
  Gear/item level is not character equip level; check base and
  modifier requirements, unique availability, budget and realistic fallback.
- **Playable transitions:** every displayed checkpoint is a functional state,
  not a refund-only marker. Show ordered legal refunds and allocations in the
  transition to the next playable state; retain the old setup until required
  gear, gems, trial and resources are ready. Verify actual refund cost or mark
  it unknown. Do not prescribe an incomplete tree as a standalone step.
- **Ascendancy:** choose effective connected legal allocations within earned
  lab/trial budgets. No forced notable per award, no forced gameplay divergence;
  explain intentional unspent points and alternative choices. A frequency
  is not proof of optimality.
- **Evidence:** observed imports, inferred route, validated game facts, PoB
  simulations and playtesting are distinct. Successful PoB import alone is
  not verification: check that active skills, groups/meta links, equipment,
  passive allocations and weapon-set restrictions survive export; document
  unsupported functionality. Validate only the actual configuration: an
  item-less PoB cannot establish gear-dependent damage, attributes or
  reservation. Partial validation is not full verification. Missing facts are UNVERIFIED, not
  fabricated or passed. Do not recommend demonstrably impossible setups;
  record critical unknowns and provide a verified fallback where possible.
  Keep raw external data local, honor source rights; no extraction or AI calls
  in validators.

Use the existing step's optional `gameplay` object for structured evidence:
`playable` and `facts`. Each fact has `check`, `context`, `status`, and
a source identifying the exact pinned configuration or game fact. Numeric
comparisons use `available` and `required` in the same units; other facts
use `satisfied`. Record each resource/weapon-set combination independently
(e.g. "weapon set 1 / Spirit"), never combine incompatible contexts. Use only
observed or validated facts backed by actual evidence for an automated
comparison; inferred or missing facts are warnings. This is not a measurement
engine: the numeric check cannot independently authenticate an authored
value, and absence of an error does not establish feasibility. The reviewer
must inspect the source, completeness and all unknowns. Keep gameplay prose
and structured facts synchronized; no invented numbers to pass a check.
