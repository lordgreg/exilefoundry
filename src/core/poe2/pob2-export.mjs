import { encodePobXml } from '../builds/pob-code.mjs';
import { buildXml } from './pob2-serializer.mjs';
import metadata from '../../generated/poe2/pob2-metadata.json' with { type: 'json' };
import knownDifferences from '../../generated/poe2/pob2-known-import-differences.json' with { type: 'json' };

/** Pin only the identifiers and classifications the serializer needs, not upstream artwork or Lua. */
export function compactPob2Metadata(tree, gems, pin = metadata) {
  const sorted = (entries) => Object.fromEntries(Object.entries(entries).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
  return {
    ref: pin.ref,
    commit: pin.commit,
    tree: {
      classes: sorted(Object.fromEntries(Object.entries(tree.classes).map(([name, value]) => [name, {
        classId: value.classId, integerId: value.integerId,
        ascendancies: sorted(Object.fromEntries(Object.entries(value.ascendancies).map(([key, asc]) => [key, { ascendClassId: asc.ascendClassId }]))),
      }]))),
      nodes: sorted(Object.fromEntries(Object.entries(tree.nodes).map(([id, n]) => [id, { type: n.type, ascendancyName: n.ascendancyName }]))),
      bases: sorted(Object.fromEntries(Object.entries(tree.bases).map(([name, base]) => [name, {
        type: base.type,
        ...(base.implicit ? { implicit: base.implicit } : {}),
      }]))),
      uniques: sorted(tree.uniques),
    },
    gems: sorted(Object.fromEntries(Object.entries(gems).map(([name, records]) => [name, records.map(r => ({
      id: r.id, gameId: r.gameId, variantId: r.variantId, skillId: r.skillId, support: r.support, meta: r.meta,
      naturalMaxLevel: r.naturalMaxLevel, levelRequirements: r.levelRequirements,
    }))]))),
  };
}

/** Native zlib-compatible deflate; no network, Node polyfills or PoB runtime. */
export async function generatePob2(guide) {
  const result = buildXml(guide, metadata.tree, metadata.gems, knownDifferences, metadata.ref);
  const code = await encodePobXml(result.xml);
  return { ...result, code, ref: metadata.ref, checkpoint: result.steps[0].id };
}
