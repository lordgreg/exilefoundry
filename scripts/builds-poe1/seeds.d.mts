export const seedsDir: string;
export function seedFiles(dir?: string): string[];
export function readSeedSource(path: string): Record<string, unknown> & { id: string };
export function readBuild<T = Record<string, unknown> & { id: string }>(path: string): T;
