import type { Poe2Guide, Poe2GuideStep } from '../../compiled-data/poe2-guides.ts';
export function generatePob2(guide: Poe2Guide): Promise<{
  xml: string;
  code: string;
  ref: string;
  checkpoint: string;
  steps: Poe2GuideStep[];
}>;
