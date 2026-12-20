import { describe, expect, it } from 'vitest';
import { socketLimit, splitGemLinks } from './gems.ts';
import type { GemAvailability, GemGroup } from './types.ts';

const info = (support: boolean, tags: string[] = []): GemAvailability => ({
  requiredLevel: 1,
  source: { kind: 'level', act: null, quest: null },
  support,
  tags,
});

const gemInfo: Record<string, GemAvailability> = {
  Skill: info(false),
  Support: info(true),
  Trigger: info(true, ['trigger']),
  Automation: info(false, ['trigger']),
  'Second Skill': info(false),
  'Second Support': info(true),
};

const group = (names: string[]): GemGroup => ({
  slot: 'Body Armour',
  gems: names.map((name) => ({ name, level: 20 })),
});

const names = (links: ReturnType<typeof splitGemLinks>) =>
  links.map((link) => link.gems.map((gem) => gem.name));

describe('splitGemLinks', () => {
  it('keeps a skill and its supports in one link', () => {
    expect(names(splitGemLinks(group(['Skill', 'Support', 'Second Support']), gemInfo))).toEqual([
      ['Skill', 'Support', 'Second Support'],
    ]);
  });

  it('keeps a trigger support and the skill it triggers together', () => {
    expect(names(splitGemLinks(group(['Trigger', 'Skill']), gemInfo))).toEqual([
      ['Trigger', 'Skill'],
    ]);
  });

  it('splits two skills that share an item but not a link', () => {
    expect(names(splitGemLinks(group(['Skill', 'Second Skill']), gemInfo))).toEqual([
      ['Skill'],
      ['Second Skill'],
    ]);
  });

  it('does not attach a second skill after an earlier support', () => {
    expect(
      names(splitGemLinks(group(['Skill', 'Support', 'Second Skill', 'Second Support']), gemInfo)),
    ).toEqual([
      ['Skill', 'Support'],
      ['Second Skill', 'Second Support'],
    ]);
  });

  it('links an automation trigger to the skill it triggers in either order', () => {
    expect(names(splitGemLinks(group(['Automation', 'Skill', 'Support']), gemInfo))).toEqual([
      ['Automation', 'Skill', 'Support'],
    ]);
    expect(names(splitGemLinks(group(['Skill', 'Automation']), gemInfo))).toEqual([
      ['Skill', 'Automation'],
    ]);
  });

  it('starts a new link after the triggered skill is already in the link', () => {
    expect(
      names(splitGemLinks(group(['Automation', 'Skill', 'Second Skill']), gemInfo)),
    ).toEqual([
      ['Automation', 'Skill'],
      ['Second Skill'],
    ]);
  });

  it('falls back to one link when gem data is missing', () => {
    expect(names(splitGemLinks(group(['Skill', 'Second Skill']), undefined))).toEqual([
      ['Skill', 'Second Skill'],
    ]);
  });

  it('honours explicit link starts from PoB skill groups without gem data', () => {
    const imported: GemGroup = {
      slot: 'Body Armour',
      gems: [
        { name: 'Absolution', level: 21, linkStart: true },
        { name: 'Added Lightning Damage', level: 21 },
        { name: 'Clarity', level: 21, linkStart: true },
      ],
    };
    expect(names(splitGemLinks(imported, undefined))).toEqual([
      ['Absolution', 'Added Lightning Damage'],
      ['Clarity'],
    ]);
  });
});

describe('socketLimit', () => {
  it('reads the base type before falling back to the slot', () => {
    expect(socketLimit('Body Armour', 'Vaal Regalia')).toBe(6);
    expect(socketLimit('Weapon 1', 'Karui Chopper')).toBe(6);
    expect(socketLimit('Weapon 1', 'Convoking Wand')).toBe(3);
    expect(socketLimit('Shield', 'Chiming Spirit Shield')).toBe(3);
    expect(socketLimit('Helmet', 'Hubris Circlet')).toBe(4);
  });

  it('falls back to the slot when the base is unknown', () => {
    expect(socketLimit('Body Armour', undefined)).toBe(6);
    expect(socketLimit('Weapon 1', 'Not A Real Base')).toBe(3);
    expect(socketLimit('Weapon 1 Swap')).toBe(3);
    expect(socketLimit('Weapon 2 Swap')).toBe(3);
    expect(socketLimit('Weapon 1 Swap', 'Karui Chopper')).toBe(6);
  });
});
