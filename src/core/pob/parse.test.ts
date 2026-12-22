// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { parsePobXml } from './parse.ts';

const POB1_FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding>
  <Build level="12" className="Templar" ascendClassName="Guardian" mainSocketGroup="1"/>
  <Tree activeSpec="1">
    <Spec nodes="10" title="Lv 1 — Empty opening"/>
    <Spec nodes="10,20,30" title="Lv 12 — Absolution">
      <Sockets>
        <Socket nodeId="30" itemId="7"/>
      </Sockets>
    </Spec>
    <Spec nodes="10,20,30,40" title="Lv 28 — Absolution"/>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1" title="Lv 1 — Empty opening"/>
    <SkillSet id="2" title="Lv 12 — Absolution">
      <Skill slot="Body Armour" enabled="true">
        <Gem nameSpec="Absolution" level="4" quality="20" enabled="true"/>
        <Gem nameSpec="Added Lightning Damage" level="3" quality="0" enabled="true"/>
      </Skill>
      <Skill slot="Weapon 1" enabled="true">
        <Gem nameSpec="Holy Flame Totem" level="2" quality="0" enabled="true"/>
      </Skill>
      <Skill slot="Weapon 1" enabled="true">
        <Gem nameSpec="Clarity" level="1" quality="0" enabled="false"/>
      </Skill>
    </SkillSet>
    <SkillSet id="3" title="Lv 28 — Absolution">
      <Skill slot="Body Armour">
        <Gem nameSpec="Absolution" level="9" quality="0"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">Rarity: MAGIC
Guide target
Driftwood Wand
Item Level: 12
Sockets: R
Implicits: 0
+1 to Level of all Minion Skill Gems</Item>
    <Item id="2">Rarity: RARE
Doom Bite
Vaal Regalia
Item Level: 12
Implicits: 1
+10 to maximum Energy Shield
+25 to maximum Life</Item>
    <Item id="3">Rarity: UNIQUE
Tabula Rasa
Simple Robe
Item Level: 12
Implicits: 0
+1 to Level of all Skill Gems</Item>
    <Item id="4">Rarity: NORMAL
Medium Life Flask
Implicits: 0</Item>
    <Item id="5">Rarity: NORMAL
Small Mana Flask
Implicits: 0</Item>
    <Item id="6">Rarity: NORMAL
Quicksilver Flask
Implicits: 0</Item>
    <Item id="7">Rarity: RARE
Ghastly Eye Jewel
Item Level: 12
Implicits: 0
Minions deal 10% increased Damage</Item>
    <ItemSet id="1" title="Lv 1 — Empty opening"/>
    <ItemSet id="2" title="Lv 12 — Absolution">
      <Slot name="Weapon 1" itemId="1"/>
      <Slot name="Body Armour" itemId="2"/>
      <Slot name="Shield" itemId="3"/>
      <Slot name="Flask 1" itemId="4"/>
      <Slot name="Flask 2" itemId="5"/>
      <Slot name="Flask 3" itemId="6"/>
    </ItemSet>
    <ItemSet id="3" title="Lv 28 — Absolution">
      <Slot name="Body Armour" itemId="2"/>
    </ItemSet>
  </Items>
</PathOfBuilding>`;

describe('parsePobXml', () => {
  it('aligns matching PoB sets into steps and opens on step 1', () => {
    const build = parsePobXml(POB1_FIXTURE);
    expect(build.game).toBe('poe1');
    expect(build.title).toBe('Absolution Guardian');
    expect(build.className).toBe('Templar');
    expect(build.ascendancy).toBe('Guardian');
    expect(build.steps.map((step) => step.title)).toEqual([
      'Lv 1 — Empty opening',
      'Lv 12 — Absolution',
      'Lv 28 — Absolution',
    ]);
    expect(build.steps.map((step) => step.level)).toEqual([1, 12, 28]);
    expect(build.defaultStepId).toBe('step-1');
    expect(build.generatedByExileFoundry).toBe(false);
    expect(build.sourceTitle).toBeUndefined();
    expect(build.warnings).toEqual([]);

    const lv12 = build.steps[1]!;
    expect(lv12.treeNodes).toEqual([10, 20, 30]);
    expect(lv12.skills).toEqual([
      {
        slot: 'Body Armour',
        gems: [
          { name: 'Absolution', level: 4, quality: 20 },
          { name: 'Added Lightning Damage', level: 3, quality: 0 },
        ],
      },
      {
        slot: 'Weapon 1',
        gems: [{ name: 'Holy Flame Totem', level: 2, quality: 0 }],
      },
    ]);
    expect(lv12.mainSkill).toBe('Absolution');

    expect(lv12.gear).toEqual([
      {
        slot: 'Weapon 1',
        base: 'Driftwood Wand',
        rarity: 'MAGIC',
        ilvl: 12,
        mods: ['+1 to Level of all Minion Skill Gems'],
      },
      {
        slot: 'Body Armour',
        base: 'Vaal Regalia',
        name: 'Doom Bite',
        rarity: 'RARE',
        ilvl: 12,
        mods: ['+10 to maximum Energy Shield', '+25 to maximum Life'],
      },
      {
        slot: 'Weapon 2',
        base: 'Simple Robe',
        name: 'Tabula Rasa',
        rarity: 'UNIQUE',
        ilvl: 12,
        mods: ['+1 to Level of all Skill Gems'],
      },
    ]);
    expect(lv12.flasks).toEqual([
      { slot: 'life', name: 'Medium Life Flask' },
      { slot: 'mana', name: 'Small Mana Flask' },
      { slot: 'utility', name: 'Quicksilver Flask' },
    ]);
    expect(lv12.jewels).toEqual([
      {
        nodeId: 30,
        item: {
          slot: 'Jewel 1',
          base: 'Ghastly Eye Jewel',
          rarity: 'RARE',
          ilvl: 12,
          mods: ['Minions deal 10% increased Damage'],
        },
      },
    ]);
  });

  it('uses the one available skill/item set for every tree step without warning', () => {
    const build = parsePobXml(`<PathOfBuilding>
      <Build level="40" className="Witch" ascendClassName="None"/>
      <Tree activeSpec="1">
        <Spec title="Bossing" nodes="1,2"/>
        <Spec title="Mapping" nodes="1,2,3"/>
      </Tree>
      <Skills activeSkillSet="1"><SkillSet title="Default"><Skill slot="Body Armour"><Gem nameSpec="Fireball" level="10"/></Skill></SkillSet></Skills>
      <Items activeItemSet="1"><ItemSet title="Default"><Slot name="Body Armour" itemId="1"/></ItemSet><Item id="1">Rarity: NORMAL
Simple Robe</Item></Items>
    </PathOfBuilding>`);
    expect(build.steps).toHaveLength(2);
    expect(build.steps[0]!.skills[0]!.gems[0]!.name).toBe('Fireball');
    expect(build.steps[0]!.gear[0]!.slot).toBe('Body Armour');
    expect(build.steps[1]!.gear).toHaveLength(1);
    expect(build.warnings).toEqual([]);
    expect(build.title).toBe('Fireball');
    expect(build.steps.map((step) => step.level)).toEqual([40, 40]);
    expect(build.defaultStepId).toBe('step-1');
  });

  it('pairs unmatched set titles by position and reports one warning', () => {
    const build = parsePobXml(`<PathOfBuilding>
      <Build level="50" className="Ranger" ascendClassName="Deadeye"/>
      <Tree activeSpec="2"><Spec title="Tree A" nodes="1"/><Spec title="Tree B" nodes="2"/></Tree>
      <Skills activeSkillSet="2"><SkillSet title="Skills A"/><SkillSet title="Skills B"><Skill slot="Weapon 1"><Gem nameSpec="Lightning Arrow" level="20"/></Skill></SkillSet></Skills>
      <Items activeItemSet="1"><ItemSet title="Items A"/><ItemSet title="Items B"/></Items>
    </PathOfBuilding>`);
    expect(build.steps).toHaveLength(2);
    expect(build.warnings).toHaveLength(1);
    expect(build.warnings[0]).toContain('did not share titles');
    expect(build.defaultStepId).toBe('step-1');
    expect(build.steps[1]!.mainSkill).toBe('Lightning Arrow');
  });

  it('parses a PoE 2 code with labelled skill groups and weapon-set flags', () => {
    const build = parsePobXml(`<PathOfBuilding2>
      <Build className="Druid" ascendClassName="Oracle" level="1" mainSocketGroup="1"/>
      <Items activeItemSet="1"><Item id="1">Rarity: MAGIC
Voltaic Staff
Item Level: 2
Implicits: 1
Grants Skill: Level (1-20) Lightning Bolt
30% increased Spell Damage</Item><ItemSet id="1" title="Lv 1 — Entangle"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items>
      <Skills activeSkillSet="1"><SkillSet id="1" title="Lv 1 — Entangle"><Skill label="Vines" set1="true" set2="false" enabled="true"><Gem nameSpec="Entangle" level="1" quality="0"/><Gem nameSpec="Prolonged Duration I" level="1" quality="0"/></Skill></SkillSet></Skills>
      <Tree activeSpec="1"><Spec title="Lv 1 — Entangle" nodes="101,102"/></Tree>
    </PathOfBuilding2>`);
    expect(build.game).toBe('poe2');
    expect(build.className).toBe('Druid');
    expect(build.ascendancy).toBe('Oracle');
    expect(build.title).toBe('Entangle Oracle');
    expect(build.steps[0]!.skills).toEqual([
      {
        slot: 'Vines',
        weaponSets: [1],
        gems: [
          { name: 'Entangle', level: 1, quality: 0 },
          { name: 'Prolonged Duration I', level: 1, quality: 0 },
        ],
      },
    ]);
    expect(build.steps[0]!.gear[0]!.base).toBe('Voltaic Staff');
  });

  it('rejects empty, malformed and non-PoB XML with actionable messages', () => {
    expect(() => parsePobXml('')).toThrow('did not contain any Path of Building data');
    expect(() => parsePobXml('<PathOfBuilding><Build')).toThrow('malformed');
    expect(() => parsePobXml('<SomethingElse/>')).toThrow('not a Path of Building export');
    expect(() => parsePobXml('<PathOfBuilding><Build/></PathOfBuilding>')).toThrow('no passive tree sets');
  });
});
