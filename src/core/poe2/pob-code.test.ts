import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  decodePoe2BuildCode,
  joinSlotsAndItems,
  tryDecodePoe2BuildCode,
} from './pob-code.ts';

function compressXml(xml: string): string {
  const deflated = deflateSync(Buffer.from(xml, 'utf8'));
  let binary = '';
  for (const byte of deflated) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const buildXml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build viewMode="TREE" className="Sorceress" characterLevelAutoMode="false" targetVersion="0_1" mainSocketGroup="1" ascendClassName="Chronomancer" level="42"/>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill mainActiveSkillCalcs="1" mainActiveSkill="1" enabled="true">
        <Gem count="1" variantId="Spark" nameSpec="Spark" level="10" quality="0" skillId="SparkPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SkillGemSpark" enabled="true"/>
        <Gem count="1" variantId="RapidCastingSupport" nameSpec="Rapid Casting I" level="1" quality="0" skillId="SupportRapidCastingPlayer" enableGlobal1="true" gemId="Metadata/Items/Gems/SupportGemArcaneTempo" enabled="true"/>
      </Skill>
      <Skill mainActiveSkill="1" enabled="false">
        <Gem nameSpec="Disabled Test Skill" level="5" enabled="true"/>
      </Skill>
      <Skill enabled="true"></Skill>
    </SkillSet>
    <SkillSet id="2">
      <Skill mainActiveSkill="1" enabled="true">
        <Gem nameSpec="Inactive Skill Set Gem" level="1" enabled="true"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="4">Rarity: MAGIC
Siphoning Wand
+1 to Level of all Spell Skills
15% increased Mana Regeneration Rate
Quality: +20%
Sockets: G-G
Synthesised Item
</Item>
    <Item id="1">Rarity: RARE
Lapis Amulet
Lapis Amulet
Item Level: 42
+20 to Intelligence
30% increased Mana Regeneration Rate</Item>
<Item id="5">Rarity: RARE
Hexer Mantle
Hexer's Robe
Item Level: 42
Requirements: Level 38, 42 Str, 42 Int
+80 to maximum Life
+24% to Fire Resistance</Item>
    <ItemSet id="1" title="Default">
      <Slot name="Weapon 1" itemId="4"/>
      <Slot name="Amulet" itemId="1"/>
      <Slot name="Body Armour" itemId="5"/>
    </ItemSet>
    <ItemSet id="2" title="Alternate">
      <Slot name="Weapon 1" itemId="4"/>
    </ItemSet>
  </Items>
  <Tree activeSpec="1">
    <Spec nodes="1579,1755" treeVersion="0_5" classId="7" ascendClassId="2"/>
  </Tree>
</PathOfBuilding2>`;

describe('PoB2 build code decoder', () => {
  it('decodes class, level, ascendancy, skills, items, slots and tree', async () => {
    const code = compressXml(buildXml);
    const build = await decodePoe2BuildCode(code);

    expect(build.className).toBe('Sorceress');
    expect(build.level).toBe(42);
    expect(build.ascendClassName).toBe('Chronomancer');
    expect(build.treeVersion).toBe('0_5');
    expect(build.classId).toBe('7');

    expect(build.skills).toEqual([
      { name: 'Spark', level: 10, quality: 0, enabled: true, role: 'main', group: 1, gemId: 'Metadata/Items/Gems/SkillGemSpark' },
      { name: 'Rapid Casting I', level: 1, quality: 0, enabled: true, role: 'support', group: 1, gemId: 'Metadata/Items/Gems/SupportGemArcaneTempo' },
      { name: 'Disabled Test Skill', level: 5, quality: 0, enabled: false, role: 'main', group: 2 },
    ]);
    expect(build.skills.some((skill) => skill.name === 'Inactive Skill Set Gem')).toBe(false);

    expect(build.items).toEqual([
      {
        id: '4', rarity: 'MAGIC', name: 'Siphoning Wand',
        modifiers: ['+1 to Level of all Spell Skills', '15% increased Mana Regeneration Rate'],
      },
      {
        id: '1', rarity: 'RARE', name: 'Lapis Amulet', itemLevel: 42,
        modifiers: ['+20 to Intelligence', '30% increased Mana Regeneration Rate'],
      },
      {
        id: '5', rarity: 'RARE', name: "Hexer's Robe", itemLevel: 42,
        requirements: 'Level 38, 42 Str, 42 Int',
        modifiers: ['+80 to maximum Life', '+24% to Fire Resistance'],
      },
    ]);
    expect(build.items[0]?.modifiers).not.toContain('Quality: +20%');
    expect(build.items[0]?.modifiers).not.toContain('Sockets: G-G');
    expect(build.items[0]?.modifiers).not.toContain('Synthesised Item');

    expect(build.slots).toEqual([
      { name: 'Weapon 1', itemId: '4' },
      { name: 'Amulet', itemId: '1' },
      { name: 'Body Armour', itemId: '5' },
    ]);
  });

  it('retains the skill group index so a main gem keeps its own supports', async () => {
    const xml = buildXml.replace(
      '<Skill mainActiveSkill="1" enabled="false">',
      '<Skill mainActiveSkill="1" enabled="true">',
    );
    const build = await decodePoe2BuildCode(compressXml(xml));
    const groups = new Map<number, { main: string[]; support: string[] }>();
    for (const skill of build.skills.filter((entry) => entry.enabled)) {
      const group = groups.get(skill.group) ?? { main: [], support: [] };
      group[skill.role].push(skill.name);
      groups.set(skill.group, group);
    }
    expect(groups.get(1)).toEqual({ main: ['Spark'], support: ['Rapid Casting I'] });
    expect(groups.get(2)).toEqual({ main: ['Disabled Test Skill'], support: [] });
    expect(groups.size).toBe(2);
  });

  it('joins slots to their items by id', async () => {
    const build = await decodePoe2BuildCode(compressXml(buildXml));
    const attached = joinSlotsAndItems(build);
    expect(attached).toHaveLength(3);
    expect(attached[0]).toMatchObject({
      slot: { name: 'Weapon 1' },
      item: { id: '4', name: 'Siphoning Wand' },
    });
    expect(attached[1]).toMatchObject({
      slot: { name: 'Amulet' },
      item: { id: '1', name: 'Lapis Amulet' },
    });
    expect(attached[2]).toMatchObject({
      slot: { name: 'Body Armour' },
      item: { id: '5', name: "Hexer's Robe" },
    });
  });

  it('uses only slots from the active item set', async () => {
    const xml = buildXml.replace('activeItemSet="1"', 'activeItemSet="2"');
    const build = await decodePoe2BuildCode(compressXml(xml));
    expect(build.slots).toEqual([{ name: 'Weapon 1', itemId: '4' }]);
  });

  it('decodes an active self-closing empty item set as an unequipped character', async () => {
    const xml = buildXml.replace(
      /<Items activeItemSet="1">[\s\S]*?<\/Items>/,
      '<Items activeItemSet="1"><ItemSet id="1" title="Default"/></Items>',
    );
    const build = await decodePoe2BuildCode(compressXml(xml));
    expect(build.items).toEqual([]);
    expect(build.slots).toEqual([]);
  });

  it('fails closed on an empty code', async () => {
    const result = await tryDecodePoe2BuildCode('');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('empty');
  });

  it('fails closed on invalid base64', async () => {
    const result = await tryDecodePoe2BuildCode('not-a-real-code!!!');
    expect(result.ok).toBe(false);
  });

  it('rejects non-base64url codes instead of accepting permissive base64', async () => {
    await expect(decodePoe2BuildCode('aa+_'))
      .rejects.toThrow('invalid base64url');
  });

  it('fails closed on XML without a Build element', async () => {
    const result = await tryDecodePoe2BuildCode(compressXml('<NoBuild/>'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('root is missing');
  });

  it('fails closed on incomplete XML and malformed gem identity', async () => {
    const incompleteRoot = buildXml.replace('</PathOfBuilding2>', '');
    await expect(decodePoe2BuildCode(compressXml(incompleteRoot)))
      .rejects.toThrow('root is missing');
    const missingGemIdentity = buildXml.replace('nameSpec="Spark"', 'nameSpec=""');
    await expect(decodePoe2BuildCode(compressXml(missingGemIdentity)))
      .rejects.toThrow('gem with invalid identity or level');
  });

  it('rejects mismatched nested tags instead of decoding partial evidence', async () => {
    const malformed = buildXml.replace('</Skills>', '</Items>');
    await expect(decodePoe2BuildCode(compressXml(malformed)))
      .rejects.toThrow('improperly nested');
  });

  it('fails closed on XML without a valid level', async () => {
    const bad = buildXml.replace('level="42"', 'level="0"');
    const result = await tryDecodePoe2BuildCode(compressXml(bad));
    expect(result.ok).toBe(false);
  });
});
