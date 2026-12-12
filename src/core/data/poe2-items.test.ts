import { describe, expect, it } from 'vitest';
import { POE2_ITEM_DATA, poe2BaseItem, poe2UniqueItem } from './poe2-items.ts';

describe('PoE 2 item metadata', () => {
  it('records the pinned 1.0.0.2.4 provenance', () => {
    expect(POE2_ITEM_DATA.gameVersion).toBe('1.0.0');
    expect(POE2_ITEM_DATA.source.repository).toBe('repoe-fork/poe2');
    expect(POE2_ITEM_DATA.source.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(POE2_ITEM_DATA.source.dataExport).toBe('1.0.0.2.4');
    expect(POE2_ITEM_DATA.source.files.bases.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(POE2_ITEM_DATA.source.files.uniques.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('resolves base types and uniques used by the guides', () => {
    expect(poe2BaseItem('Voltaic Staff')?.itemClass).toBe('Staff');
    expect(poe2BaseItem('Vile Robe')?.itemClass).toBe('Body Armour');
    expect(poe2UniqueItem('Loreweave')?.itemClass).toBe('Body Armour');
    expect(poe2UniqueItem('Adonia’s Ego') ?? poe2UniqueItem("Adonia's Ego")).toBeDefined();
  });

  it('does not invent placeholder base types', () => {
    expect(poe2BaseItem('Rare Two Handed Mace')).toBeUndefined();
    expect(poe2UniqueItem('Not A Real Unique')).toBeUndefined();
  });
});
