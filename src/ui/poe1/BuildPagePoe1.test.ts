import { describe, expect, it } from 'vitest';
import { buildHeaderEyebrow } from './BuildPagePoe1.tsx';

describe('build guide header', () => {
  it.each([
    ['Witch', 'Penance Brand', 'Witch / Penance Brand'],
    ['Marauder', 'Righteous Fire', 'Marauder / Righteous Fire'],
  ] as const)('interpolates the main skill for %s builds', (className, mainSkill, expected) => {
    expect(buildHeaderEyebrow({ class: className, mainSkill })).toBe(expected);
  });
});
