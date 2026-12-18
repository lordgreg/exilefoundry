import metadata from './pob1-metadata.json';
import { inflateSync } from 'node:zlib';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';
import type { Build } from './types.ts';
import { generatePob1 } from './pob1-export.mjs';
import { enrichPoe1 } from '../../compiled-data/poe1-guide.ts';

const guides = Object.values(import.meta.glob('../../builds-poe1/*.json', {
  eager: true, import: 'default',
})).filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object' && 'measurements' in entry)
  .map((entry) => enrichPoe1(entry)) as Build[];

function parseXml(xml: string) {
  return new (new Window().DOMParser)().parseFromString(xml, 'application/xml');
}

describe('PoE1 browser PoB exports', () => {
  it('uses the live runtime pin without rewriting historical measurement provenance', async () => {
    const historical = structuredClone(guides[0]);
    historical.pipeline!.pobRef = 'v0.0.1';
    const original = JSON.stringify(historical);
    const result = await generatePob1(historical);
    expect(result.ref).toBe(metadata.ref);
    expect(JSON.stringify(historical)).toBe(original);
    historical.pipeline!.treeVersion = 'unsupported';
    await expect(generatePob1(historical)).rejects.toThrow(/tree version/);
  });

  it('round-trips every authored checkpoint with synchronized sets and an empty level-1 opening', async () => {
    expect(guides.length).toBeGreaterThan(0);
    for (const build of guides) {
      const result = await generatePob1(build);
      const xml = inflateSync(Buffer.from(result.code, 'base64url')).toString('utf8');
      expect(xml).toBe(result.xml);
      expect(result.ref).toBe(metadata.ref);
      const source = build.steps!.flatMap(root => root.sub).filter(step => build.measurements?.[step.id]);
      const openingAdded = build.measurements![source[0].id].level !== 1;
      const offset = Number(openingAdded);
      expect(result.checkpoint).toBe(openingAdded ? 'level-1' : source[0].id);
      expect(build).not.toHaveProperty('pob');
      const doc = parseXml(xml);
      expect(doc.documentElement.tagName).toBe('PathOfBuilding');
      expect(doc.querySelector('Build')?.getAttribute('level')).toBe('1');
      expect(doc.querySelector('Build')?.getAttribute('ascendClassName')).toBe('None');
      expect(doc.querySelector('Tree')?.getAttribute('activeSpec')).toBe('1');
      expect(doc.querySelector('Skills')?.getAttribute('activeSkillSet')).toBe('1');
      expect(doc.querySelector('Items')?.getAttribute('activeItemSet')).toBe('1');
      expect(doc.querySelector('Config')?.getAttribute('activeConfigSet')).toBe('1');
      const specs = Array.from(doc.querySelectorAll('Tree Spec'));
      const skills = Array.from(doc.querySelectorAll('Skills SkillSet'));
      const items = Array.from(doc.querySelectorAll('Items ItemSet'));
      const config = Array.from(doc.querySelectorAll('Config ConfigSet'));
      const pool = new Map(Array.from(doc.querySelectorAll('Items Item')).map((item) => [item.getAttribute('id'), item.textContent?.trim() ?? '']));
      expect(specs).toHaveLength(Object.keys(build.measurements ?? {}).length + offset);
      expect(items).toHaveLength(specs.length);
      expect(skills).toHaveLength(specs.length);
      expect(config).toHaveLength(specs.length);
      if (openingAdded) {
        expect(specs[0].getAttribute('nodes')?.split(',')).toHaveLength(1);
        expect(skills[0].children).toHaveLength(0);
        expect(items[0].children).toHaveLength(0);
      }
      for (const [index, step] of source.entries()) {
        const snapshot = build.measurements![step.id];
        const spec = specs[index + offset], skillSet = skills[index + offset], itemSet = items[index + offset], configSet = config[index + offset];
        const label = `${build.id}/${step.id}`;
        expect(result.steps[index + offset].id).toBe(step.id);
        expect(result.steps[index + offset].level).toBe(snapshot.level);
        for (const set of [skillSet, itemSet, configSet]) expect(set.getAttribute('title')).toBe(spec.getAttribute('title'));
        const nodes = spec.getAttribute('nodes')!.split(',').map(Number);
        const regular = snapshot.tree!.nodes.map(({id}) => id);
        const ascendancy = snapshot.ascendancyNodeIds!;
        // PoB includes a free ascendancy start only for an ascended character.
        const extras = nodes.filter((id) => !regular.includes(id) && !ascendancy.includes(id));
        expect(nodes).toEqual(expect.arrayContaining(regular.concat(ascendancy)));
        expect(extras, label).toHaveLength(ascendancy.length ? 1 : 0);
        expect(Number(spec.getAttribute('ascendClassId')) > 0).toBe(ascendancy.length > 0);

        const groups = Array.from(skillSet.querySelectorAll('Skill'));
        expect(groups).toHaveLength(snapshot.gems!.length);
        for (const [groupIndex, group] of snapshot.gems!.entries()) {
          const loaded = groups[groupIndex];
          expect(loaded.getAttribute('slot')).toBe(group.slot === 'Shield' ? 'Weapon 2' : group.slot);
          const gems = Array.from(loaded.querySelectorAll('Gem'));
          expect(gems).toHaveLength(group.gems.length);
          for (const [gemIndex, gem] of group.gems.entries()) {
            expect(gems[gemIndex].getAttribute('nameSpec')).toBe(gem.name);
            expect(gems[gemIndex].getAttribute('level')).toBe(String(gem.level));
            expect(gems[gemIndex].getAttribute('quality')).toBe(String(gem.quality ?? 0));
            expect(gems[gemIndex].getAttribute('gemId')).toBeTruthy();
            expect(gems[gemIndex].getAttribute('variantId')).toBeTruthy();
            const authored = step.gems?.find(candidate => candidate.slot === group.slot)?.gems
              .find(candidate => typeof candidate === 'object' && candidate.name === gem.name);
            if (authored && typeof authored === 'object' && 'skillPart' in authored) {
              expect(gems[gemIndex].getAttribute('skillPart')).toBe(String(authored.skillPart));
              expect(gems[gemIndex].getAttribute('skillPartCalcs')).toBe(String(authored.skillPart));
            }
          }
        }

        const slots = new Map(Array.from(itemSet.querySelectorAll('Slot')).map((item) => [item.getAttribute('name'), pool.get(item.getAttribute('itemId'))]));
        const sockets = new Map(Array.from(spec.querySelectorAll('Socket')).map((item) => [Number(item.getAttribute('nodeId')), pool.get(item.getAttribute('itemId'))]));
        for (const gear of build.gear?.[step.id] ?? []) {
          const treeJewel = snapshot.tree!.jewels?.find(({label}) => label === gear.slot);
          const equipped = treeJewel ? sockets.get(treeJewel.node) : slots.get(gear.slot === 'ring' ? 'Ring 2' : gear.slot);
          const match = (raw: string) => raw.includes(gear.base) && raw.includes('Rarity: ' + gear.rarity) && raw.includes('Item Level: ' + gear.ilvl);
          if (!equipped || !match(equipped)) {
            // The one authored three-ring conflict cannot equip every item; retain its other ring in pool.
            expect(build.id).toBe('meta-storm-burst-repulsion-hierophant');
            expect(gear.slot).toBe('Ring 2');
            expect([...pool.values()].some(match)).toBe(true);
            expect(result.warnings.some(warning => warning.includes('competing equipment'))).toBe(true);
          } else if (gear.rarity !== 'UNIQUE') {
            for (const mod of gear.mods) expect(equipped).toContain(mod);
            for (const {mod} of gear.implicits ?? []) expect(equipped).toContain(mod);
          }
        }
        for (const [flaskIndex, flask] of snapshot.flasks!.entries()) {
          expect(slots.get('Flask ' + (flaskIndex + 1))).toContain(flask.name);
        }
        const { major, minor } = build.pantheon;
        expect(configSet.querySelector('Input[name="pantheonMajorGod"]')?.getAttribute('string')).toBe(major === 'brineking' ? 'TheBrineKing' : major[0].toUpperCase() + major.slice(1));
        expect(configSet.querySelector('Input[name="pantheonMinorGod"]')?.getAttribute('string')).toBe(minor[0].toUpperCase() + minor.slice(1));
        expect(configSet.querySelector('Input[name="bandit"]')?.getAttribute('string')).toBe(build.bandit === 'kill-all' ? 'None' : build.bandit[0].toUpperCase() + build.bandit.slice(1));
      }
    }
  });

  it('equips explicitly authored swap weapons, retaining the primary set and distinct socket groups', async () => {
    const build = structuredClone(guides[0]);
    const step = build.steps!.flatMap(root => root.sub).find(entry => build.measurements?.[entry.id])!;
    const snapshot = build.measurements![step.id];
    const stepGear = build.gear?.[step.id] ?? [];
    const main = stepGear.find(item => item.slot === 'Weapon 1')!;
    const gem = snapshot.gems!.flatMap(group => group.gems)[0]!;
    stepGear.push(
      { slot: 'Weapon 1 Swap', base: 'Convoking Wand', ilvl: 68, budget: main.budget, rarity: 'NORMAL', mods: [] },
      { slot: 'Weapon 2 Swap', base: 'Chiming Spirit Shield', ilvl: 68, budget: main.budget, rarity: 'NORMAL', mods: [] },
    );
    snapshot.gems!.push(
      { slot: 'Weapon 1 Swap', gems: [gem] },
      { slot: 'Weapon 2 Swap', gems: [gem] },
    );
    const result = await generatePob1(build);
    const doc = parseXml(result.xml);
    const index = result.steps.findIndex(entry => entry.id === step.id);
    const itemSet = doc.querySelectorAll('Items ItemSet')[index];
    const pool = new Map(Array.from(doc.querySelectorAll('Items Item')).map(item => [item.getAttribute('id'), item.textContent?.trim() ?? '']));
    const slots = new Map(Array.from(itemSet.querySelectorAll('Slot')).map(slot => [slot.getAttribute('name'), pool.get(slot.getAttribute('itemId'))]));
    expect(itemSet.getAttribute('useSecondWeaponSet')).toBe('false');
    expect(slots.get('Weapon 1')).toContain(main.base);
    expect(slots.get('Weapon 1 Swap')).toContain('Convoking Wand');
    expect(slots.get('Weapon 2 Swap')).toContain('Chiming Spirit Shield');
    expect(slots.get('Weapon 1 Swap')).toContain('Sockets: ');
    expect(slots.get('Weapon 2 Swap')).toContain('Sockets: ');
    expect(result.warnings.some(warning => warning.includes('Swap: no PoB equipment slot'))).toBe(false);
    const skillSet = doc.querySelectorAll('Skills SkillSet')[index];
    for (const slot of ['Weapon 1 Swap', 'Weapon 2 Swap']) {
      expect(skillSet.querySelector(`Skill[slot="${slot}"] Gem`)?.getAttribute('nameSpec')).toBe(gem.name);
    }
  });

  it('reflects an edited canonical checkpoint without regenerating stored codes', async () => {
    const build = structuredClone(guides[0]);
    const before = await generatePob1(build);
    const [stepId] = Object.entries(build.measurements!)[0]!;
    const stepGear = build.gear![stepId]!;
    stepGear[0].mods.push('+1 to maximum Life');
    const after = await generatePob1(build);
    expect(after.code).not.toBe(before.code);
    expect(after.xml).toContain('+1 to maximum Life');
  });
});
