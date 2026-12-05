import { createEmptyRegistry } from '../../src/core/assets/validate.ts';
import { validateAssetReport, reportHasCriticalFindings, type AssetValidationManifest } from '../../src/core/assets/report.ts';
import type { Asset } from '../../src/core/assets/types.ts';

const registry = createEmptyRegistry({ version: 'synthetic', generatedAt: 'synthetic' });
const asset: Asset = {
  game: 'poe1', id: 'fixture', name: 'Synthetic fixture',
  representation: { kind: 'glyph', format: 'synthetic' },
  provenance: { source: 'fixture' },
};
registry.assets.get('poe1')!.set(asset.id, asset);
const manifest: AssetValidationManifest = {
  buckets: [
    { game: 'poe1', patch: 'patch-a', category: 'equipment' },
    { game: 'poe1', patch: 'patch-b', category: 'skills-gems' },
  ],
  references: [{
    game: 'poe1', patch: 'patch-a', category: 'equipment', assetId: asset.id,
    operations: ['display'], supportedFormats: ['synthetic'],
  }],
};
const critical = process.argv.includes('--critical-fixture');
if (critical) manifest.references = [...manifest.references, {
  game: 'poe1', patch: 'patch-a', category: 'equipment', assetId: 'missing',
  operations: ['display'],
}];
const policy = new Map([['fixture', {
  source: 'fixture',
  decisions: { display: { state: 'allowed' as const, evidenceRef: 'synthetic-only' } },
}]]);
const report = validateAssetReport(registry, manifest, policy);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exitCode = reportHasCriticalFindings(report) ? 1 : 0;
