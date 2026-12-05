import { createEmptyRegistry } from '../../core/assets/compile.ts';
import type { AssetLocator } from '../../core/assets/permissions.ts';
import { resolveAsset } from '../../core/assets/resolve.ts';
import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import AssetImage from '../assets/AssetImage.tsx';

const placeholderRegistry = createEmptyRegistry({
  version: 'synthetic-poe2-skill-placeholders',
  generatedAt: '2026-12-03T00:00:00Z',
});
const noArtworkLocators: ReadonlyMap<string, AssetLocator> = new Map();
const displayOnly = ['display'] as const;

function resolveGemPlaceholder(name: string) {
  return resolveAsset(placeholderRegistry, noArtworkLocators, {
    game: 'poe2',
    entityType: 'skill',
    canonicalId: name,
    alt: `${name} — synthetic placeholder, not official artwork`,
    operations: displayOnly,
  });
}

export default function Poe2SkillAssets({
  skill,
}: {
  skill: Poe2BuildArtifact['skills'][number];
}) {
  return (
    <div className="min-w-0">
      <p className="flex min-w-0 items-center gap-1 font-medium text-zinc-100">
        <AssetImage result={resolveGemPlaceholder(skill.name)} decorative width={24} height={24} />
        <span className="min-w-0 break-words">{skill.name}</span>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-zinc-400">
        {skill.supports.length ? (
          skill.supports.map((support, index) => (
            <span key={`${support}-${index}`} className="inline-flex max-w-full items-center gap-1">
              <AssetImage result={resolveGemPlaceholder(support)} decorative width={20} height={20} />
              <span className="break-words">{support}</span>
              {index < skill.supports.length - 1 && <span aria-hidden>·</span>}
            </span>
          ))
        ) : <span>No supports listed</span>}
      </div>
      {skill.weaponSet !== null && (
        <p className="mt-1 text-xs text-zinc-400">Weapon set {skill.weaponSet}</p>
      )}
    </div>
  );
}
