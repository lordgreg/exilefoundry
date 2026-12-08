import { describe, expect, it } from 'vitest';
import ascendancies from '../../generated/poe1/ascendancies-full.json';
import poe1AscendancyNodeIds from './poe1-ascendancy-node-ids.json';
import {
  applyPoe2ExportGeometry,
  buildPoe1AscendancyPortrait,
  buildPoe1AscendancyTopology,
  buildPoe1TreeBackgrounds,
  buildPoe1TreeArtMap,
  buildPoe2AscendancyBackground,
  buildPoe2AscendancyTopology,
  buildPoe2CenterArt,
  buildPoe2CenterRings,
  buildPoe2TreeArtMap,
  poe2ClassStartRotation,
} from './officialTreeArtwork.ts';

const rect = { x: 2, y: 3, w: 12, h: 13 };

function poe1Sheet(filename: string, coords: Record<string, typeof rect>) {
  return { filename, w: 64, h: 64, coords };
}

function poe2Sheet(image: string, keys: readonly string[]) {
  return {
    frames: Object.fromEntries(keys.map((key) => [key, { frame: rect }])),
    meta: { image, size: { w: 64, h: 64 } },
  };
}

describe('official tree-art metadata adapters', () => {
  it('covers every authored PoE 1 ascendancy notable with a reviewed pinned skill ID', () => {
    const mapping = poe1AscendancyNodeIds.ascendancies as Record<string, Record<string, number>>;
    for (const [ascendancyId, ascendancy] of Object.entries(ascendancies.ascendancies)) {
      const notableIds = ascendancy.nodes.filter((node) => node.notable).map((node) => node.id);
      expect(Object.keys(mapping[ascendancyId] ?? {}).sort()).toEqual(notableIds.sort());
      expect(new Set(Object.values(mapping[ascendancyId] ?? {})).size)
        .toBe(notableIds.length);
    }
    expect(poe1AscendancyNodeIds.source)
      .toContain('550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3');
  });

  it('resolves a class portrait through the exact exported ascendancy name and ID', () => {
    const data = {
      nodes: {},
      classes: [{
        ascendancies: [
          { id: 'Elementalist', name: 'Elementalist' },
          { id: 'Raider', name: 'Warden' },
        ],
      }],
      sprites: {
        ascendancy: {
          '0.5': poe1Sheet('https://web.poecdn.com/image/ascendancy-4.webp', {
            ClassesElementalist: rect,
            ClassesRaider: { x: 16, y: 17, w: 12, h: 13 },
            ClassesSlayer: { x: 30, y: 30, w: 12, h: 13 },
          }),
        },
      },
    } as unknown as Parameters<typeof buildPoe1AscendancyPortrait>[0];

    expect(buildPoe1AscendancyPortrait(data, 'Elementalist')).toMatchObject({
      href: '/__official-assets/poe1-passive/assets/ascendancy-4.webp',
      x: 2,
      y: 3,
      width: 12,
      height: 13,
    });
    expect(buildPoe1AscendancyPortrait(data, 'Warden')).toMatchObject({
      x: 16,
      y: 17,
    });
    expect(buildPoe1AscendancyPortrait(data, 'unknown-name')).toBeUndefined();
  });

  it('maps PoE 1 active, inactive and mastery frames only to local file routes', () => {
    const icon = 'Art/Skill.png';
    const activeMastery = 'Art/MasteryActive.png';
    const inactiveMastery = 'Art/MasteryInactive.png';
    const sheet = (name: string, icons: string[]) =>
      poe1Sheet(`https://web.poecdn.com/image/passive-skill/${name}.jpg?digest=ignored`,
        Object.fromEntries(icons.map((key) => [key, rect])));
    const data = {
      nodes: {
        '10': { icon, isNotable: true, isBlighted: true },
        '11': {
          icon: 'Art/Mastery.png',
          isMastery: true,
          activeIcon: activeMastery,
          inactiveIcon: inactiveMastery,
        },
      },
      sprites: {
        notableActive: { '0.5': sheet('skills-4', [icon]) },
        notableInactive: { '0.5': sheet('skills-disabled-4', [icon]) },
        masteryActiveSelected: { '0.5': sheet('mastery-active-selected-4', [activeMastery]) },
        masteryInactive: { '0.5': sheet('mastery-disabled-4', [inactiveMastery]) },
        frame: {
          '0.5': sheet('frames-4', [
            'BlightedNotableFrameAllocated',
            'BlightedNotableFrameUnallocated',
            'PSSkillFrameActive',
            'PSSkillFrame',
          ]),
        },
      },
    } as unknown as Parameters<typeof buildPoe1TreeArtMap>[0];

    const frames = buildPoe1TreeArtMap(data);
    expect(frames.get('10')?.active).toMatchObject({
      href: '/__official-assets/poe1-passive/assets/skills-4.jpg',
      x: 2,
      y: 3,
      width: 12,
      height: 13,
    });
    expect(frames.get('10')?.inactive?.href)
      .toBe('/__official-assets/poe1-passive/assets/skills-disabled-4.jpg');
    expect(frames.get('10')?.active?.overlay?.href)
      .toBe('/__official-assets/poe1-passive/assets/frames-4.jpg');
    expect(frames.get('10')?.active?.overlay?.x).toBe(2);
    expect(frames.get('11')?.active?.href)
      .toBe('/__official-assets/poe1-passive/assets/mastery-active-selected-4.jpg');
    expect(frames.get('11')?.active?.overlay).toBeDefined();
    expect([...frames.values()].flatMap((node) => [node.active?.href, node.inactive?.href])
      .filter(Boolean).join(' ')).not.toContain('web.poecdn.com');
  });

  it('derives PoE 1 ascendancy positions, edges, and group backgrounds from pinned metadata', () => {
    const sheet = {
      filename: 'https://cdn.invalid/group.webp',
      w: 32,
      h: 32,
      coords: {
        PSGroupBackground1: { x: 0, y: 0, w: 12, h: 8 },
        PSGroupBackground2: { x: 12, y: 0, w: 10, h: 8 },
      },
    };
    const data = {
      nodes: {
        '7': {
          skill: 7, name: 'Ascendancy Start', stats: [], ascendancyName: 'Example',
          group: 4, orbit: 0, orbitIndex: 0, out: ['8'],
        },
        '8': {
          skill: 8, name: 'Example Notable', stats: ['A pinned stat'],
          ascendancyName: 'Example', group: 4, orbit: 1, orbitIndex: 1,
          isNotable: true, out: ['7'],
        },
        '9': {
          skill: 9, name: 'Other Ascendancy', ascendancyName: 'Other',
          group: 5, orbit: 1, orbitIndex: 2,
        },
      },
      groups: {
        '4': {
          x: 100,
          y: 200,
          background: { image: 'PSGroupBackground1', isHalfImage: true },
        },
        '5': {
          x: 300,
          y: 400,
          background: { image: 'PSGroupBackground2' },
        },
      },
      constants: { skillsPerOrbit: [1, 4], orbitRadii: [0, 10] },
      sprites: { groupBackground: { '0.5': sheet } },
    } as unknown as Parameters<typeof buildPoe1AscendancyTopology>[0];

    expect(buildPoe1AscendancyTopology(data, 'Example')).toMatchObject({
      nodes: [
        { id: 7, x: 100, y: 200 },
        { id: 8, x: 110, y: 200, notable: true },
      ],
      edges: [[7, 8]],
      backgrounds: [{ x: 100, y: 200, half: true }],
    });
    expect(buildPoe1TreeBackgrounds(data)).toEqual([
      {
        x: 100,
        y: 200,
        frame: {
          href: '/__official-assets/poe1-passive/assets/group.webp',
          sheetWidth: 32,
          sheetHeight: 32,
          x: 0,
          y: 0,
          width: 12,
          height: 8,
        },
        half: true,
      },
      {
        x: 300,
        y: 400,
        frame: {
          href: '/__official-assets/poe1-passive/assets/group.webp',
          sheetWidth: 32,
          sheetHeight: 32,
          x: 12,
          y: 0,
          width: 10,
          height: 8,
        },
        half: false,
      },
    ]);
  });

  it('maps PoE 2 regular and mastery states by exact icon key', () => {
    const skill = 'Art/skill.png';
    const mastery = 'Art/mastery.png';
    const data = {
      nodes: {
        'internal-notable': { skill: 20, icon: skill, isNotable: true },
        'internal-mastery': { skill: 21, isMastery: true, activeEffectImage: mastery },
        'internal-unmapped': { skill: 22, icon: 'Art/not-exported.png' },
        'internal-ascendancy': {
          skill: 23, icon: skill, isNotable: true, ascendancyId: 'Sorceress2',
        },
      },
    } as unknown as Parameters<typeof buildPoe2TreeArtMap>[0];
    const activeSkills = poe2Sheet('skills.webp', [`notableActive:${skill}`]);
    const inactiveSkills = poe2Sheet('skills-disabled.webp', [`notableInactive:${skill}`]);
    const activeMasteries = poe2Sheet('mastery-effect-active.webp', [`masteryEffectActive:${mastery}`]);
    const inactiveMasteries = poe2Sheet('mastery-effect-disabled.webp', [`masteryEffectInactive:${mastery}`]);
    const frameAtlas = poe2Sheet('frame.webp', [
      'frame:NotableFrameAllocated',
      'frame:NotableFrameUnallocated',
      'frame:AscendancyFrameNotableAllocated',
      'frame:AscendancyFrameNotableUnallocated',
      'frame:PSSkillFrameActive',
      'frame:PSSkillFrame',
    ]);

    const frames = buildPoe2TreeArtMap(
      data,
      activeSkills,
      inactiveSkills,
      activeMasteries,
      inactiveMasteries,
      frameAtlas,
    );
    expect(frames.get('20')?.active?.href)
      .toBe('/__official-assets/poe2-passive/assets/skills.webp');
    expect(frames.get('20')?.inactive?.href)
      .toBe('/__official-assets/poe2-passive/assets/skills-disabled.webp');
    expect(frames.get('20')?.active?.overlay?.href)
      .toBe('/__official-assets/poe2-passive/assets/frame.webp');
    expect(frames.get('23')?.active?.overlay?.href)
      .toBe('/__official-assets/poe2-passive/assets/frame.webp');
    expect(frames.get('21')?.active?.href)
      .toBe('/__official-assets/poe2-passive/assets/mastery-effect-active.webp');
    expect(frames.has('22')).toBe(false);
  });

  it('draws one root ring set, rotated to the selected class start', () => {
    const data = {
      classes: [
        { name: 'Witch', ascendancies: [] },
        { name: 'Warrior', ascendancies: [] },
      ],
      nodes: {
        a: { skill: 1, name: 'WITCH', x: 0, y: -1000, classStartIndex: [0] },
        b: { skill: 2, name: 'WARRIOR', x: -866, y: 500, classStartIndex: [1] },
      },
    } as unknown as Parameters<typeof buildPoe2CenterRings>[0];
    const atlas = {
      frames: {
        'startNode:MainCircle': { frame: { x: 2000, y: 0, w: 2000, h: 2000 } },
        'startNode:MainCircleActive': { frame: { x: 0, y: 0, w: 2000, h: 2000 } },
      },
      meta: {
        image: 'https://web.poecdn.com/image/group-background.webp?digest=ignored',
        scale: '0.5',
        size: { w: 4000, h: 2000 },
      },
    } as unknown as Parameters<typeof buildPoe2CenterRings>[1];

    expect(buildPoe2CenterRings(data, atlas, 'Witch')).toMatchObject({
      ring: {
        width: 4000,
        height: 4000,
        frame: { href: '/__official-assets/poe2-passive/assets/group-background.webp' },
      },
      highlight: { width: 4000, height: 4000, rotation: 0 },
    });
    // 150° from the origin plus 90° for the ring's top marker.
    expect(buildPoe2CenterRings(data, atlas, 'Warrior').highlight?.rotation).toBeCloseTo(240, 1);
    expect(buildPoe2CenterRings(data, atlas).highlight).toBeUndefined();
    expect(poe2ClassStartRotation(data, 'Unknown')).toBeUndefined();
  });

  it('resolves the base class art frame for the tree centre', () => {
    const atlas = {
      frames: {
        'classWarrior:Class0': { frame: { x: 0, y: 0, w: 1500, h: 1500 } },
        'classWarrior:Class1': { frame: { x: 1500, y: 0, w: 1500, h: 1500 } },
      },
      meta: {
        image: 'https://web.poecdn.com/image/background-warrior.webp?digest=ignored',
        scale: '0.5',
        size: { w: 3000, h: 3000 },
      },
    } as unknown as Parameters<typeof buildPoe2CenterArt>[0];

    expect(buildPoe2CenterArt(atlas, 'Warrior')).toEqual({
      width: 3000,
      height: 3000,
      frame: {
        href: '/__official-assets/poe2-passive/assets/background-warrior.webp',
        sheetWidth: 3000,
        sheetHeight: 3000,
        x: 0,
        y: 0,
        width: 1500,
        height: 1500,
      },
    });
    expect(buildPoe2CenterArt(atlas, 'Witch')).toBeUndefined();
  });

  it('selects the PoE 2 ascendancy art, not the base class frame', () => {
    const data = {
      classes: [
        {
          name: 'Witch',
          ascendancies: [
            { id: 'Witch1', name: 'Infernalist', offsetX: 4, offsetY: 1332 },
            { id: 'Witch2', name: 'Blood Mage', offsetX: 5, offsetY: 1332 },
          ],
        },
        {
          name: 'Sorceress',
          ascendancies: [
            { id: 'Sorceress1', name: 'Stormweaver', offsetX: -1.5, offsetY: 1332 },
            { id: 'Sorceress2', name: 'Chronomancer', offsetX: -2.5, offsetY: 1332 },
          ],
        },
      ],
      nodes: {},
    } as unknown as Parameters<typeof buildPoe2AscendancyBackground>[0];
    const atlas = (image: string, keys: readonly string[]) => ({
      frames: Object.fromEntries(keys.map((key, index) => [
        key,
        { frame: { x: index % 2 === 0 ? 0 : 1500, y: index < 2 ? 0 : 1500, w: 1500, h: 1500 } },
      ])),
      meta: {
        image: `https://web.poecdn.com/image/${image}.webp?digest=ignored`,
        scale: '0.5',
        size: { w: 3000, h: 3000 },
      },
    }) as unknown as Parameters<typeof buildPoe2AscendancyBackground>[1];

    // Class0 is the base class illustration; the first ascendancy starts at
    // Class1.
    expect(buildPoe2AscendancyBackground(
      data,
      atlas('background-witch', ['classWitch:Class0', 'classWitch:Class1', 'classWitch:Class2']),
      'Infernalist',
    )).toMatchObject({
      frame: { x: 1500, y: 0 },
    });
    expect(buildPoe2AscendancyBackground(
      data,
      atlas('background-witch', ['classWitch:Class0', 'classWitch:Class1', 'classWitch:Class2']),
      'Blood Mage',
    )).toMatchObject({
      width: 3000,
      height: 3000,
      offsetX: 5,
      offsetY: 1332,
      frame: {
        href: '/__official-assets/poe2-passive/assets/background-witch.webp',
        x: 0,
        y: 1500,
      },
    });
    expect(buildPoe2AscendancyBackground(
      data,
      atlas('background-sorceress', ['classSorceress:Class0', 'classSorceress:Class1', 'classSorceress:Class2']),
      'Chronomancer',
    )).toMatchObject({
      offsetX: -2.5,
      frame: expect.objectContaining({
        href: '/__official-assets/poe2-passive/assets/background-sorceress.webp',
        x: 0,
        y: 1500,
      }),
    });
    expect(buildPoe2AscendancyBackground(
      data,
      atlas('background-witch', ['classWitch:Class0', 'classWitch:Class1', 'classWitch:Class2']),
      'Unknown Ascendancy',
    )).toBeUndefined();
  });

  it('builds PoE 2 ascendancy topology from exact exported class and node IDs', () => {
    const data = {
      classes: [{ ascendancies: [{ id: 'Sorceress2', name: 'Chronomancer' }] }],
      nodes: {
        '10': {
          skill: 100,
          name: 'Chronomancer',
          ascendancyId: 'Sorceress2',
          isAscendancyStart: true,
          x: 1,
          y: 2,
          out: ['101', '201'],
        },
        'internal-11': {
          skill: 101,
          name: 'Time Manipulation',
          ascendancyId: 'Sorceress2',
          x: 3,
          y: 4,
          isNotable: true,
          stats: ['A measured effect'],
          out: ['10'],
        },
        'internal-20': {
          skill: 201,
          name: 'Other Ascendancy',
          ascendancyId: 'Sorceress1',
          x: 5,
          y: 6,
        },
      },
    } as unknown as Parameters<typeof buildPoe2AscendancyTopology>[0];

    expect(buildPoe2AscendancyTopology(data, 'Chronomancer')).toEqual({
      nodes: [
        {
          id: '100',
          x: 1,
          y: 2,
          name: 'Chronomancer',
          stats: [],
          notable: false,
          keystone: false,
          ascendancyName: 'Chronomancer',
        },
        {
          id: '101',
          x: 3,
          y: 4,
          name: 'Time Manipulation',
          stats: ['A measured effect'],
          notable: true,
          keystone: false,
          ascendancyName: 'Chronomancer',
        },
      ],
      edges: [['100', '101']],
    });
  });

  it('uses PoE 2 `skill` IDs for official main-tree positions and edges', () => {
    const data = {
      classes: [{ ascendancies: [{ id: 'Sorceress2', name: 'Chronomancer' }] }],
      nodes: {
        'normal-internal': {
          skill: 7,
          name: 'Official node name',
          x: 101,
          y: 202,
          stats: ['Official stat'],
          out: ['8'],
        },
        'asc-internal': {
          skill: 8,
          name: 'Chronomancer',
          x: 303,
          y: 404,
          ascendancyId: 'Sorceress2',
          out: ['7'],
        },
      },
    } as unknown as Parameters<typeof applyPoe2ExportGeometry>[0];
    const fallback = {
      bounds: { minX: 0, minY: 0, maxX: 20, maxY: 20 },
      nodes: [
        { id: '7', x: 10, y: 10, name: 'Old name', stats: [], notable: false, keystone: false },
        { id: '8', x: 20, y: 20, name: 'Old ascendancy', stats: [], notable: false, keystone: false },
      ],
      edges: [['7', '8']] as const,
      unpositionedNodes: [],
    };

    expect(applyPoe2ExportGeometry(data, fallback)).toMatchObject({
      bounds: { minX: 101, minY: 202, maxX: 303, maxY: 404 },
      nodes: [
        { id: '7', x: 101, y: 202, name: 'Official node name', stats: ['Official stat'] },
        { id: '8', x: 303, y: 404, ascendancyName: 'Chronomancer' },
      ],
      edges: [['7', '8']],
    });
  });

  it('uses the complete official node set and omits unverifiable fallback edges', () => {
    const data = {
      classes: [
        { name: 'Witch', ascendancies: [{ id: 'Sorceress2', name: 'Chronomancer' }] },
        { name: 'Sorceress', ascendancies: [] },
      ],
      nodes: {
        start: {
          skill: 7,
          name: 'WITCH',
          x: 100,
          y: 200,
          classStartIndex: [0, 1],
          out: ['10'],
        },
        ascendancy: {
          skill: 8,
          name: 'Chronomancer',
          x: 300,
          y: 400,
          ascendancyId: 'Sorceress2',
          out: ['7'],
        },
        officialOnly: {
          skill: 10,
          name: 'Added in official tree',
          x: 50,
          y: 60,
          out: ['7', '10'],
        },
      },
    } as unknown as Parameters<typeof applyPoe2ExportGeometry>[0];
    const fallback = {
      bounds: { minX: 0, minY: 0, maxX: 500, maxY: 500 },
      nodes: [
        { id: '7', x: 10, y: 10, name: 'Old start', stats: [], notable: false, keystone: false },
        { id: '8', x: 20, y: 20, name: 'Old ascendancy', stats: [], notable: false, keystone: false },
        { id: '99', x: 30, y: 30, name: 'Fallback-only', stats: [], notable: false, keystone: false },
      ],
      // Neither stale common-node links nor fallback-only links are canonical
      // once the pinned official export is loaded.
      edges: [['7', '8'], ['7', '99']] as const,
      unpositionedNodes: [],
    };

    const result = applyPoe2ExportGeometry(data, fallback);
    expect(result.bounds).toEqual({ minX: 50, minY: 60, maxX: 300, maxY: 400 });
    expect(result.nodes).toEqual([
      {
        id: '7',
        x: 100,
        y: 200,
        name: 'WITCH',
        stats: [],
        ascendancyName: null,
        classesStart: ['Witch', 'Sorceress'],
        notable: false,
        keystone: false,
      },
      {
        id: '8',
        x: 300,
        y: 400,
        name: 'Chronomancer',
        stats: [],
        ascendancyName: 'Chronomancer',
        classesStart: [],
        notable: false,
        keystone: false,
      },
      {
        id: '10',
        x: 50,
        y: 60,
        name: 'Added in official tree',
        stats: [],
        ascendancyName: null,
        classesStart: [],
        notable: false,
        keystone: false,
      },
      {
        id: '99',
        x: null,
        y: null,
        name: 'Fallback-only',
        stats: [],
        notable: false,
        keystone: false,
      },
    ]);
    expect(result.edges).toEqual([['10', '7'], ['7', '8']]);
    expect(result.unpositionedNodes).toEqual([{ id: '99', name: 'Fallback-only' }]);
  });
});
