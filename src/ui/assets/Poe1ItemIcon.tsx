import { useState } from 'react';
import { poe1IconUrl } from '../../compiled-data/poe1-icons.ts';
import type { Poe1IconKind } from '../../core/assets/poe1-icons.ts';
import AssetPlaceholder from './AssetPlaceholder.tsx';

const FIT = {
  contain: 'object-contain',
  cover: 'object-cover',
} as const;

/**
 * One PoE 1 guide item's artwork, bundled from GGG's public CDN at import time.
 * Active-gem art is a wide banner with the gem on the right, so callers give
 * gems a wide box; gear and flasks keep their inventory proportions.
 */
export default function Poe1ItemIcon({
  kind,
  name,
  size = 48,
  width,
  height,
  fit = 'contain',
  decorative = false,
  className = '',
}: {
  kind: Poe1IconKind;
  name: string;
  size?: number;
  width?: number;
  height?: number;
  fit?: keyof typeof FIT;
  decorative?: boolean;
  className?: string;
}) {
  const [failedName, setFailedName] = useState<string>();
  const src = failedName === name
    ? undefined
    : poe1IconUrl(kind, name, import.meta.env.BASE_URL);
  const label = `${name} artwork`;

  if (!src) {
    return (
      <AssetPlaceholder
        descriptor={{
          game: 'poe1',
          entityType: kind === 'gem' ? 'skill' : 'item',
          alt: name,
          accessibleLabel: label,
        }}
        decorative={decorative}
        className={className}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: width ?? size, height: height ?? size }}
    >
      <img
        src={src}
        alt={decorative ? '' : label}
        aria-hidden={decorative || undefined}
        className={`h-full w-full rounded-sm ${FIT[fit]}`}
        loading="lazy"
        onError={() => setFailedName(name)}
      />
    </span>
  );
}
