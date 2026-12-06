import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  normalizeHistoricalPobXml,
  pobPayloadEquivalent,
  stripHistoricalRatingsLine,
} from './pobNotes.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function xml(notes: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<PathOfBuilding>',
    '<Build level="90" className="Marauder"/>',
    `<Notes>${notes}</Notes>`,
    '</PathOfBuilding>',
    '',
  ].join('\n');
}

const HISTORICAL_LINE =
  'Ratings: tankiness 10, single target 10, clear 9, cost 9.';

describe('historical PoB notes equivalence', () => {
  const cons = 'Cons\n- Mana issues while leveling\n- Slow clear';
  const steps = 'Step by step\n1–12: Ground Slam';
  const oldNotes = `${cons}\n\n${HISTORICAL_LINE}\n\n${steps}`;
  const freshNotes = `${cons}\n\n${steps}`;

  it('removes exactly the historical line and one block blank', () => {
    expect(stripHistoricalRatingsLine(oldNotes)).toBe(freshNotes);
    expect(normalizeHistoricalPobXml(xml(oldNotes))).toBe(xml(freshNotes));
  });

  it('reuses a payload whose only difference is the historical ratings line', () => {
    expect(pobPayloadEquivalent(xml(oldNotes), xml(freshNotes))).toBe(true);
    expect(pobPayloadEquivalent(xml(freshNotes), xml(oldNotes))).toBe(true);
  });

  it('does not forgive a changed metric outside the notes', () => {
    const changed = xml(freshNotes).replace('<Build level="90"', '<Build level="91"');
    expect(pobPayloadEquivalent(xml(oldNotes), changed)).toBe(false);
  });

  it('does not forgive a changed note beyond the ratings line', () => {
    const changed = xml(freshNotes.replace('Slow clear', 'Fast clear'));
    expect(pobPayloadEquivalent(xml(oldNotes), changed)).toBe(false);
  });

  it('does not forgive a differently formatted ratings line', () => {
    const malformed = xml(oldNotes.replace('cost 9.', 'cost 9'));
    expect(pobPayloadEquivalent(malformed, xml(freshNotes))).toBe(false);
    const extraSpace = xml(oldNotes.replace('single target', 'single  target'));
    expect(pobPayloadEquivalent(extraSpace, xml(freshNotes))).toBe(false);
  });

  it('normalizes a real committed payload without touching the rest', () => {
    const build = JSON.parse(
      readFileSync(resolve(root, 'src/generated/poe1/builds/boneshatter-juggernaut.json'), 'utf8'),
    ) as { pob: { code: string } };
    const decoded = inflateSync(
      Buffer.from(build.pob.code.replaceAll('-', '+').replaceAll('_', '/'), 'base64'),
    ).toString('utf8');
    const normalized = normalizeHistoricalPobXml(decoded);
    expect(normalizeHistoricalPobXml(normalized)).toBe(normalized);
    expect(pobPayloadEquivalent(decoded, normalized)).toBe(true);
    // The committed code may still carry the line until the next real PoB
    // change; if it does, normalization must remove it and nothing else.
    if (decoded.includes(HISTORICAL_LINE)) {
      expect(normalized).not.toBe(decoded);
      expect(normalized).not.toContain(HISTORICAL_LINE);
    }
    // A changed tree/build attribute is a real change, not an old note.
    expect(
      pobPayloadEquivalent(decoded, normalized.replace('<PathOfBuilding>', '<PathOfBuilding data-x="1">')),
    ).toBe(false);
  });
});