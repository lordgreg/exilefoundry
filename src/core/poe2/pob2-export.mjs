import { buildXml } from './pob2-serializer.mjs';
import metadata from '../../generated/poe2/pob2-metadata.json' with { type: 'json' };
import knownDifferences from '../../generated/poe2/pob2-known-import-differences.json' with { type: 'json' };

/** Pin only the identifiers and classifications the serializer needs, not upstream artwork or Lua. */
export function compactPob2Metadata(tree, gems) {
  const sorted = (entries) => Object.fromEntries(Object.entries(entries).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
  return {
    ref: 'v0.25.0',
    commit: '9a094f80853e72e5ca4a71530363dd5ea478dcb0',
    tree: {
      classes: sorted(Object.fromEntries(Object.entries(tree.classes).map(([name, value]) => [name, {
        classId: value.classId, integerId: value.integerId,
        ascendancies: sorted(Object.fromEntries(Object.entries(value.ascendancies).map(([key, asc]) => [key, { ascendClassId: asc.ascendClassId }]))),
      }]))),
      nodes: sorted(Object.fromEntries(Object.entries(tree.nodes).map(([id, n]) => [id, { type: n.type, ascendancyName: n.ascendancyName }]))),
      bases: sorted(tree.bases),
      uniques: sorted(tree.uniques),
    },
    gems: sorted(Object.fromEntries(Object.entries(gems).map(([name, records]) => [name, records.map(r => ({
      id: r.id, variantId: r.variantId, skillId: r.skillId, support: r.support, meta: r.meta, naturalMaxLevel: r.naturalMaxLevel,
    }))]))),
  };
}

/** Native zlib-compatible deflate; no network, Node polyfills or PoB runtime. */
export async function generatePob2(guide) {
  const result = buildXml(guide, metadata.tree, metadata.gems, knownDifferences, metadata.ref);
  const bytes = new TextEncoder().encode(result.xml);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (const byte of compressed) binary += String.fromCharCode(byte);
  const code = btoa(binary).replaceAll('+', '-').replaceAll('/', '_');
  return { ...result, code, ref: metadata.ref, checkpoint: result.steps[0].id };
}
