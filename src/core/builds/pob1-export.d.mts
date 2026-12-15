import type { Build } from './types.ts';
export interface Pob1Export {
  xml: string;
  ref: string;
  checkpoint: string;
  steps: {id: string; level: number; title: string; nodeIds: number[]; ascendancyNodeIds: number[]}[];
  warnings: string[];
}
export function buildPob1Xml(build: Build): Pob1Export;
export function generatePob1(build: Build): Promise<Pob1Export & {code: string}>;
