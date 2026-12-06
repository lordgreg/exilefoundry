/**
 * Pinned official GGG tree exports approved by the owner for public fan-content
 * display under issue #265.
 *
 * Every entry binds a game, export kind, patch, immutable tag, commit and the
 * exact hashes of the export's root data files. The import cache is gitignored;
 * the deploy build bundles the manifest-verified files into the site. Commercial
 * use and asset conversion remain prohibited. See docs/licensing.md before
 * changing a pin or widening a use.
 */

export type OfficialTreeGame = 'poe1' | 'poe2';
export type OfficialTreeKind = 'passive' | 'atlas';

export type OfficialTreeAssetMode = 'individual-files' | 'spritesheet-pairs';

export interface PinnedSourceFile {
  readonly path: string;
  readonly sha256: string;
}

export interface OfficialTreeCategories {
  readonly present: readonly string[];
  readonly absent: readonly string[];
}

export interface OfficialTreeSource {
  readonly id: string;
  readonly game: OfficialTreeGame;
  readonly kind: OfficialTreeKind;
  readonly title: string;
  /** Canonical GitHub repository URL without a trailing `.git`. */
  readonly repository: string;
  readonly tag: string;
  readonly commit: string;
  readonly patch: string;
  readonly dataFile: string;
  readonly assetMode: OfficialTreeAssetMode;
  readonly sourceFiles: readonly PinnedSourceFile[];
  readonly categories: OfficialTreeCategories;
}

const ABSENT_CATEGORIES = Object.freeze([
  'item-icons',
  'gem-and-support-icons',
  'currency-icons',
  'class-illustrations',
  'character-portraits',
]);

function source(source: OfficialTreeSource): OfficialTreeSource {
  return Object.freeze({
    ...source,
    sourceFiles: Object.freeze(source.sourceFiles.map((file) => Object.freeze({ ...file }))),
    categories: Object.freeze({
      present: Object.freeze([...source.categories.present]),
      absent: Object.freeze([...source.categories.absent]),
    }),
  });
}

export const officialTreeSources: readonly OfficialTreeSource[] = Object.freeze([
  source({
    id: 'poe1-passive',
    game: 'poe1',
    kind: 'passive',
    title: 'Path of Exile 1 passive skill tree',
    repository: 'https://github.com/grindinggear/skilltree-export',
    tag: '3.30.0',
    commit: '550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3',
    patch: '3.30.0',
    dataFile: 'data.json',
    assetMode: 'individual-files',
    sourceFiles: [
      { path: 'data.json', sha256: '9686b969bbd744a77f13eeadc57bb71be5032b0ed22be1ee4dbf2025649ccab0' },
      { path: 'alternate.json', sha256: '58678ca257da55792bdef2601a0087e9d626b96d8ae742c151dbae3077cbaa2d' },
      { path: 'ruthless.json', sha256: '472417a63d8337d26f5708bdac9eee9a04e5fab9a2ecb8ed04a17a04ea4b6b52' },
      { path: 'ruthless-alternate.json', sha256: '9104f1496c314467b1494b5edfd16cc73e30beff10dc4a00fbedbc4b581c7d67' },
    ],
    categories: {
      present: [
        'passive-tree-data',
        'passive-node-spritesheets',
        'passive-node-icons',
        'tree-frames',
        'tree-lines',
        'tree-backgrounds',
        'group-backgrounds',
        'mastery-effects',
        'jewel-sockets',
        'ascendancy-sprites',
        'bloodline-sprites',
        'tattoo-effects',
        'class-start-backgrounds',
      ],
      absent: ABSENT_CATEGORIES,
    },
  }),
  source({
    id: 'poe1-atlas',
    game: 'poe1',
    kind: 'atlas',
    title: 'Path of Exile 1 Atlas skill tree',
    repository: 'https://github.com/grindinggear/atlastree-export',
    tag: '3.30.0',
    commit: 'd225501d7a3e52c991309116473908c284075e89',
    patch: '3.30.0',
    dataFile: 'data.json',
    assetMode: 'individual-files',
    sourceFiles: [
      { path: 'data.json', sha256: '15b995acbfca86dc81f9cef35b8ca231f5eee8c2b0cb29473b15b0388b62896f' },
      { path: 'league.json', sha256: '13974deba78fd99d65679346caa45a865461fbaf3c3bcdc24b2cbc7b7dac6dfe' },
      { path: 'ruthless.json', sha256: '4dc8e707da02fc5039671e8ec490ed5315ce8a384f5024cf6a4d08bc70142559' },
      { path: 'ruthless-league.json', sha256: '8febfece08bccfea3982e67811ccd3badb2dacf5b1d48753bff4d9a5a8e52fa4' },
    ],
    categories: {
      present: [
        'atlas-tree-data',
        'atlas-node-spritesheets',
        'atlas-node-icons',
        'atlas-frames',
        'atlas-lines',
        'atlas-backgrounds',
        'atlas-group-backgrounds',
        'atlas-mastery-effects',
        'atlas-wormhole-icons',
      ],
      absent: ABSENT_CATEGORIES,
    },
  }),
  source({
    id: 'poe2-passive',
    game: 'poe2',
    kind: 'passive',
    title: 'Path of Exile 2 passive skill tree',
    repository: 'https://github.com/grindinggear/poe2-skilltree-export',
    tag: '0.5.0',
    commit: '8d9b16743be1a43faa3cb150673a2335e66335a2',
    patch: '0.5.0',
    dataFile: 'data.json',
    assetMode: 'spritesheet-pairs',
    sourceFiles: [
      { path: 'data.json', sha256: '2b2ea598d492bdb02af7afcf4e897988440da6f55692199f42d5615b22c6386e' },
    ],
    categories: {
      present: [
        'passive-tree-data',
        'spritesheet-manifests',
        'passive-node-icons',
        'tree-frames',
        'tree-lines',
        'tree-backgrounds',
        'class-backgrounds',
        'group-backgrounds',
        'mastery-effects',
        'jewel-sockets',
      ],
      absent: Object.freeze([
        ...ABSENT_CATEGORIES,
        'standalone-skill-icons',
      ]),
    },
  }),
]);

export const officialTreeSourceIds: readonly string[] = Object.freeze(
  officialTreeSources.map(({ id }) => id),
);

export function findOfficialTreeSource(id: string): OfficialTreeSource | undefined {
  return officialTreeSources.find((sourceDefinition) => sourceDefinition.id === id);
}

export function requireOfficialTreeSource(id: string): OfficialTreeSource {
  const found = findOfficialTreeSource(id);
  if (!found) throw new Error(`Unknown official tree source "${id}"`);
  return found;
}
