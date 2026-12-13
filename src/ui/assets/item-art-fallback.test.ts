import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ITEM_ART_KEYS, flaskArtFallbackKey, gemArtFallbackKey, itemArtFallbackKey, officialItemArtMatchesSlot } from './item-art-fallback.ts';
import type { GameId } from '../../core/games/types.ts';
import { baseTypes } from '../../core/data/base-types.ts';
import { collectPoe1IconRefs } from '../../../scripts/assets/poe1-icons/collect.ts';

const resolveKey = (game: GameId, base: string, slot = 'Weapon 1') => itemArtFallbackKey(game, { base, slot });

describe('shared original item art fallback', () => {
  it('uses the game-specific pinned metadata instead of a default wand', () => {
    expect(resolveKey('poe1', 'Short Bow')).toBe('weapon-bow');
    expect(resolveKey('poe1', 'Abyssal Axe')).toBe('weapon-two-hand-axe');
    expect(resolveKey('poe2', 'Crude Bow')).toBe('weapon-bow');
    expect(resolveKey('poe2', 'Basket Trap')).toBe('weapon-trap');
    expect(resolveKey('poe2', 'Rare Crossbow')).toBe('weapon-crossbow');
    expect(resolveKey('poe2', 'Rare Two Handed Mace')).toBe('weapon-two-hand-mace');
    expect(resolveKey('poe2', 'Brain Rattler')).toBe('weapon-two-hand-mace');
    expect(resolveKey('poe2', 'Brutus\' Lead Sprinkler')).toBe('weapon-mace');
    expect(resolveKey('poe2', 'Ruby Charm', 'Charm 1')).toBe('charm');
    expect(resolveKey('poe2', 'Not A Real Weapon')).toBeUndefined();
  });

  it('uses metadata for flasks, including hybrids, and explicit slot for unnamed uniques', () => {
    expect(flaskArtFallbackKey('poe1', 'Small Hybrid Flask', 'life')).toBe('flask-hybrid');
    expect(flaskArtFallbackKey('poe1', 'The Wise Oak', 'utility')).toBe('flask-utility');
  });

  it('uses actual defensive profile metadata for both games', () => {
    expect(resolveKey('poe1', 'Hubris Circlet', 'Helmet')).toBe('helmet-es');
    expect(resolveKey('poe1', 'Runic Crest', 'Helmet')).toBe('helmet-ward');
    expect(resolveKey('poe2', 'Rope Cuffs', 'Gloves')).toBe('gloves-armour-es');
    expect(resolveKey('poe2', 'Leather Bracers', 'Gloves')).toBe('gloves-armour-evasion-es');
    expect(officialItemArtMatchesSlot('poe2', { base: 'Leather Bracers', slot: 'Gloves' })).toBe(false);
    expect(resolveKey('poe2', 'Rare Armour and Evasion Boots', 'Boots')).toBe('boots-armour-evasion');
  });

  it('covers every pinned PoE 1 equipment base', () => {
    const missing = baseTypes.filter(({ name }) => !resolveKey('poe1', name));
    expect(missing.map(({ name }) => name)).toEqual([]);
  });

  it('covers every pinned PoE 2 equipment base in supported wearable classes', () => {
    const facts = JSON.parse(readFileSync(new URL('../../generated/poe2/items.json', import.meta.url), 'utf8'));
    const armour = new Set(['Helmet', 'Body Armour', 'Gloves', 'Boots']);
    const equipment = new Set([
      ...armour, 'Wand', 'Sceptre', 'Staff', 'Warstaff', 'Bow', 'Crossbow', 'TrapTool', 'Dagger', 'Claw',
      'Spear', 'One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Two Hand Sword', 'Two Hand Axe',
      'Two Hand Mace', 'Flail', 'FishingRod', 'TowerShield', 'Buckler', 'CrestShield', 'Targe', 'Focus',
      'Quiver', 'Ring', 'Amulet', 'Belt', 'Jewel', 'LifeFlask', 'ManaFlask', 'Charm', 'Talisman', 'Relic',
    ]);
    const missing: string[] = [];
    for (const [name, fact] of Object.entries(facts.bases) as [string, { itemClass: string; artClass?: string }][]) {
      const itemClass = fact.artClass ?? fact.itemClass;
      if (!equipment.has(itemClass)) continue;
      const slot = armour.has(itemClass) ? itemClass : 'Weapon 1';
      if (!resolveKey('poe2', name, slot)) missing.push(name);
    }
    expect(missing).toEqual([]);
  });

  it('provides skill/support fallback for every collected PoE 1 gem reference', async () => {
    const root = fileURLToPath(new URL('../../generated/poe1/builds/', import.meta.url));
    const refs = await collectPoe1IconRefs(root);
    // Every rendered gem is either a support or another skill; both paths
    // must use a real shared key, not depend on upstream art availability.
    for (const ref of refs.filter(({ kind }) => kind === 'gem')) {
      expect(ITEM_ART_KEYS, ref.name).toContain(gemArtFallbackKey(true));
      expect(ITEM_ART_KEYS, ref.name).toContain(gemArtFallbackKey(false));
    }
  });

  it('provides a matching fallback for every gear and charm item from both guide catalogues and all checkpoints', () => {
    const missing: string[] = [];
    function walk(game: GameId, path: string, node: unknown) {
      if (Array.isArray(node)) {
        node.forEach((value, i) => walk(game, `${path}[${i}]`, value));
      } else if (node !== null && typeof node === 'object') {
        if ('base' in node && 'slot' in node && 'mods' in node && typeof node.base === 'string' && typeof node.slot === 'string') {
          const key = resolveKey(game, node.base, node.slot);
          if (!key || !ITEM_ART_KEYS.includes(key)) missing.push(`${game} ${path}: ${node.slot} ${node.base}`);
        }
        if ('name' in node && 'slot' in node && typeof node.name === 'string' && (node.slot === 'life' || node.slot === 'mana' || node.slot === 'utility')) {
          const key = flaskArtFallbackKey(game, node.name, node.slot);
          if (!ITEM_ART_KEYS.includes(key)) missing.push(`${game} ${path}: ${node.slot} ${node.name}`);
        }
        Object.entries(node).forEach(([name, value]) => walk(game, `${path}.${name}`, value));
      }
    }
    const catalogues = [
      ['poe1', new URL('../../generated/poe1/builds/', import.meta.url)],
      ['poe2', new URL('../../builds-poe2/', import.meta.url)],
    ] as const;
    for (const [game, root] of catalogues) {
      for (const file of readdirSync(fileURLToPath(root)).filter((name) => name.endsWith('.json'))) {
        walk(game, file, JSON.parse(readFileSync(new URL(file, root), 'utf8')));
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('shared original artwork files', () => {
  it('ships a valid local WebP for every declared fallback key', () => {
    for (const key of ITEM_ART_KEYS) {
      const image = readFileSync(new URL('../../../public/assets/poe2/ai/' + key + '.webp', import.meta.url));
      expect(image.subarray(0, 4).toString('ascii'), key).toBe('RIFF');
      expect(image.subarray(8, 12).toString('ascii'), key).toBe('WEBP');
      expect(image.length, key).toBeGreaterThan(100);
    }
  });
});
