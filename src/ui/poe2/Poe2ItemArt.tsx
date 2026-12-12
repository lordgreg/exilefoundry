import { useState } from 'react';
import AssetPlaceholder from '../assets/AssetPlaceholder.tsx';
import { poe2ItemArtKey, poe2ItemArtUrl } from './poe2-item-art.ts';

/**
 * The original AI-generated art archetype behind a PoE 2 inventory item.
 * Normative game art is unavailable for PoE 2, so this is a labelled stand-in,
 * not a claim about the exact item's appearance.
 */
export default function Poe2ItemArt({
  item,
  className = '',
}: {
  item: { slot: string; base: string; rarity?: string };
  className?: string;
}) {
  const key = poe2ItemArtKey(item);
  const [failedKey, setFailedKey] = useState<string>();
  const src = failedKey === key ? undefined : poe2ItemArtUrl(key);

  if (!src) {
    return (
      <AssetPlaceholder
        descriptor={{
          game: 'poe2',
          entityType: 'item',
          alt: item.base,
          accessibleLabel: `${item.base} placeholder artwork`,
        }}
        decorative
        className={className}
      />
    );
  }

  return (
    <span
      className={`pointer-events-none ${className}`}
      data-poe2-art-key={key}
      aria-hidden
    >
      <img
        src={src}
        alt=""
        className="max-h-full max-w-full object-contain"
        loading="lazy"
        onError={() => setFailedKey(key)}
      />
    </span>
  );
}
