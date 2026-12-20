import { describe, expect, it } from 'vitest';
import { themeColors } from './themes.ts';
import { defaultRuleStyle } from './rule-style.ts';

describe('defaultRuleStyle', () => {
  it('uses the active theme rarity colour without a gear background', () => {
    const style = defaultRuleStyle({
      action: 'Show',
      classNames: ['Body Armours'],
      rarity: 'Rare',
    }, 'rarity');
    const expected = themeColors('rarity', 'rare');
    expect(style).toMatchObject({
      textColor: expected.textColor,
      borderColor: expected.borderColor,
      backgroundColor: expected.backgroundColor,
      fontSize: 40,
    });
    expect(style.backgroundColor).not.toEqual([0, 105, 153, 255]);
  });

  it('uses the global gem colour and larger size for gem rules', () => {
    const style = defaultRuleStyle({
      action: 'Show',
      classNames: ['Skill Gems'],
    }, 'rarity');
    expect(style).toMatchObject({
      ...themeColors('rarity', 'gem'),
      fontSize: 42,
    });
  });

  it('uses the special drop colours for currency and league targets', () => {
    expect(defaultRuleStyle({
      action: 'Show',
      baseTypes: ['Divine Orb'],
    }, 'rarity')).toMatchObject(themeColors('rarity', 'divine'));
    expect(defaultRuleStyle({
      action: 'Show',
      baseTypes: ['Chaos Orb'],
    }, 'rarity')).toMatchObject(themeColors('rarity', 'chaos'));
    expect(defaultRuleStyle({
      action: 'Show',
      baseTypes: ['Vaal Orb'],
    }, 'rarity')).toMatchObject(themeColors('rarity', 'vaal'));
    expect(defaultRuleStyle({
      action: 'Show',
      baseTypes: ['Essence of the Body'],
    }, 'rarity')).toMatchObject(themeColors('rarity', 'essence'));
    expect(defaultRuleStyle({
      action: 'Show',
      classNames: ['Viscera'],
    }, 'rarity')).toMatchObject(themeColors('rarity', 'league'));
  });

  it('follows the selected theme', () => {
    const rarity = defaultRuleStyle({
      action: 'Show',
      classNames: ['Body Armours'],
      rarity: 'Rare',
    }, 'rarity');
    const dracula = defaultRuleStyle({
      action: 'Show',
      classNames: ['Body Armours'],
      rarity: 'Rare',
    }, 'dracula');
    expect(dracula.textColor).not.toEqual(rarity.textColor);
    expect(dracula).toMatchObject(themeColors('dracula', 'rare'));
  });
});
