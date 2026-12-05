import type { Poe2Catalogue } from './catalogue.ts';

/** Minimal catalogue used by the PoE 2 UI tests and adapter examples. */
export const testCatalogue: Poe2Catalogue = {
  version: 'test-version',
  families: [
    { id: 'spear-shield', name: 'Spear & Shield', summary: 'Spears and shields.' },
    { id: 'crossbow', name: 'Crossbow', summary: 'Crossbows.' },
    { id: 'wand-focus', name: 'Wand & Focus', summary: 'Wands and foci.' },
  ],
  ascendancies: [
    {
      id: 'amazon',
      name: 'Amazon',
      className: 'Huntress',
      defaultFamilyId: 'spear-shield',
    },
    {
      id: 'witchhunter',
      name: 'Witchhunter',
      className: 'Mercenary',
      defaultFamilyId: 'crossbow',
    },
    {
      id: 'stormweaver',
      name: 'Stormweaver',
      className: 'Sorceress',
      defaultFamilyId: 'wand-focus',
    },
  ],
  phases: [
    { id: 'campaign', name: 'Campaign' },
    { id: 'maps', name: 'Maps' },
    { id: 'endgame', name: 'Endgame' },
  ],
  strictness: [
    { id: 'soft', name: 'Soft' },
    { id: 'strict', name: 'Strict' },
    { id: 'uber', name: 'Uber' },
  ],
};
