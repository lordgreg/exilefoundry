import { useEffect, useState } from 'react';
import { poe1IconUrl } from '../../compiled-data/poe1-icons.ts';
import type { Poe1IconKind } from '../../core/assets/poe1-icons.ts';
import AssetPlaceholder from './AssetPlaceholder.tsx';

/**
 * PoE 1 art sheets are not always one item. Gems ship the metal mounting and
 * the gem stone as separate frames; flasks ship the glass/emblem and the liquid
 * as separate frames. `composite` draws the stone or liquid (the third frame)
 * behind the mounting or glass (the first frame), which is how the game and the
 * wiki present one icon. A single-cell sheet is drawn whole.
 */
export type Poe1ArtFrames = 'single' | 'composite';

interface SheetLayout {
  readonly columns: number;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly sheetWidth: number;
  readonly sheetHeight: number;
}

/**
 * GGG item cells are square for gems and half-width for flasks, so both
 * composite sheets are three columns wide. A single-cell sheet is square.
 */
export function poe1ArtFrameColumns(width: number, height: number): number {
  return width > height * 1.2 ? 3 : 1;
}

function layoutFor(width: number, height: number): SheetLayout {
  const columns = poe1ArtFrameColumns(width, height);
  return {
    columns,
    frameWidth: width / columns,
    frameHeight: height,
    sheetWidth: width,
    sheetHeight: height,
  };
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
  const [layout, setLayout] = useState<SheetLayout>();
  const src = failedName === name
    ? undefined
    : poe1IconUrl(kind, name, import.meta.env.BASE_URL);
  const label = `${name} artwork`;

  useEffect(() => {
    if (!src || frames !== 'composite') return;
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (alive) setLayout(layoutFor(image.naturalWidth, image.naturalHeight));
    };
    image.onerror = () => {
      if (alive) setFailedName(name);
    };
    image.src = src;
    setLayout(undefined);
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

  if (frames === 'composite' && layout && layout.columns > 1) {
    return (
      <span className={`pointer-events-none overflow-hidden ${className}`} aria-hidden>
        <svg
          viewBox={`0 0 ${layout.frameWidth} ${layout.frameHeight}`}
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 h-full w-full"
        >
          {/* Stone or liquid behind, then the mounting or glass on top. */}
          {[2, 0].map((frame) => (
            <image
              key={frame}
              href={src}
              x={-frame * layout.frameWidth}
              y={0}
              width={layout.sheetWidth}
              height={layout.sheetHeight}
              preserveAspectRatio="none"
            />
          ))}
        </svg>
      </span>
    );
  }

  if (frames === 'composite' && !layout) {
    // Wait for the sheet size before cropping; an empty layer is less jarring
    // than flashing the uncropped strip.
    return <span className={`pointer-events-none overflow-hidden ${className}`} aria-hidden />;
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
