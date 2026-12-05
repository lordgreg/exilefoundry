# Window 1 final acceptance and handoff

## A01–A19 acceptance matrix

| ID | Acceptance surface | Status | Evidence / owner |
|---|---|---|---|
| A01 | Authentic official passive-tree assets are visible in local development | **PASS** | Arc, Boneshatter and Spark show pinned tree art/backgrounds in local-dev mode. 18 desktop/mobile checkpoint renders had no browser errors. Local cache and license limits remain in force. |
| A02 | Authentic node frames and rounded presentation replace square sprite appearance | **PASS** | Arc/Boneshatter sprite frames and Spark official frame proportions are visible in checkpoint renders; `nodeArtworkSize.test.ts` covers sizes and frames. |
| A03 | Allocated connections are clearly readable | **PASS** | Gold allocated and green newly allocated paths remain distinguishable in all reviewed campaign/maps/endgame views. |
| A04 | Authentic passive-tree group backgrounds render | **PASS** | Pinned group/background art is visible for both games in desktop and mobile captures. |
| A05 | Allocated and unallocated nodes have sufficient contrast | **PASS** | Allocated frames/path colors stand out from subdued inactive nodes in reviewed checkpoints. |
| A06 | Ordered progression entries show corresponding art and numbered allocation overlays | **PASS** | Arc and Boneshatter full-page captures and Spark progression view show numbered route entries; numbered nodes are overlaid on their tree positions. |
| A07 | Zoom and pan are smooth without significant rendering degradation | **PASS** | Browser regression exercised fit, zoom, desktop drag and mobile touch-pan in all 18 renders (3 guides × 3 phases/checkpoints × 2 viewports); all changed the view and completed without console errors or visible stalls. This is a qualitative smoke check, not an FPS guarantee. |
| A08 | Authentic ascendancy portrait, topology, placement, frames and connections; no invented radial layout | **TRANSFERRED** | PoE 1 portrait and topology are from the pinned export. Both games use pinned node IDs/topology rather than an invented radial layout. The permitted PoE 2 export/cache has no authentic Chronomancer portrait; keep the neutral portrait fallback. Track asset/source/rights work under #112/#122; no fabricated portrait was added. |
| A09 | Connections render behind node artwork | **PASS** | Render order places background/static and connection layers before node art, jewel art and hit targets in `src/ui/TreeThumbnail.tsx` and `src/ui/poe2/Poe2TreeThumbnail.tsx`; reviewed paths terminate at node frames rather than crossing their centers. |
| A10 | Active connection thickness is balanced | **PASS** | Shared `TREE_CONNECTION` uses a 2.4 px active core with a 4.25 px casing, trimmed at node boundaries; reviewed paths remain readable without obscuring node art. |
| A11 | Inactive connection thickness is consistent | **PASS** | Both games and ascendancy trees use the shared 1 px inactive connection style in `src/ui/treeConnectionStyle.ts`. |
| A12 | Ascendancy allocation reflects the selected checkpoint, not future allocations | **PASS** | Checkpoint-specific allocation tests pass; Spark campaign, maps handoff and endgame render 4-, 4- and 8-point Chronomancer states respectively, not the final allocation at every step. |
| A13 | Backgrounds and node tooltips render correctly | **PASS** | Backgrounds are present in all captures. Browser hover displayed Arc “Mine Mastery” and Boneshatter “Evasion” node tooltips; Spark’s 4,672 positioned-node groups expose node titles. |
| A14 | Progression icons combine artwork, frame and allocation-number overlay | **PASS** | Full-page Arc/Boneshatter captures and Spark guide show numbered progression entries with node art/frame treatment; route-list tests cover ordering and exact payoff IDs. |
| A15 | Jewel sockets and allocated jewels use appropriate artwork where available | **PASS** | PoE 1 checkpoints render socket markers and checkpoint-bound jewel labels/tooltips (0/2/6 jewels across campaign/maps/endgame samples). Spark has no authored jewel allocation in these sampled checkpoints. No unsupported item sprite is fabricated. |
| A16 | Missing artwork uses honest neutral fallbacks, without broken images/fabricated assets | **PASS** | Spark labels unavailable guide/header art; neutral fallback remains. Browser found no broken `<img>` elements or console errors. Production asset exclusion was verified at `46aeb7b`; local official export is dev-only. |
| A17 | PoE 2 notables and larger passives use balanced, authentic proportions | **PASS** | Pinned export crop sizing is shared by icon, frame, clipping and hit-target radii; `nodeArtworkSize.test.ts` covers representative types. |
| A18 | Clicking a progression entry focuses its corresponding node in both games | **PASS** | Browser focus checks passed for map/endgame entries in Arc, Boneshatter and Spark on desktop/mobile. The selected checkpoint/label and viewBox scale remained unchanged; page scroll only moves as needed to bring the tree into view. |
| A19 | PoE 2 allocated paths use canonical pinned topology; no invented edges/placements | **PASS** | Adapter/runtime audit below: all 5,101 official nodes and 6,013 drawable official adjacency pairs match exactly. Fallback-only IDs are unpositioned and unconnected. |

No renderer defect was found in this acceptance pass. **TRANSFERRED** applies
only to the missing authentic PoE 2 ascendancy portrait; it is not permission
to invent or redistribute art. This review does not close #69, #112, #122 or
#135.

## Desktop/mobile checkpoint review

The local Vite application was inspected at `http://127.0.0.1:5173/` with the
local-only official asset route enabled. Each checkpoint was loaded on
1365×900 desktop and 375×812 mobile. The browser check verified a populated
tree, no horizontal overflow or broken `<img>`, no console/page errors, and
working fit, zoom, drag/touch pan; route focus preserved the selected tree and
scale. Full-page and tree captures remain outside the repository at
`$HOME/.cache/opencode/exilefoundry/visual-review/window1-final-acceptance-2026-12-05/`.

| Guide / phase | Selected checkpoint | Local review URL |
|---|---|---|
| Arc Elementalist — campaign | `leveling-12-28` | `http://127.0.0.1:5173/build.html#build=arc-elementalist&step=leveling-12-28` |
| Arc Elementalist — maps | `maps-white` | `http://127.0.0.1:5173/build.html#build=arc-elementalist&step=maps-white` |
| Arc Elementalist — endgame | `endgame-pinnacle` | `http://127.0.0.1:5173/build.html#build=arc-elementalist&step=endgame-pinnacle` |
| Boneshatter Juggernaut — campaign | `leveling-28-38` | `http://127.0.0.1:5173/build.html#build=boneshatter-juggernaut&step=leveling-28-38` |
| Boneshatter Juggernaut — maps | `maps-yellow` | `http://127.0.0.1:5173/build.html#build=boneshatter-juggernaut&step=maps-yellow` |
| Boneshatter Juggernaut — endgame | `endgame-pinnacle` | `http://127.0.0.1:5173/build.html#build=boneshatter-juggernaut&step=endgame-pinnacle` |
| Spark Chronomancer — campaign | `campaign-level-42` | `http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft&step=campaign-level-42` |
| Spark Chronomancer — maps handoff | `campaign-to-maps-level-66` | `http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft&step=campaign-to-maps-level-66` |
| Spark Chronomancer — endgame | `endgame-level-90` | `http://127.0.0.1:5173/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft&step=endgame-level-90` |

## A19 topology audit

### Source pins and outcome

- Official export: PoE 2 `0.5.0`, commit
  `8d9b16743be1a43faa3cb150673a2335e66335a2`, `data.json` SHA-256
  `2b2ea598d492bdb02af7afcf4e897988440da6f55692199f42d5615b22c6386e`.
- PoB2 fallback: v0.23.1, commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`, tree blob
  `61655e3c4c1753f057e0cdfdfc1dfa75e75a7a3c`.
- The official export contains 5,101 positioned skill IDs. Of these, 4,672
  belong to the main tree and 429 to ascendancies. The PoB fallback contains
  4,914 nodes.
- The previous adapter used official coordinates for overlapping IDs and
  official `out` adjacency for common nodes, but omitted 238 official-only
  nodes and retained PoB edges touching nodes absent from the export. It
  therefore did not represent the complete official graph.
- The adapter now constructs its positioned node set and edge set from the
  official export. It does not merge topology by node name. Fallback-only IDs
  are retained only as unpositioned records, so authored IDs remain diagnosable
  without drawing unsupported positions or connections.
- A runtime audit of the actual adapter output found all 5,101 official nodes
  positioned and all 6,013 non-self official adjacency pairs present, with no
  extra edge. The export contains one self-loop (`35653–35653`); the renderer
  drops that degenerate zero-length line. The resolved adapter and official
  edge sets therefore match after excluding that non-drawable self-loop.

### Eight reported edge mismatches

Each pair below exists as a PoB fallback edge, but the official export does not
declare the pair adjacent. “Official neighbors” are the exported `out` IDs for
the two endpoints. None of the 16 endpoint IDs appears in any Spark checkpoint;
there is no Window 2 allocation correction to make for these pairs.

| Fallback edge | Official neighbors of endpoint A | Official neighbors of endpoint B | Finding |
|---|---|---|---|
| `10398–26682` | `3472` | `46819, 56640` | Pinned-source topology divergence; not rendered in official mode. |
| `24087–33639` | `13882` | `8782` | Topology divergence; the official name for `33639` also differs from the PoB snapshot. No name-based remap is applied. |
| `25594–38732` | `34030` | `17107` | Pinned-source topology divergence; not rendered in official mode. |
| `25890–59093` | `54378` | `14110, 5088, 53444, 4621` | Pinned-source topology divergence; not rendered in official mode. |
| `26863–58198` | `25890` | *(none)* | Pinned-source topology divergence; not rendered in official mode. |
| `3091–8782` | `24087` | `13882` | Topology and node-label divergence; not rendered or reconciled by name. |
| `3472–46819` | `26682` | `8616, 13909` | Pinned-source topology divergence; not rendered in official mode. |
| `3472–56640` | `26682` | `10398` | Pinned-source topology divergence; not rendered in official mode. |

The disagreements originate in the two pinned topology snapshots, not in line
clipping or allocation rendering. The exact-ID Spark checkpoints do not use
these IDs. The local official renderer now uses official adjacency; neutral
production continues to use the independently pinned PoB2 fallback tree.

### Fallback-only endpoints

The following 51 IDs are present in the PoB fallback but absent from the
official export's `skill` IDs. Forty-two of them occur as endpoints in 44
fallback edges; nine have no such incident edge. All 51 are unpositioned in
official mode and none occurs in Spark's authored `expectedNodeIds` at any
checkpoint.

```text
240, 290, 1040, 2617, 4833, 6554, 8553, 9884, 12099, 13326, 13693,
14122, 14265, 14310, 17044, 18593, 19936, 20390, 21560, 23907, 24721,
30100, 30663, 32340, 33292, 33852, 34331, 35387, 37113, 37415, 37619,
38696, 38813, 39476, 43303, 43471, 44191, 44405, 45377, 47080, 47387,
47469, 50177, 50498, 51328, 52669, 54868, 55188, 57928, 60878, 63482
```

The 44 omitted edges are:

```text
1040-19936, 1040-21568, 1200-2617, 12099-44191, 12099-4833,
13326-2617, 13326-55188, 13693-34331, 13693-8553, 14265-54868,
14310-32340, 14310-45377, 17044-23907, 17044-60878, 18593-47080,
18593-47387, 19936-290, 21560-44405, 21560-46819, 23382-9884,
23907-6554, 24721-32340, 28982-37113, 290-37619, 30100-30233,
30100-38813, 3251-33292, 33292-57928, 33852-4833, 34331-37619,
35387-49512, 35387-6554, 37113-47080, 37415-51328, 37415-8553,
38696-54868, 38696-9884, 43303-50498, 43303-57928, 44191-50104,
44405-60878, 45377-61403, 49938-51328, 52669-55188
```

These are source-version deltas, not evidence that Spark authored an illegal
allocation. Do not copy their PoB edges into the official graph or match them
to another official node by name.

## Renderer contract for Window 2

The renderer consumes exact checkpoint evidence and never derives current
allocations from the final planned tree. The v3 contracts below are in draft
PR #269 (`feat/build-generation-v3-267`); consume them after that contract is
integrated. Do not duplicate its schema in Window 1.

### Integration instructions

1. Keep guide step IDs stable and use the exact ID to bind each complete tree,
   allocation delta, ascendancy checkpoint, and jewel binding. Do not infer the
   selected state from the guide's final tree, step order, character level, or
   equipment at another checkpoint.
2. Resolve ordinary allocations and topology by canonical game-specific node
   ID. Window 1 owns geometry, adjacency, art and presentation; Window 2 owns
   authored IDs, measured checkpoint evidence and legal spend/refund order.
   Never remap a missing ID by name or join edges from two tree snapshots.
3. For PoE 1, use the compiled `BuildTree.allocations[stepId]` ordering and
   `measurements[stepId].tree.nodes` as the complete measured ordinary tree.
   Use `ascendancyAllocations[stepId]` / `ascendancyNodeIds` for only the
   checkpoint's allocated ascendancy nodes. Pass the same measurement's exact
   `TreeJewel.node` socket binding and matching gear item to the jewel layer.
4. For PoE 2, use `evidence.checkpoints[].allocatedNodeIds` for the complete
   ordinary allocation and preserve `weaponSetAssignments`. Expose the
   verification report's `allocationDelta` in the renderer-facing artifact
   before rendering ordered additions/refunds; do not reconstruct an order
   from sorted IDs or infer it from topology.
5. Render PoE 2 ascendancy from
   `ascendancyAllocation.checkpoints[].allocatedNodeIds` for the selected
   checkpoint. Use `orderedNodeIds` only for progression order and retain
   `awardAvailability: 'unknown'` as unknown; do not award points from level.
6. If a node ID is absent from the pinned tree, keep the allocation visible as
   an explicit unresolved/unpositioned record and report the exact step ID and
   node ID to Window 2. Do not draw fallback topology for it.
7. PoE 2 has no checkpoint-specific jewel socket-to-item binding in the current
   contract. Window 2 must add that evidence before a jewel is represented as
   allocated at a checkpoint. Do not infer it from the final gear list.
8. Keep asset resolution behind the local-development opt-in. Production must
   continue using neutral fallbacks and must not bundle the external official
   cache. Public use remains subject to #112/#122 rights review.

This acceptance pass found no Spark allocation ID absent from the pinned
official tree and no renderer-induced allocation change in the reviewed Arc,
Boneshatter or Spark checkpoints. No authored build data was edited. Any
future data discrepancy should be transferred with the exact guide ID,
checkpoint ID and node ID(s); do not change renderer topology to compensate.

### PoE 1 ordinary tree, refunds, ascendancy and jewels

```ts
interface TreeAllocationDelta {
  retainedNodeIds: number[];
  addedNodeIds: number[];
  allocationOrder: number[];
  refundedNodeIds: number[];
  refundOrder: number[];
}

interface TreePoint {
  id: number;
  x: number;
  y: number;
  notable: boolean;
  name: string;
}

interface TreeJewel {
  node: number; // exact socket node ID
  label: string;
  base: string;
}

BuildTree.allocations?: Record<string, TreeAllocationDelta>; // stable step ID
BuildTree.ascendancyAllocations?: Record<string, number[]>; // exact current path
CheckpointMeasurement.tree?: {
  nodes: TreePoint[];
  edges: [number, number][];
  notables: string[];
  start?: number;
  jewels?: TreeJewel[]; // exact socket-to-jewel binding for this checkpoint
};
CheckpointMeasurement.ascendancyNodeIds?: number[];
```

`measurements[stepId].tree.nodes` is the complete ordinary allocation for that
measurement. `tree.jewels` binds each required jewel to that checkpoint's
socket; its matching item remains in that same measurement's gear. The ordered
delta's set arrays are not spend order: use `allocationOrder` and
`refundOrder`. `ascendancyAllocations[stepId]` is current allocation; the
planned `ascendancyOrder` is not current-state evidence.

### PoE 2 ordinary tree and ascendancy

- Use `evidence.checkpoints[].allocatedNodeIds` as the complete measured
  checkpoint allocation. Use `weaponSetAssignments` for weapon-set marks and
  `id` to bind it to a stable step/checkpoint.
- The PoB2 verification report's `checkpoints[].allocationDelta` has the same
  five fields as `TreeAllocationDelta`; its `allocationOrder` and `refundOrder`
  are the legal ordered changes. `allocationDelta` is report evidence; do not
  silently assume it exists in the catalogue artifact until Window 2 exposes
  it there.
- The ascendancy contract is:

```ts
interface Poe2AscendancyAllocationCheckpoint {
  id: string;
  pointCount: number;
  allocatedNodeIds: readonly string[];
  awardAvailability: 'established' | 'unknown';
}

interface Poe2AscendancyAllocationContract {
  version: 1;
  ascendancy: string | null;
  orderedNodeIds: readonly string[];
  checkpoints: readonly Poe2AscendancyAllocationCheckpoint[];
}
```

`orderedNodeIds` is Window 2's authored spending order; each checkpoint's
`allocatedNodeIds` is its exact current allocation. Resolve IDs against the
pinned tree topology in Window 1. Never infer trial awards from character level.

### Jewel handoff gap

PoE 1 has the exact `TreeJewel` socket binding above. The current PoE 2
checkpoint evidence has allocated node IDs and equipment names, but no
checkpoint-specific jewel socket-to-item binding. Window 2 owns adding that
evidence if PoE 2 guides need jewel progression; Window 1 must not infer a
socket binding from the final equipment list.

## Completed renderer scope vs. tracked limits

- **Completed:** both game adapters, local official node art/frames/backgrounds,
  allocation-state rendering, connection layers, ascendancy visuals/tooltips,
  progression icons and exact-node focus, zoom/pan/fit/all, neutral production
  fallback and mobile/keyboard interaction.
- **Transferred to Window 2:** emit and verify complete per-step allocation
  deltas, checkpoint-bound ascendancy evidence, and exact checkpoint jewel
  bindings where applicable. No Spark allocation defect was found in the A19
  audit; no authored allocation was changed.
- **Tracked separately under #112/#122:** item, gem/support, currency and
  standalone class/portrait artwork is absent from the permitted exports.
  Public hosting/display/redistribution and conversion remain outside the
  approved local-only use. These rights and missing asset categories do not
  block acceptance of the local passive-tree renderer; keep neutral fallbacks.
