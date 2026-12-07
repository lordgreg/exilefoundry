import { useEffect, useState } from 'react';
import { poe1IconUrl } from '../../compiled-data/poe1-icons.ts';
import type { Poe1IconKind } from '../../core/assets/poe1-icons.ts';
import AssetPlaceholder from './AssetPlaceholder.tsx';

/**
 * PoE 1 art sheets are not always one item. Flasks ship a glass frame and a
 * liquid frame side by side; gems ship the skill icon and the gem stone side by
 * side. `pair` crops each half of the same sheet and overlays them, so the
 * item reads as one icon instead of two images next to each other.
 */
export type Poe1ArtFrames = 'single' | 'pair';

interface FrameSize {
  readonly width: number;
  readonly height: number;
}

export default function Poe1ItemArt({
  kind,
  name,
  frames = 'single',
  className = '',
}: {
  kind: Poe1IconKind;
  name: string;
  frames?: Poe1ArtFrames;
  className?: string;
}) {
  const [failedName, setFailedName] = useState<string>();
  const [sheet, setSheet] = useState<FrameSize>();
  const src = failedName === name
    ? undefined
    : poe1IconUrl(kind, name, import.meta.env.BASE_URL);
  const label = `${name} artwork`;

  useEffect(() => {
    if (!src || frames !== 'pair') return;
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (!alive) return;
      setSheet({ width: image.naturalWidth / 2, height: image.naturalHeight });
    };
    image.onerror = () => {
      if (alive) setFailedName(name);
    };
    image.src = src;
    setSheet(undefined);
    return () => {
      alive = false;
    };
  }, [src, name, frames]);

  if (!src) {
    return (
      <AssetPlaceholder
        descriptor={{
          game: 'poe1',
          entityType: kind === 'gem' ? 'skill' : 'item',
          alt: name,
          accessibleLabel: label,
        }}
        decorative
        className={className}
      />
    );
  }

  if (frames === 'pair') {
    return (
      <span className={`pointer-events-none overflow-hidden ${className}`} aria-hidden>
        {sheet && [0, 1].map((frame) => (
          <svg
            key={frame}
            viewBox={`0 0 ${sheet.width} ${sheet.height}`}
            preserveAspectRatio="xMidYMid meet"
            className="absolute inset-0 h-full w-full"
          >
            <image
              href={src}
              x={-frame * sheet.width}
              y={0}
              width={sheet.width * 2}
              height={sheet.height}
              preserveAspectRatio="none"
            />
          </svg>
        ))}
      </span>
    );
  }

  return (
    <span className={`pointer-events-none ${className}`} aria-hidden>
      <img
        src={src}
        alt=""
        className="max-h-full max-w-full object-contain"
        loading="lazy"
        onError={() => setFailedName(name)}
      />
    </span>
  );
}
