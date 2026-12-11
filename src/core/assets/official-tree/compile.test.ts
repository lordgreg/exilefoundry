import { describe, expect, it } from 'vitest';
import {
  compilePoe2TreeGeometryFromOfficial,
  normalizeOfficialMarkup,
  normalizeOfficialStats,
  type OfficialTreeData,
  type OfficialTreeGeometrySource,
} from './compile.ts';

const source: OfficialTreeGeometrySource = {
  repository: 'https://github.com/grindinggear/poe2-skilltree-export',
  tag: '1.0.0',
  commit: 'b'.repeat(40),
  path: 'data.json',
  sha256: 'c'.repeat(64),
  gameVersion: '1.0.0',
};

const data = {
  tree: 'Default',
  classes: [
    {
      name: 'Witch',
      ascendancies: [
        { id: 'Witch1', name: 'Infernalist' },
        { id: 'Witch2', name: null },
      ],
    },
    { name: 'Ranger', ascendancies: [{ id: 'Ranger1', name: 'Deadeye' }] },
  ],
  groups: { 1: { x: 0, y: 0 } },
  nodes: {
    1: {
      skill: 1,
      name: 'WITCH',
      classStartIndex: [0],
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      x: 0,
      y: 0,
      out: ['2', '6'],
      connections: [{ to: '2', orbit: 1 }, { to: '6', orbit: 0 }],
    },
    2: {
      skill: 2,
      name: '[Spell] Damage',
      stats: [
        '10% increased [Spell] Damage\n+5 to [Intelligence]',
        'Grants Skill: <underline>{Void Illusion}',
      ],
      isNotable: true,
      group: 1,
      orbit: 1,
      orbitIndex: 0,
      x: 10,
      y: 0,
      out: ['1', '3', '5'],
    },
    3: {
      skill: 3,
      name: 'Spell Mastery',
      isMastery: true,
      group: 1,
      orbit: 1,
      orbitIndex: 1,
      x: 20,
      y: 0,
      out: ['2'],
    },
    5: {
      skill: 5,
      name: 'Ascendancy Start',
      ascendancyId: 'Witch1',
      isAscendancyStart: true,
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      x: 30,
      y: 0,
      out: ['6'],
      connections: [{ to: '6', orbit: 1 }],
    },
    6: {
      skill: 6,
      name: 'Ascendancy Node',
      ascendancyId: 'Witch1',
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      x: 40,
      y: 0,
      out: ['5', '7'],
    },
    7: {
      skill: 7,
      name: 'Other Ascendancy Node',
      ascendancyId: 'Ranger1',
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      x: 50,
      y: 0,
      out: ['6'],
    },
    8: {
      skill: 8,
      name: 'Life',
      group: 1,
      orbit: 2,
      orbitIndex: 0,
      x: 60,
      y: 0,
      out: ['9'],
      connections: [{ to: '9', orbit: 2 }],
    },
    9: {
      skill: 9,
      name: 'Life',
      group: 1,
      orbit: 2,
      orbitIndex: 1,
      x: 70,
      y: 0,
      out: ['8'],
    },
    10: {
      skill: 10,
      name: 'Unpositioned',
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      out: [],
    },
    11: {
      skill: 11,
      name: '',
      ascendancyId: 'Witch2',
      isAscendancyStart: true,
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      x: 80,
      y: 0,
      out: [],
    },
  },
} satisfies OfficialTreeData;

describe('official PoE 2 tree compiler', () => {
  it('normalises markup and keeps newline-separated stats as separate lines', () => {
    expect(normalizeOfficialStats([
      '10% increased [Spell] Damage\n+5 to [Intelligence]',
      'You are [Unaffected] by [Chill]',
      'Grants Skill: <underline>{Void Illusion}',
      '',
    ])).toEqual([
      '10% increased Spell Damage',
      '+5 to Intelligence',
      'You are Unaffected by Chill',
      'Grants Skill: Void Illusion',
    ]);
    expect(normalizeOfficialMarkup('[Jewel] Socket')).toBe('Jewel Socket');
    expect(normalizeOfficialMarkup('[SinisterJewelSockets|Sinister] [Jewel] Socket'))
      .toBe('Sinister Jewel Socket');
  });

  it('maps classes, ascendancies, mastery flags, class starts and connections', () => {
    const geometry = compilePoe2TreeGeometryFromOfficial(data, source);
    expect(geometry.game).toBe('poe2');
    expect(geometry.gameVersion).toBe('1.0.0');
    expect(geometry.source).toEqual(source);
    expect(geometry.scaleImage).toBe(1);
    expect(geometry.classes).toEqual([
      {
        name: 'Witch',
        ascendancies: [{ id: 'Witch1', name: 'Infernalist' }],
      },
      {
        name: 'Ranger',
        ascendancies: [{ id: 'Ranger1', name: 'Deadeye' }],
      },
    ]);
    expect(geometry.bounds).toEqual({ minX: 0, minY: 0, maxX: 70, maxY: 0 });
    expect(geometry.unpositionedNodes).toEqual([{ id: '10', name: 'Unpositioned' }]);
    expect(geometry.nodes.map((node) => node.id)).toEqual([
      '1', '2', '3', '5', '6', '7', '8', '9', '10',
    ]);
    // Witch2 is an unnamed ascendancy slot, so its nodes are placeholder-only.
    expect(geometry.nodes.some((node) => node.id === '11')).toBe(false);

    const start = geometry.nodes.find((node) => node.id === '1')!;
    expect(start.classesStart).toEqual(['Witch']);
    expect(start.ascendancyName).toBeNull();
    expect(start.connections).toEqual(['2', '6']);

    const notable = geometry.nodes.find((node) => node.id === '2')!;
    expect(notable.name).toBe('Spell Damage');
    expect(notable.stats).toEqual([
      '10% increased Spell Damage',
      '+5 to Intelligence',
      'Grants Skill: Void Illusion',
    ]);
    expect(notable.notable).toBe(true);

    const mastery = geometry.nodes.find((node) => node.id === '3')!;
    expect(mastery.onlyImage).toBe(true);

    const ascendancyStart = geometry.nodes.find((node) => node.id === '5')!;
    expect(ascendancyStart.ascendancyName).toBe('Infernalist');
    expect(geometry.nodes.find((node) => node.id === '7')!.ascendancyName).toBe('Deadeye');
  });

  it('keeps topology edges but omits class-start, mastery and cross-ascendancy edges from the renderer', () => {
    const geometry = compilePoe2TreeGeometryFromOfficial(data, source);
    expect(geometry.topologyEdges).toEqual([
      ['1', '2'],
      ['1', '6'],
      ['2', '5'],
      ['5', '6'],
      ['6', '7'],
      ['8', '9'],
    ]);
    expect(geometry.edges).toEqual([
      ['5', '6'],
      ['8', '9'],
    ]);
    expect(geometry.edgeOrbits).toEqual([1, 2]);
  });

  it('fails closed on duplicate node ids', () => {
    expect(() => compilePoe2TreeGeometryFromOfficial({
      ...data,
      nodes: {
        ...data.nodes,
        11: { skill: 2, name: 'Duplicate', group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0 },
      },
    }, source)).toThrow(/duplicate node id 2/);
  });
});
