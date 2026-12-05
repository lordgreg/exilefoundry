import { describe, expect, it } from 'vitest';
import { gemAttribute, gemColourHex, gemColourName } from './gemColours.ts';

describe('PoE 2 gem colour metadata', () => {
  it('uses the pinned attribute colour for a known gem', () => {
    expect(gemColourName('Metadata/Items/Gems/SkillGemSpark')).toBe('blue');
    expect(gemColourHex('Metadata/Items/Gems/SupportGemArcaneTempo')).toBe('#8fb4ff');
    expect(gemAttribute('Metadata/Items/Gems/SupportGemControlledDestruction'))
      .toBe('intelligence');
  });

  it('falls back to neutral styling for an unknown or missing gem', () => {
    expect(gemColourName('Metadata/Items/Gems/Unknown')).toBe('white');
    expect(gemColourName(undefined)).toBe('white');
    expect(gemColourHex('Metadata/Items/Gems/Unknown')).toBe('#e6e6e6');
    expect(gemAttribute('Metadata/Items/Gems/Unknown')).toBeUndefined();
  });
});
