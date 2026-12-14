import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import PobCodeActions from '../build/PobCodeActions.tsx';

/** Generate from the current guide only when requested. No stored code or stale paste. */
export default function Pob2CodeActions({ guide }: { guide: Poe2Guide }) {
  return <PobCodeActions label="PoB2"
    description="Generate a fresh PoB2 code directly from this guide. It opens at level 1 and contains each authored checkpoint as a tree, skill set and item set. Exact named gear is included; unresolved targets and known pinned-import differences are listed in the notes. PoB has one global character level."
    generateCode={async () => {
      const { generatePob2 } = await import('../../core/poe2/pob2-export.mjs');
      return generatePob2(guide);
    }} />;
}
