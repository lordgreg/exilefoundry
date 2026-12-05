# Window 1 final acceptance and handoff

## A01–A19 acceptance matrix

| ID | Acceptance surface | Status | Evidence / owner |
|---|---|---|---|
| A01 | Historical acceptance definition unavailable in the checked-in review material | **Not assessed** | Do not infer the original criterion from this handoff. Recover the approved definition from the owner/Window 1 issue history before certifying. |
| A02 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A03 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A04 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A05 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A06 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A07 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A08 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A09 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A10 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A11 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A12 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A13 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A14 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A15 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A16 | Historical acceptance definition unavailable | **Not assessed** | Same evidence gap; no inferred pass claim. |
| A17 | PoE 2 node art, frames, clipping radius and hit targets use export proportions | **Passed** | `nodeArtworkSize.test.ts`; representative local official-art review. |
| A18 | Numbered progression focuses the exact node while preserving step and viewport state | **Passed** | `TreeRouteList`, `TreeThumbnail`, and `Poe2TreeThumbnail` tests; browser review. |
| A19 | PoE 2 local official mode uses only canonical export nodes, coordinates and adjacency | **Passed** | Full-node/topology adapter test and pinned-source audit below. Unknown fallback-only nodes remain unpositioned and have no rendered edges. |

This matrix does not reconstruct missing historical A01–A16 wording. Those
items remain unassessed until their approved definitions are recovered. It
records the final A17–A19 verification and does not clear public artwork use or
mark the broader #69, #112, #122 or #135 issues complete.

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
