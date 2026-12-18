export const seedsDir: string;
export function seedFiles(dir?: string): string[];
export interface SeedSnapshot {
  status?: 'draft' | 'verified' | 'stale';
  seedHash: string;
  patch?: string;
  measurements?: Record<string, unknown>;
  tree?: Record<string, unknown>;
  pipeline?: Record<string, unknown>;
}
export interface SeedSource {
  id: string;
  [key: string]: unknown;
  snapshot?: SeedSnapshot;
}
export function readSeedSource(path: string): SeedSource;
export function seedFromSource(source: SeedSource): Record<string, unknown> & { id: string };
export function readSeed<T = Record<string, unknown> & { id: string }>(path: string): T;
