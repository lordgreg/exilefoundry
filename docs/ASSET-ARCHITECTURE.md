# Asset Architecture — Categories, Game Separation, and Rendering

## Scope and status

This document records the asset-related implementation at the pinned snapshot
`91c59456f9bb51e657a129af86a463a7f1e3d949` (the base of this architecture
draft) and proposes a direction for a future multi-game asset catalog. Sections
that describe existing behavior refer to that snapshot, not automatically to
current master. The current-master state is called out separately below.
Proposed architecture is not a description of shipped code and does not assert
that work from another issue or branch has merged. This remains partial work
for issue #113; it does not implement the proposed catalog or close the
architecture questions. It makes no permissions determination; consult
`docs/ASSET-LICENSING.md` for the source- and use-specific review. A missing
written permission is not by itself proof that a use is prohibited where an
applicable license already authorizes that use. Conversely, implementation or
public availability is not evidence of permission.

At the pinned snapshot, ExileFoundry shipped verified Path of Exile 1 (PoE 1)
guides and loot filters, and PoE 2 support was local beta work. **Current
master** at `a2bec86f1638c9e8e2c1dac9c79f5ce48df19500` also exposes a public
PoE 2 build catalogue/status page (`poe2-builds.html`). PoE 2 candidate
generation and development tooling remain local; the public catalogue/status
does not mean those tools or all candidate data are published. Data is bundled
at build time; browser runtime network calls are not part of the architecture.
See `docs/ASSET-LICENSING.md` for source- and use-specific rights decisions and
any remaining gates. Apply those decisions without converting missing evidence
into a blanket prohibition or treating implementation as a grant.

## 1. Proposed asset catalog

The catalog is a future organizational model, not an existing implemented
registry. Category IDs are shared semantic names; an asset record belongs to
one game and must have a game-qualified canonical identity. For example,
`(poe1, passive-tree/node/123)` and `(poe2, passive-tree/node/123)` are distinct
identities even if the numeric IDs happen to match. Do not compare numeric
asset IDs across games.

| Stable category ID | Scope |
|---|---|
| `skills-gems` | Skills, skill gems, support gems, and their game-specific data |
| `equipment` | Equipment bases, item classes, and equipment artwork/data |
| `classes-ascendancies` | Character classes and ascendancies |
| `currency-crafting` | Currency, crafting materials, and crafting data |
| `maps-endgame` | Maps, encounters, and other endgame assets/data |
| `passive-tree-artwork` | Passive-tree visual artwork |
| `passive-tree-geometry` | Passive-tree nodes, edges, and coordinates |

These IDs express intended semantic scope only. They do not imply that the
repository has a catalog or permission to use any corresponding asset. A future
record should include its game, category ID, canonical game-qualified ID,
source and immutable source revision, supported game patch/version range,
transformation version, and provenance. Storage paths and schemas remain
undecided. Category IDs should remain stable once adopted, while each game's
records, patch compatibility, and provenance remain separate.

At the pinned snapshot, the inventory is deliberately narrow: the implemented
asset-like inputs in scope here are passive-tree geometry for both games. This
document does not claim that a catalog for the other listed categories exists
at that snapshot or on current master. New categories can be added without
reusing IDs or records across games.

## 2. Existing implementation and game boundaries

**Existing at the pinned snapshot:** PoE 1 and PoE 2 each have passive-tree
geometry and a game-specific thumbnail renderer.
`src/ui/TreeThumbnail.tsx` defines `GeometryNode` and `Geometry` locally;
`src/ui/poe2/Poe2TreeThumbnail.tsx` defines separate `TreeNodeGeometry` and
`TreeGeometry` interfaces locally. `src/core/builds/types.ts` does not define a
shared geometry interface. The framework-free core contains tree-related
domain types and route/planning logic, but that is not a shared geometry
catalog.

`src/generated/tree-geometry.json` is the committed PoE 1 geometry input;
`scripts/builds/pob/geometry.lua` can produce it from a pinned local PoB
checkout. PoE 2 has a separate committed `src/generated/poe2/tree-geometry.json`.
`scripts/poe2/tree/geometry.mjs` generates it from the pinned local PoB2 tree
source described by `scripts/poe2/tree/contract.json`; it validates that source,
computes positioned coordinates, bounds, edges and records unpositioned nodes.
These are passive-tree geometry inputs, not approved artwork or a general
asset registry.

**Separate proposed work:** a unified asset catalog remains unimplemented on
this base. Keep any future catalog records game-scoped; no renderer or consumer
should use another game's data as a fallback, even if IDs or shapes happen to
match. The two current renderers have separate local interfaces and data files.

The geometry/renderer implementation does not establish source rights or
approval to acquire, cache, display, or deploy tree assets. Source-specific
permissions and unresolved use-specific gates are tracked in
`docs/ASSET-LICENSING.md`; absence of separate written permission alone is not
a finding that every use is prohibited.

## 3. Existing geometry compatibility behavior

The PoE 1 pipeline reads the geometry version and compares it with the desired
tree version in `scripts/builds/pipeline.mjs`; it throws on a mismatch during
planning. `scripts/builds/compile-builds.mjs` attempts to read the geometry and
uses `null` if it cannot. Its generator writes sorted nodes and edges.

For PoE 2, `scripts/poe2/tree/validate.mjs` validates a local source file
offline: it normalizes the supported PoB tree shape, checks the pinned Git blob
SHA-1 when configured, expected class/node/root-edge counts, edge endpoints and
duplicates, class start nodes, and root connectivity. Its allocation validator
checks known unique node IDs, connectivity to the selected class start through
allocated nodes, and ascendancy membership. It explicitly does not validate
point budgets, respecs, weapon sets, progression, or optimality, and does not
call the PoB2 oracle. `geometry.mjs` uses this source-file validation before
writing the generated geometry. These checks are specific to this passive-tree
input and topology; they do not constitute an asset catalog or general
asset-versioning/patch-facts guarantee.

## 4. Source selection (proposed)

Source selection must be performed independently for each game and category.
There is no global priority ranking across games. For reproducibility, a future
source record should identify the game, category, source and immutable source
revision (or equivalent snapshot), transformation/version, and output
location. Selection and conflict resolution must be explicit per game and
category; do not describe generated output as an “override” without stating
which input it replaces and under what rule.

This is a proposed contract, not an existing source registry. Suggested
selection rule: choose and pin a source independently for each game and
category; document priority among eligible sources and the conditions for
switching; use a same-game fallback only when it is explicitly compatible and
its own source/use review permits that use. If no eligible compatible source
exists, fail or omit the category with a clear notice rather than borrowing
another game's data. Source priority never overrides a source's applicable
license or other use-specific gate. Synthetic fixtures remain test/tooling
inputs, not substitutes for production provenance.

## 5. Passive-tree thumbnail behavior

### Existing PoE 1 behavior

`src/ui/TreeThumbnail.tsx` lazily imports `src/generated/tree-geometry.json`
through a cached promise. Until both geometry and the initial view are set, it
renders “Loading the tree…”. On successful resolution, it renders the passive
tree with zoom, pan, node tooltips, and route/jewel overlays. The component has
no explicit import-error state.

The component renders the PoE 1 node and edge geometry in SVG. It computes
node bounds for the view and uses local constants for display and hit-target
sizes. It does not consume a shared `Geometry` type from `src/core`.

### Existing PoE 2 behavior

`src/ui/poe2/Poe2TreeThumbnail.tsx` lazily imports the separate generated PoE 2
geometry through a cached promise. While loading, it shows “Loading passive
tree…”. If the import rejects, it shows “Tree visualization unavailable” and
the allocation node IDs. When geometry loads, it renders positioned nodes and
connections in SVG, highlights allocated IDs, exposes node names/stats in
titles, lists allocated nodes without coordinates, and provides the full
allocation IDs. The displayed caption identifies coordinates and connections
as coming from the pinned PoB2 tree. This renderer is not shared with the PoE 1
thumbnail and is not a rendering of approved artwork.

### Proposed future work

A unified game-qualified catalog and shared renderer/interface remain
proposals. A future shared interface may describe common geometry operations,
but game-specific IDs, data, patch compatibility, and source provenance must
remain distinct. Its schema and validation are open design decisions; neither
game's existing geometry is evidence that such a catalog exists or that a
particular use is permitted.

## 6. Offline validation report (partial, #119)

`src/core/assets/report.ts` adds a pure validation-manifest API. Callers must
explicitly supply game/patch/category buckets, references, supported formats,
optional bytes/digest, and passive-node mappings. IDs are always looked up
inside their declared game, so identical IDs in PoE 1 and PoE 2 stay distinct.
The report sorts coverage and findings; declared empty buckets appear with
zero counts. No category or patch is inferred from an asset ID.

Critical findings (and the only findings that make `reportHasCriticalFindings`
true) are invalid/unknown and cross-game entities, duplicate/dangling
references, invalid variants, unsupported formats, malformed or mismatched
supplied SHA-256, unverifiable supplied bytes, unresolved/denied required
operations, registry validation errors, and invalid supplied passive-node
mappings. Per-operation allowed, denied, and unresolved decisions (including
evidence references) are included in deterministic report data. Missing artwork
for a known valid entity is noncritical. Permission decisions use
`decideOperations`; license text does not grant permission. The default policy
is empty. Digest computation is injected; core does not read files or access
the network.

`npm run assets:report:synthetic` is a deterministic offline CLI fixture and
does not touch game data or acquire assets. This is partial infrastructure only:
it is not a production registry audit, does not discover files or validate
real catalogs, does not establish rights, and does not complete #119 or epic
#111. Production asset acquisition/publication remains gated by licensing
review and approval.

## 7. Open questions

| Question | Status / next step |
|---|---|
| What catalog schema and storage layout should represent game-qualified asset identities? | Proposed here; choose when implementation scope is approved. |
| Which sources, source priorities, patch ranges, and use-specific permissions support each category for each game? | Proposed source records should capture these separately; consult `docs/ASSET-LICENSING.md` for the current review and unresolved gates. |
| Should geometry interfaces become shared, and what validation should enforce them? | Unresolved; PoE 1 and PoE 2 interfaces remain local to their renderers. |
| What generation/version checks and tests should a unified geometry/catalog contract require? | Unresolved; the PoE 2 passive-tree source has its own pinned contract and validation, not general asset versioning. |
| What catalog schema and provenance are appropriate for tree data or artwork? | Unresolved; implementation does not establish permission. Evaluate each source and intended use under its applicable terms. |
| What is the remaining medium finding from issue #112, and does it affect catalog design? | Issue #112 remains in progress; track its finding and any use-specific gate there. This provisional architecture does not resolve or supersede it. |

---

This architecture does not grant permission to acquire or deploy assets, nor
does it establish a blanket prohibition based only on missing written evidence.
ExileFoundry is not affiliated with or endorsed by Grinding Gear Games.
