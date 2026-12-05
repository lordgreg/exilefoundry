import { validateAssetCandidate, validateAssetRegistryDocument } from './candidate-validation';
import type { Asset, GameId } from './types';

export interface PromotionIo {
  readFile(path: string): Promise<string>;
  writeFile(path: string, contents: string, options: { flag: 'wx' }): Promise<void>;
  /** Must atomically replace `to` when both paths are in the same directory/filesystem. */
  rename(from: string, to: string): Promise<void>;
  unlink(path: string): Promise<void>;
}

/**
 * Internal atomic replacement primitive. It is intentionally not exported by
 * the asset API; production promotion stays disabled until trusted complete
 * snapshot, provenance, and authorization contracts exist.
 */
export async function writeRegistryAtomically(
  registryPath: string,
  candidate: readonly Asset[],
  game: GameId,
  io: PromotionIo,
): Promise<void> {
  if (!Array.isArray(candidate) || candidate.length === 0) {
    throw new Error('Empty registry replacement is not authorized');
  }
  const validatedCandidate = validateAssetCandidate(candidate, game);
  const existingText = await io.readFile(registryPath);
  let existing: unknown;
  try {
    existing = JSON.parse(existingText);
  } catch {
    throw new Error('Existing registry is not valid JSON');
  }
  validateAssetRegistryDocument(existing);
  const assets = {
    ...existing.assets,
    [game]: Object.fromEntries(validatedCandidate.map((asset) => [asset.id, asset])),
  };
  const registry = { meta: existing.meta, assets };

  // Validate exactly the document that will be staged, including preserved
  // entries for the other game.
  validateAssetRegistryDocument(registry);

  const tempPath = `${registryPath}.stage-${processId()}-${temporarySequence++}`;
  let staged = false;
  try {
    await io.writeFile(tempPath, `${JSON.stringify(registry, null, 2)}\n`, { flag: 'wx' });
    staged = true;
    await io.rename(tempPath, registryPath);
    staged = false;
  } finally {
    if (staged) {
      try { await io.unlink(tempPath); } catch { /* Preserve the original operation error. */ }
    }
  }
}

let temporarySequence = 0;
function processId(): number {
  return typeof process === 'undefined' ? 0 : process.pid;
}
