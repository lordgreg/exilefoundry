export const seedsDir: string;
export function seedFiles(dir?: string): string[];
export function readSeedSource(path: string): Record<string, unknown> & { id: string };
export function seedFromBuild(build: Record<string, unknown> & { id: string }): Record<string, unknown> & { id: string };
export function readSeed<T = Record<string, unknown> & { id: string }>(path: string): T;
export function readBuild<T = Record<string, unknown> & { id: string }>(path: string): T;
