# PoE 2 game-data source feasibility

Status: Phase 0 research plus the 2026-12-01 owner readiness decisions.
See the [registry review](registry.md) for the development extraction workflow.
This is a technical/source-rights assessment, not legal advice.

## Decision

- **RePoE's separately published PoE 2 dataset is the selected technical
  source for filter data**, not the PoE 1 root export. Its pinned
  snapshot has item classes, bases, player classes, gems and tags, with a
  reported game/export version and reproducible file hashes. On 2026-12-01 the
  owner accepted the residual risk of using it for a minimal derived registry;
  that is a risk acceptance, not legal clearance or GGG approval.
- The rights finding is **unresolved rights, not an observed lack of upstream
  activity**: the pinned PoE 2 repository has recent commits, but no separate
  data license/grant. RePoE's source documentation identifies GGG as owner of
  game data and conditions use/publication on GGG's terms. A tool-code license
  does not license the data.
- **Do not use the PoE 1 root dataset as a PoE 2 fallback.** The RePoE website
  explicitly distinguishes its PoE 1 root export from the separately
  generated PoE 2 export. Keep the two game namespaces independent.
- The A03 conditions, not this report, gate production extraction/publication
  in **#57 and its dependents**. They do not block independent Phase 1
  architecture work in **#52–#56** or synthetic fixture work. This report does
  not implement that work or ingest data.
- No GGG API calls, game builds scraping, ingestion, or Phase 1 extractor work
  was performed.

### Owner risk acceptance (2026-12-01)

Recorded in [#91](https://github.com/lordgreg/exilefoundry/issues/91) A03. The
legal finding above is unchanged. The decision is to accept residual risk under
these conditions:

- Pin `repoe-fork/poe2` at `4eb0262760c83dde068921479bfa689bb9d576cd` /
  export `0.5.5.10`.
- Publish only the minimal derived registry needed to emit filters: reviewed,
  client-validated base names, class names and tags actually used.
- Do not vendor or publish raw RePoE/GGG tables, or expose a general data API.
- Keep RePoE attribution and the GGG non-affiliation disclaimer.
- Keep production publication off until target-build validation and the
  remaining #91 conditions are met.
- Keep a removal path: if GGG objects, remove the data and affected filters.

The target validation reference is Steam build `26744644` (client tag `0.5.5h`,
engine revision `329201`), paired with RePoE export `0.5.5.10`. The pairing is
not a proven release equivalence.

## Scope and terminology

“Character class” means the playable character archetype (for example,
Marauder); “item class” means a category assigned to an item (for example,
flask or weapon). They are separate source tables and namespaces. “Base item”
means an individual base type, not a unique-item name.

The `.filter` language's `Class`/`BaseType` acceptance is a separate concern
from whether a source row is released, droppable, or useful in a filter. Do not
remove rows from the maintenance catalog solely because they appear
non-droppable, hidden, unreleased, or internal. Preserve source identifiers,
class/tag relationships, and release metadata; derive a separate,
evidence-backed filter-condition registry only after testing what the client
accepts. Neither source-table presence nor a localized display name proves
that a string is accepted by the filter language.

## Candidate comparison

| Candidate | Coverage observed | Version, completeness and freshness evidence | Rights and suitability |
|---|---|---|---|
| [GGG developer data exports](https://www.pathofexile.com/developer/docs/data) and [file formats](https://www.pathofexile.com/developer/docs/game) | Official data exports page says GGG does not officially provide in-game data outside supported APIs, except PoE 2 passive trees. The listed PoE 2 export is [`grindinggear/poe2-skilltree-export`](https://github.com/grindinggear/poe2-skilltree-export/tree/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36); it does not supply item classes, bases, gems, or tags. File-format docs describe filters and the PoE 2 build planner, not those catalogs. | No official snapshot of the requested catalogs exists to count or compare. This means official target-catalog coverage is unavailable, not that those game categories have zero entries. | Best authority for what GGG publishes. No redistribution grant for the missing categories was located. Do not query undocumented endpoints or infer permission from public availability. |
| [RePoE PoE 2 export](https://repoe-fork.github.io/poe2/) from [`repoe-fork/poe2`](https://github.com/repoe-fork/poe2/tree/4eb0262760c83dde068921479bfa689bb9d576cd) | The immutable snapshot contains all six target tables: `base_items`, `item_classes`, `characters`, `skill_gems`, `gem_tags`, and `tags`. Detailed row counts and hashes are below. The RePoE site README at pinned `repoe-fork/repoe-fork.github.io` commit `ec2ce829d57ce019bf0a8eb259df1c76909f7dc9` links `/poe2` to this separate export, and `/pob-data/poe2` to the separate PoB export. | `exported-version.txt` and `version.txt` both say `0.5.5.10`; the generated page title also reports “PoE2 version 0.5.5.10.” The data-repo commit is `4eb0262760c83dde068921479bfa689bb9d576cd`, dated 2026-11-29, two days before this report. This is a specific export/game version and observed repository update recency, **not** a measured lag from the latest live GGG patch. No independent official release equivalence was established. | The pinned PoE 2 data repo has no separate license file or data-use grant. RePoE's source README says GGG owns the contents of data files; its MIT `LICENSE.md` explicitly conditions use/publication of generated data on GGG's terms. Attribution is not permission. Selected technical source under the 2026-12-01 owner risk acceptance above; not legal clearance or GGG approval. |
| [RePoE PoB data export](https://repoe-fork.github.io/pob-data/poe2/) from [`repoe-fork/pob-data`](https://github.com/repoe-fork/pob-data/tree/023a09fa89919a71dde93fd55cb1df8cd5982061) | Separate PoB-derived dataset. Pinned sample has 966 `Gems.json` rows, 347 body bases, and 16 wand bases. It is not the same schema or full base/tag registry: `Bases` is split by equipment category, and the sample does not provide RePoE's complete item-class/tag tables. | Repo commit `023a09fa89919a71dde93fd55cb1df8cd5982061` is dated 2026-11-26. The published index at research time identified “Path of Building PoE 2 v0.23.1”; that is a PoB data/export version, not a GGG game patch. The five-day repository age is not a measured game-data lag. | Export repo has no explicit license in the pinned tree. Its source is PoB code/data; rights in PoB code and GGG-derived game content remain distinct. Useful as a secondary comparison, not the primary filter registry or permission evidence. |
| [LocalIdentity/poe2-data](https://github.com/LocalIdentity/poe2-data/tree/6a49dbd72e745d338958525c4c570b4891719c72) | Older converted dump has similarly named base/item-class/character/gem/tag files. Its one-time structural sample is superseded by the larger, versioned RePoE PoE 2 sample above. | Pinned commit date is 2025-01-21. The commit subject is `0.1.1`; there are no repository tags, version files, or game patch/build identifier in the pinned tree. README only credits `poe2-datconverter`. Thus `0.1.1` is a commit message, **not** verified converter version or game version. Its 679-day repository age is not measured game-data lag. | No license file or data-use grant was present in the pinned repository tree. The README disclaimer is not a license. Keep only as historical comparison; no need to make it a competing preferred source. |

### RePoE PoE 2 snapshot probe

The companion script
[`data-source-probes/measure-community-snapshot.py`](./data-source-probes/measure-community-snapshot.py)
fetches pinned raw files, verifies their SHA-256, parses counts, and discards
the responses. It includes a small secondary PoB sample. Run with Python 3:

```sh
python3 docs/poe2/data-source-probes/measure-community-snapshot.py
```

Pinned source revisions:

- RePoE website mapping: `repoe-fork/repoe-fork.github.io`
  `ec2ce829d57ce019bf0a8eb259df1c76909f7dc9`.
- RePoE PoE 2 data: `repoe-fork/poe2`
  `4eb0262760c83dde068921479bfa689bb9d576cd`.
- PoB comparison: `repoe-fork/pob-data`
  `023a09fa89919a71dde93fd55cb1df8cd5982061`.

Observed PoE 2 counts and byte hashes from the pinned RePoE dataset:

| File | Rows | SHA-256 |
|---|---:|---|
| `data/base_items.json` | 5,496 | `da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8` |
| `data/item_classes.json` | 118 | `c235f54b1801a84bc03c121072d2003615b8efd40be423cf498c9b6965d35d60` |
| `data/characters.json` | 12 | `a10fc5bc7b3da0a5644ad5a1ca76b4189065977aec3fdc202617392d0ad8cc3f` |
| `data/skill_gems.json` | 1,191 | `48b1c8fc2650d44ff73e58c85beb932fec72b71666fc63e1e90797257b740ca2` |
| `data/gem_tags.json` | 67 | `ff8bef428b8b46540f94500954adb6952ec28b470dc12595d3c4ebaa420fccb6` |
| `data/tags.json` | 1,339 | `d80ec3e84684f20f02cdf3429a23957580f68064ed90d528c8a254ad143c3cc1` |

The base sample has 5,075 named and 421 unnamed rows; all 5,496 have an item
class, tags, and `release_state`. That field divides into 5,482 `released`, 2
`legacy`, 9 `unique_only`, and 3 `unreleased`. The export has 91 distinct
item-class references among bases; the separate item-class table has 118 rows,
93 named. The distinct character table has 12 named rows. All 1,191 gem links
refer to 1,191 distinct base IDs present in `base_items`. `tags` and
`gem_tags` are distinct tables (1,339 and 67 rows respectively).

These are reproducible structural counts, not proof that all names are
accepted in filters, that the snapshot is exhaustive for every purpose, or
that `release_state` is equivalent to droppability. Preserve the source
namespace and metadata. No official target-catalog export exists for a
row-by-row completeness ratio.

The PoB sample is deliberately secondary: pinned `Gems.json` has 966 rows
(SHA-256 `c799158c80a12d831fcf9361cb7b8546bbc77a6016ad93079137fe5d893bfd9d`);
`Bases/body.json` has 347 rows
(`27e61c541a0699a8ae9638df73dd2006efd7add56429622e4bfb205cc49be58e`), and
`Bases/wand.json` has 16 rows
(`9f0e42bb6e5b3edfecd0656ebb050fc1f781197f89198f3900064bda4862a985`). These
category files cannot be compared one-to-one with RePoE's all-bases table.

The pinned RePoE `exported-version.txt`, `version.txt`, and `schema.txt` hashes
are respectively
`c8f922560a533da099d93a29278d504f3506c95d3542272b9f2e4995b325bc52`,
`d21be6e6207c603205f6f051ea09fab9cb984dda9b155b835d9a00e85b5aea00`, and
`40bdcf3ad982c03c2b0ba8ff0b8d17b13974949ef96dcd3672fabf2d85895d54`.
The website README mapping hash is
`e9a40b0e63992add9919fe6c8a272245e4a72898c53016ffd13b48ba225a94bd`.
These immutable revisions/content hashes make the sample reproducible. The
access date, commit date, export version, and any future independently
verified live patch version must remain separate facts.

## Recommendation by purpose

1. **Technical filter-data candidate:** use the separately versioned RePoE PoE
   2 export as the first source to evaluate. Pin the exact repo commit and
   hashes per generated snapshot. Compare its release/build version to the
   intended game client and run filter-language validation before production.
2. **Secondary cross-check:** use PoB PoE 2 data only where its distinct
   purpose/schema is useful; do not treat it as a complete substitute for
   RePoE or as licensing evidence.
3. **Authority and publication rights:** GGG's public docs remain authoritative
   for official exports and terms. RePoE is technically promising but
   publication remains conditional until the intended derived data/use is
   cleared under applicable terms. The extractor/software license and rights
   to game-derived data are separate.
4. **Maintenance and filter registry:** preserve item classes, character
   classes, base IDs, names, tags, and release metadata in separate
   namespaces. Determine filter-condition validity through the actual
   PoE 2 filter/client contract. Do not automatically delete rows solely for
   being non-droppable or hidden; do not emit unsupported names/conditions.
5. **Fallback:** never fill a PoE 2 gap from PoE 1 RePoE. An unverified or
   unavailable PoE 2 entry remains unavailable until reviewed.

## Research boundaries and limitations

- Official GGG developer pages were read manually on 2026-12-01. No GGG API
  requests were made. No build/profile pages were scraped.
- GitHub metadata and raw community files were read at immutable revisions;
  no game dataset was added to the repository. The probe verifies hashes,
  counts in memory, and writes no downloaded data.
- The active RePoE PoE 2 snapshot and the old LocalIdentity snapshot are
  different from a rights grant. Recent upstream commits do not resolve
  publication rights; the absence of an explicit data license is not evidence
  that no source changes occurred.
- This is not a legal opinion, exhaustive format audit, in-game filter
  validation, or Phase 1 extractor. Follow-up before #57 production
  extraction/publication: verify target client/build compatibility, establish
  the allowed use of the exact derived data, and validate every emitted
  filter condition against the client.

## Data needed for a complete first guide

The committed PoE 2 datasets are sufficient for compiling and measuring a
candidate, but not for substantiating a complete player-facing guide. Keep the
game-data pin at **0.5.0** and the oracle at **PoB2 v0.23.1**; the RePoE export
version is **0.5.5.10** and is not evidence that it is equivalent to game
version 0.5.0.

| Guide fact still needed | Existing data and its limit | Evidence needed before a production guide |
|---|---|---|
| Skill/support gem availability and when a character can equip/acquire them | Pinned PoB2 `src/Data/Gems.lua` provides gem definitions and attribute requirements for the oracle. RePoE's pinned `skill_gems` table (export 0.5.5.10) is not compiled into the project registry. Neither source establishes quest/vendor availability. | Verify each checkpoint's gem and support acquisition against official GGG material where available, then the [PoE 2 Wiki](https://www.poe2wiki.net/) when official material does not cover it. Record the page/source revision or access date and game version in guide evidence. |
| Campaign quest rewards, passive/weapon-set points, ascendancy-trial completion and respec costs | The tree and PoB2 report validate allocations and modeled point totals. They do not prove which quests/trials grant them or that the authored transition is attainable. | Source the campaign and trial reward/requirement facts from GGG first, then the wiki; record the exact quest/trial, reward and version for each progression transition. |
| Gear availability, base level and attainable modifier assumptions at each checkpoint | The reviewed filter registry and RePoE base-item maintenance extract are for filter names/metadata. PoB2 can measure supplied items but does not prove that those items or rolls are attainable. | Cite official item/crafting information where published; otherwise use the wiki for base requirements and modifier/crafting facts. Keep trade price claims out unless separately supported by the scoped poe.ninja economy data. |
| First-guide visual assets | No PoE 2 guide asset dataset is currently maintained. Tree geometry is generated from the pinned PoB2 tree; it is not a permitted image/asset source. | Use only source-specific permitted assets under #112, retaining attribution/license/provenance. Do not fetch or extract game resources as a substitute. |

These are content/evidence gaps, not a request for a universal game database.
Do not fill them from PoE 1 datasets, infer acquisition from PoB, or turn
RePoE's release metadata into a droppability claim. A guide can remain a draft
until its required facts have source-specific evidence.

## Maintenance

- `refresh-economy.yml` (04:23 UTC, `workflow_dispatch`) refreshes the PoE 1 and
  PoE 2 poe.ninja economy tiers independently; there is no separate PoE 2
  economy workflow. Its PoE 2 leg covers only the configured poe.ninja currency
  economy, skips if `POE2_LEAGUE` is unset, writes only
  `src/generated/poe2/economy.json`, validates before atomic replacement, and
  proposes changes through its rolling `automation/refresh-economy` PR against
  `develop`.
- `validate-poe2-builds.yml` runs weekly and on manual dispatch. It rechecks the
  pinned PoB2 runtime, RePoE-derived development registry and maintenance
  extract, PoE 2 patch facts and tree geometry, draft measurement/round-trip,
  and production-vs-draft lifecycle. It is validation-only: it does not
  silently update a pin or publish artifacts. A deliberate game patch update
  requires reviewed contract/source changes and a manual dispatch against that
  exact pin.
- The existing weekly `validate-assets.yml` checks synthetic asset permission
  and validation behavior. It does not retrieve PoE 2 assets; permitted source
  inventories and UI belong to #112/#122.

All game-derived inputs remain under their game's namespace. The extractor
output is checked in the workflow scratch directory; the generated production
catalogue and existing good snapshots are not replaced by a failed source
request or validation.
