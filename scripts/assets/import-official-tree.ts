import {
  IMPORT_USAGE,
  importOfficialTreeSources,
  parseImportArguments,
} from './official-tree/import.ts';
import { officialAssetsCacheRoot } from '../../src/core/assets/official-tree/cache.ts';
import { officialTreeSources } from '../../src/core/assets/official-tree/sources.ts';

async function main(): Promise<void> {
  const args = parseImportArguments(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(`${IMPORT_USAGE}\n`);
    return;
  }
  const selected = officialTreeSources.filter((source) => args.sourcePaths[source.id] !== undefined);
  if (selected.length === 0) {
    throw new Error(`No --source supplied\n\n${IMPORT_USAGE}`);
  }
  const cacheRoot = args.cacheRoot ?? officialAssetsCacheRoot(process.env);
  const report = await importOfficialTreeSources({
    sources: selected,
    sourcePaths: args.sourcePaths,
    cacheRoot,
    checkOnly: args.checkOnly,
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`official tree import failed: ${message}\n`);
  process.exitCode = 1;
});
