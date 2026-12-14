import pins from './pins.json' with { type: 'json' };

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
    ...pins['poe1-passive'],
    dataFile: 'data.json',
    assetMode: 'individual-files',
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
    ...pins['poe1-atlas'],
    dataFile: 'data.json',
    assetMode: 'individual-files',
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
    ...pins['poe2-passive'],
    dataFile: 'data.json',
    assetMode: 'spritesheet-pairs',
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
