import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2Guides.ts';

function codeNodes(xml: string): number[] {
  const spec = /<Spec [^>]*nodes="([^"]*)"/.exec(xml);
  return spec ? spec[1].split(',').filter(Boolean).map(Number) : [];
}

describe('published PoB 2 exports', () => {
  it('decodes to a pinned build that carries each checkpoint’s ascendancy points', () => {
    for (const guide of POE2_GUIDES) {
      expect(guide.pob, `${guide.id} has no PoB2 export`).toBeDefined();
      const pob = guide.pob!;
      const steps = poe2OrderedSteps(guide);
      const checkpoint = steps.find((step) => step.id === pob.checkpoint);
      expect(checkpoint, `${guide.id} PoB checkpoint`).toBeDefined();
      expect(pob.ref).toBe('v0.23.1');
      expect(pob.codeHash).toMatch(/^[a-f0-9]{64}$/);
      expect(createHash('sha256').update(pob.code).digest('hex')).toBe(pob.codeHash);

      const xml = inflateSync(Buffer.from(pob.code, 'base64url')).toString('utf8');
      expect(xml).toContain('<PathOfBuilding2>');
      expect(xml).toContain('treeVersion="0_5"');
      const build = /<Build [^>]*className="([^"]*)"[^>]*level="(\d+)"/.exec(xml);
      expect(build?.[1]).toBe(guide.className);
      expect(Number(build?.[2])).toBe(checkpoint!.level);
      const ascendancy = /<Build [^>]*ascendClassName="([^"]*)"/.exec(xml);
      expect(ascendancy?.[1]).toBe(guide.ascendancy);

      const nodes = new Set(codeNodes(xml));
      for (const id of guide.tree.ascendancyAllocations?.[pob.checkpoint] ?? []) {
        expect(nodes.has(id), `${guide.id} ${pob.checkpoint} is missing ascendancy node ${id}`).toBe(true);
      }
    }
  });

  it('keeps the fixed award slugs resolvable', () => {
    const slugs = new Map(
      POE2_GUIDES.map((guide) => [
        guide.id,
        guide.ascendancyOrder.map((entry) => entry.node),
      ]),
    );
    expect(slugs.get('djinn-minion-disciple-of-varashta')).toContain('kelaris-deception');
    expect(slugs.get('minion-army-infernalist')).toEqual(
      expect.arrayContaining(['beidats-will', 'beidats-hand']),
    );
    expect(slugs.get('twister-spirit-walker-huntress')).toContain('the-cathas-balance');
    expect(slugs.get('poisonburst-arrow-pathfinder')).toContain('path-seeker');
  });
});
