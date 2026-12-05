import { assetOperations, decideOperations, type AssetOperation } from './permissions';
import type { AssetRegistry, GameId } from './types';
import { validateRegistry } from './validate';

export const assetCategories = [
  'skills-gems', 'equipment', 'classes-ascendancies', 'currency-crafting',
  'maps-endgame', 'passive-tree-artwork', 'passive-tree-geometry',
] as const;
export type AssetCategory = typeof assetCategories[number];
export interface AssetReference {
  game: GameId;
  patch: string;
  category: AssetCategory;
  assetId: string;
  /** Required operations use the existing resolver decision contract. */
  operations?: readonly AssetOperation[];
  /** Optional supplied content and digest; no implicit IO is performed. */
  content?: string;
  suppliedSha256?: string;
  /** Expected primary and variant formats, explicitly supplied by the manifest. */
  supportedFormats?: readonly string[];
  variantIds?: readonly string[];
}
export interface AssetInventoryBucket { game: GameId; patch: string; category: AssetCategory; }
export interface PassiveNodeReference {
  game: GameId; patch: string; nodeId: string; assetId: string;
}
export interface AssetValidationManifest {
  buckets: readonly AssetInventoryBucket[];
  references: readonly AssetReference[];
  passiveNodes?: readonly { game: GameId; patch: string; nodeId: string }[];
  passiveMappings?: readonly PassiveNodeReference[];
}
export interface AssetFinding {
  severity: 'critical' | 'noncritical';
  code: string;
  game: GameId;
  patch: string;
  category: AssetCategory;
  id: string;
}
export interface AssetValidationReport {
  schemaVersion: 1;
  coverage: Array<{ game: GameId; patch: string; category: AssetCategory; references: number; resolved: number; missingArtwork: number }>;
  findings: AssetFinding[];
  operationDecisions: Array<{
    game: GameId; patch: string; category: AssetCategory; id: string;
    operation: AssetOperation; state: 'allowed' | 'denied' | 'unresolved';
    evidenceRef: string | null;
  }>;
}

const cmp = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const key = (v: {game:string;patch:string;category:string}) => JSON.stringify([v.game,v.patch,v.category]);
const critical = (code: string, r: AssetReference) => ({ severity: 'critical' as const, code, game:r.game, patch:r.patch, category:r.category, id:r.assetId });

function validOperations(value: unknown): value is readonly AssetOperation[] {
  return Array.isArray(value)
    && value.length > 0
    && Array.from(value).every(operation => assetOperations.includes(operation as AssetOperation))
    && new Set(value).size === value.length;
}

/** Pure validation over explicit synthetic references and inventories. */
export function validateAssetReport(
  registry: AssetRegistry, manifest: AssetValidationManifest,
  policy: Parameters<typeof decideOperations>[0] = new Map(),
  sha256?: (content: string) => string,
): AssetValidationReport {
  const findings: AssetFinding[] = [];
  const operationDecisions: AssetValidationReport['operationDecisions'] = [];
  const buckets = new Map<string, AssetInventoryBucket>();
  for (const b of manifest.buckets) buckets.set(key(b), b);

  // Validate before reading nested asset fields. A malformed registry is not
  // traversable evidence, so fail closed for all references.
  const registryErrors = validateRegistry(registry);
  if (registryErrors.length > 0) {
    for (const error of registryErrors) {
      const game = error.game === 'poe2' ? 'poe2' : 'poe1';
      findings.push({ severity:'critical', code:`REGISTRY_${error.code}`, game, patch:'unspecified', category:'equipment', id:error.id ?? error.alias ?? '' });
    }
    findings.sort((a,b)=>cmp(a.game,b.game)||cmp(a.patch,b.patch)||cmp(a.category,b.category)||cmp(a.id,b.id)||cmp(a.code,b.code));
    const coverage = [...buckets.values()]
      .sort((a,b)=>cmp(a.game,b.game)||cmp(a.patch,b.patch)||cmp(a.category,b.category))
      .map(b => ({ ...b, references:manifest.references.filter(r=>key(r)===key(b)).length, resolved:0, missingArtwork:0 }));
    return { schemaVersion:1, coverage, findings, operationDecisions };
  }

  const referencesByIdentity = new Map<string, AssetReference[]>();
  for (const reference of manifest.references) {
    const identity = JSON.stringify([key(reference), reference.assetId]);
    const group = referencesByIdentity.get(identity) ?? [];
    group.push(reference);
    referencesByIdentity.set(identity, group);
  }
  const references: AssetReference[] = [];
  for (const group of referencesByIdentity.values()) {
    if (group.length > 1) {
      findings.push(critical('DUPLICATE_REFERENCE', group[0]));
    } else {
      references.push(group[0]);
    }
  }

  for (const r of references) {
    const bucket = key(r);
    if (!buckets.has(bucket)) { findings.push(critical('DANGLING_BUCKET', r)); continue; }
    const own = registry.assets.get(r.game)?.get(r.assetId);
    const otherGame: GameId = r.game === 'poe1' ? 'poe2' : 'poe1';
    const cross = registry.assets.get(otherGame)?.get(r.assetId);
    if (!own) {
      findings.push(critical(cross ? 'CROSS_GAME_REFERENCE' : 'UNKNOWN_ENTITY', r));
      continue;
    }
    const intended = r.operations;
    if (!validOperations(intended)) {
      findings.push(critical('INVALID_INTENDED_USE', r));
    }
    const variants = r.variantIds ?? [];
    for (const variant of variants) if (!own.variants?.some(v => v.id === variant)) findings.push(critical('INVALID_VARIANT', r));
    const formats = [own.representation.format, ...(own.variants ?? []).filter(v => variants.includes(v.id)).map(v => v.representation.format)].filter(Boolean);
    if (r.supportedFormats && formats.some(f => !r.supportedFormats!.includes(f!))) findings.push(critical('UNSUPPORTED_FORMAT', r));
    const storedDigest = own.provenance.checksum;
    const suppliedDigest = r.suppliedSha256;
    if (storedDigest !== undefined && !/^[a-f0-9]{64}$/i.test(storedDigest)) findings.push(critical('CHECKSUM_INVALID', r));
    if (suppliedDigest !== undefined && !/^[a-f0-9]{64}$/i.test(suppliedDigest)) findings.push(critical('CHECKSUM_INVALID', r));
    if (storedDigest !== undefined && suppliedDigest !== undefined
      && storedDigest.toLowerCase() !== suppliedDigest.toLowerCase()) findings.push(critical('CHECKSUM_INVALID', r));
    const hasExpectedDigest = storedDigest !== undefined || suppliedDigest !== undefined;
    if (r.content === undefined && hasExpectedDigest) {
      findings.push(critical('CHECKSUM_UNVERIFIABLE', r));
    } else if (r.content !== undefined && !hasExpectedDigest) {
      findings.push(critical('CHECKSUM_UNVERIFIABLE', r));
    } else if (r.content !== undefined && !sha256) {
      findings.push(critical('CHECKSUM_UNVERIFIABLE', r));
    } else if (r.content !== undefined && hasExpectedDigest && sha256) {
      let actual: unknown;
      let callbackFailed = false;
      try {
        actual = sha256(r.content);
      } catch {
        callbackFailed = true;
      }
      if (callbackFailed) {
        findings.push(critical('CHECKSUM_UNVERIFIABLE', r));
      } else if (typeof actual !== 'string' || !/^[a-f0-9]{64}$/i.test(actual)) {
        findings.push(critical('CHECKSUM_INVALID', r));
      } else if (
        (storedDigest !== undefined && storedDigest.toLowerCase() !== actual.toLowerCase())
        || (suppliedDigest !== undefined && suppliedDigest.toLowerCase() !== actual.toLowerCase())
      ) {
        findings.push(critical('CHECKSUM_INVALID', r));
      }
    }
    if (validOperations(intended)) {
      const decisions = decideOperations(policy, own.provenance.source, intended);
      operationDecisions.push(...decisions.map(d => ({
        game:r.game, patch:r.patch, category:r.category, id:r.assetId, ...d,
      })));
      if (decisions.some(d => d.state !== 'allowed')) findings.push(critical('OPERATION_NOT_ALLOWED', r));
    }
    if (r.content === undefined) findings.push({severity:'noncritical',code:'MISSING_ARTWORK',game:r.game,patch:r.patch,category:r.category,id:r.assetId});
  }
  for (const m of manifest.passiveMappings ?? []) {
    const r: AssetReference = { ...m, category:'passive-tree-artwork' };
    if (!manifest.passiveNodes?.some(n => n.game === m.game && n.patch === m.patch && n.nodeId === m.nodeId)
      || !registry.assets.get(m.game)?.has(m.assetId)
      || !manifest.references.some(ref => ref.game === m.game && ref.patch === m.patch && ref.category === 'passive-tree-artwork' && ref.assetId === m.assetId)) {
      findings.push(critical('INVALID_PASSIVE_NODE_MAPPING', r));
    }
  }
  const coverage = [...buckets.values()].sort((a,b)=>cmp(a.game,b.game)||cmp(a.patch,b.patch)||cmp(a.category,b.category)).map(b => {
    const refs = manifest.references.filter(r=>key(r)===key(b));
    const badIds = new Set(findings.filter(f=>f.severity==='critical'&&key(f)===key(b)).map(f=>f.id));
    const uniqueRefs = references.filter(r=>key(r)===key(b));
    const missingArtwork = uniqueRefs.filter(r=>registry.assets.get(r.game)?.has(r.assetId)&&r.content===undefined).length;
    return { ...b, references:refs.length, resolved:uniqueRefs.filter(r=>registry.assets.get(r.game)?.has(r.assetId)&&!badIds.has(r.assetId)).length, missingArtwork };
  });
  findings.sort((a,b)=>cmp(a.game,b.game)||cmp(a.patch,b.patch)||cmp(a.category,b.category)||cmp(a.id,b.id)||cmp(a.code,b.code));
  operationDecisions.sort((a,b)=>cmp(a.game,b.game)||cmp(a.patch,b.patch)||cmp(a.category,b.category)||cmp(a.id,b.id)||cmp(a.operation,b.operation));
  return { schemaVersion:1, coverage, findings, operationDecisions };
}
export function reportHasCriticalFindings(report: AssetValidationReport): boolean {
  return report.findings.some(f=>f.severity==='critical');
}
