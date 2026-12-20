import metadata from '../generated/poe2/pob2-metadata.json';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { generatePob2 } from '../core/poe2/pob2-export.mjs';
import { POE2_GUIDES, poe2OrderedSteps } from './poe2-guides.ts';
import { poe2CanonicalCheckpoint } from '../core/poe2/guide-checkpoints.ts';
import geometry from '../generated/poe2/tree-geometry.json';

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
  it('generates every authored step from current guide data', async () => {
    for (const guide of POE2_GUIDES) {
      expect(guide).not.toHaveProperty('pob');
      const pob = await generatePob2(guide);
      const steps = poe2OrderedSteps(guide);
      const stepIds = steps.map((step) => step.id);
      expect(pob.steps.map(step => step.id)).toEqual(stepIds);
      expect(pob.checkpoint).toBe(stepIds[0]);
      expect(steps[0].level).toBe(1);
      expect(pob.ref).toBe(metadata.ref);

      const xml = inflateSync(Buffer.from(pob.code, 'base64url')).toString('utf8');
      expect(xml).toBe(pob.xml);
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
      expect(active).toBe(1);
      expect(xml).toContain('activeItemSet="1"');
      expect(xml).toContain('activeSkillSet="1"');
      const specs = [...xml.matchAll(/<Spec [^>]*nodes="([^"]*)"/g)];
      const geometryById = new Map(geometry.nodes.map((node) => [Number(node.id), node]));
      const itemSets = [...xml.matchAll(/<ItemSet [^>]*>([\s\S]*?)<\/ItemSet>/g)];
      const items = new Map([...xml.matchAll(/<Item id="(\d+)">([\s\S]*?)<\/Item>/g)].map((match) => [match[1], match[2]]));
      for (const [index, step] of steps.entries()) {
        const snapshot = poe2CanonicalCheckpoint(guide, step.id);
        const expected = [...snapshot.tree, ...snapshot.ascendancy].filter((id) => {
          const node = geometryById.get(id);
          return !node?.classesStart?.length && !node?.ascendancyStart && !node?.onlyImage;
        }).sort((a, b) => a - b);
        const actual = specs[index][1].split(',').filter(Boolean).map(Number);
        expect(actual, `${guide.id} ${step.id} nodes`).toEqual(expected);
        const slots = [...itemSets[index][1].matchAll(/<Slot name="([^"]+)" itemId="(\d+)"\/>/g)];
        expect(slots.length).toBeGreaterThan(0);
        const equipment = [...snapshot.gear, ...snapshot.charms];
        expect(slots.length).toBeLessThanOrEqual(equipment.length);
        for (const [, , id] of slots) expect(items.get(id)).toBeDefined();
        for (const target of equipment) {
          const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
          const rendered = slots.filter(([, slot]) => slot === target.slot).map(([, , id]) => items.get(id) ?? '');
          const name = escape(target.base.replace(/^(Rare|Magic|Normal) /i, ''));
          const equipped = rendered.some((raw) => raw.includes(name) && target.mods.every((mod) => raw.includes(escape(mod))));
          if (!equipped) expect(xml).toContain(escape(`Gear target ${target.slot}: ${target.base}`));
        }
      }
      for (const id of guide.tree.ascendancyAllocations?.[pob.checkpoint] ?? []) {
        expect(nodes, `${guide.id} is missing ascendancy node ${id}`).toContain(id);
      }
    }
  });

  it('preserves actual offhands, swaps, and native skill assignments', async () => {
    const traps = POE2_GUIDES.find((guide) => guide.id === 'infiltrator-traps')!;
    const dualDaggers = poe2OrderedSteps(traps).find((step) =>
      poe2CanonicalCheckpoint(traps, step.id).gear.some((item) => item.slot === 'Weapon 2'))!;
    const dualSnapshot = poe2CanonicalCheckpoint(traps, dualDaggers.id);
    expect(dualSnapshot.gear.some((item) => item.slot === 'Weapon 1 Swap')).toBe(false);
    const spirit = POE2_GUIDES.find((guide) => guide.id === 'minion-army-spirit-walker')!;
    expect(poe2CanonicalCheckpoint(spirit, 'maps-entry').gear.find((item) => item.slot === 'Weapon 2')?.base).toBe('Spiked Buckler');
    const arc = POE2_GUIDES.find((guide) => guide.id === 'arc-stormweaver')!;
    const exported = await generatePob2(arc);
    expect(exported.xml).toMatch(/<Slot name="Weapon 1 Swap" itemId="/);
    expect(exported.xml).toContain('label="Sigil (Weapon Set 2)" set1="false" set2="true"');
    expect(exported.xml).toContain('label="Main" set1="true" set2="false"');
  });

  it('emits spectres, legal gem levels/quality, base implicits and attribute overrides', async () => {
    const ravenous = POE2_GUIDES.find((guide) => guide.id === 'ravenous-swarm-infernalist')!;
    const swarmExport = await generatePob2(ravenous);
    expect(swarmExport.xml).toContain('nameSpec="Bind Spectre"');
    expect(swarmExport.xml).toContain('skillId="SummonSpectrePlayer"');
    expect(swarmExport.xml).toContain('Implicits: 1');
    expect(swarmExport.xml).not.toContain('Gem &quot;Bind Spectre&quot; has no id');

    const spark = POE2_GUIDES.find((guide) => guide.id === 'spark-stormweaver')!;
    const sparkExport = await generatePob2(spark);
    expect(sparkExport.xml).toContain('quality="20"');

    const herald = POE2_GUIDES.find((guide) => guide.id === 'herald-of-chayula-acolyte-of-chayula')!;
    const heraldExport = await generatePob2(herald);
    expect(heraldExport.xml).toContain('<AttributeOverride strNodes="');
    expect(heraldExport.xml).toContain('dexNodes="');
    expect(heraldExport.xml).toContain('intNodes="');
    expect(heraldExport.xml).toContain('variantId="PlayerDefaultDaggerDagger"');
    expect(heraldExport.xml).toContain('skillId="MeleeDaggerDaggerPlayer"');
    expect(heraldExport.xml).not.toContain('variantId="PlayerDefaultDagger"');

    const djinn = POE2_GUIDES.find((guide) => guide.id === 'djinn-minion-disciple-of-varashta')!;
    const djinnExport = await generatePob2(djinn);
    expect(djinnExport.xml).toContain('nameSpec="Mark for Death I"');
    expect(djinnExport.xml).not.toContain('Gem &quot;Mark for Death I&quot; has no id');
  });

  it('a guide edit immediately changes the exported XML without stored code', async () => {
    const guide = structuredClone(POE2_GUIDES[0]);
    const before = await generatePob2(guide);
    const step = poe2OrderedSteps(guide)[0];
    step.label = 'Edited checkpoint';
    const after = await generatePob2(guide);
    expect(after.code).not.toEqual(before.code);
    expect(inflateSync(Buffer.from(after.code, 'base64url')).toString('utf8')).toContain('Edited checkpoint');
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
