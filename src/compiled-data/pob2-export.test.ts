import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2-guides.ts';

function activeSpecNodes(xml: string): { nodes: number[]; active: number } {
  const tree = /<Tree [^>]*activeSpec="(\d+)"/.exec(xml);
  const specs = [...xml.matchAll(/<Spec [^>]*nodes="([^"]*)"/g)];
  const active = Number(tree?.[1] ?? 0);
  const spec = specs[active - 1];
  return {
    active,
    nodes: spec ? spec[1].split(',').filter(Boolean).map(Number) : [],
  };
}

describe('published PoB 2 exports', () => {
  it('carries every authored step in one pinned code', () => {
    for (const guide of POE2_GUIDES) {
      expect(guide.pob, `${guide.id} has no PoB2 export`).toBeDefined();
      const pob = guide.pob!;
      const steps = poe2OrderedSteps(guide);
      const stepIds = steps.map((step) => step.id);
      expect(pob.steps).toEqual(stepIds);
      expect(pob.steps).toContain(pob.checkpoint);
      expect(pob.ref).toBe('v0.25.0');
      expect(pob.codeHash).toMatch(/^[a-f0-9]{64}$/);
      expect(createHash('sha256').update(pob.code).digest('hex')).toBe(pob.codeHash);

      const xml = inflateSync(Buffer.from(pob.code, 'base64url')).toString('utf8');
      expect(xml).toContain('<PathOfBuilding2>');
      expect(xml).toContain('treeVersion="1_0"');
      expect(xml.match(/<Spec /g)?.length).toBe(steps.length);
      expect(xml.match(/<SkillSet /g)?.length).toBe(steps.length);
      expect(xml.match(/<ItemSet /g)?.length).toBe(steps.length);

      const build = /<Build [^>]*className="([^"]*)"[^>]*level="(\d+)"/.exec(xml);
      expect(build?.[1]).toBe(guide.className);
      const checkpoint = steps.find((step) => step.id === pob.checkpoint);
      expect(Number(build?.[2])).toBe(checkpoint!.level);
      const ascendancy = /<Build [^>]*ascendClassName="([^"]*)"/.exec(xml);
      expect(ascendancy?.[1]).toBe(guide.ascendancy);

      const { active, nodes } = activeSpecNodes(xml);
      expect(active).toBe(stepIds.indexOf(pob.checkpoint) + 1);
      for (const id of guide.tree.ascendancyAllocations?.[pob.checkpoint] ?? []) {
        expect(nodes, `${guide.id} is missing ascendancy node ${id}`).toContain(id);
      }

      if (guide.tree.exactCheckpoints) {
        const specs = [...xml.matchAll(/<Spec [^>]*nodes="([^"]*)"/g)];
        for (const [index, step] of steps.entries()) {
          const exported = new Set(
            (specs[index]?.[1] ?? '').split(',').filter(Boolean).map(Number),
          );
          const authored = new Set([
            ...(guide.tree.checkpoints?.[step.id] ?? []),
            ...(guide.tree.ascendancyAllocations?.[step.id] ?? []),
          ]);
          const extra = [...exported].filter((id) => !authored.has(id));
          expect(extra, `${guide.id} ${step.id} exports extra passive nodes`).toEqual([]);
        }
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
      expect.arrayContaining(['vassal-of-ktash', 'beidats-will']),
    );
    expect(slugs.get('minion-army-spirit-walker')).toContain('the-morrigans-balance');
    expect(slugs.get('poisonburst-arrow-pathfinder')).toContain(
      'overwhelming-toxicity',
    );
  });
});
