import { useEffect, useState, type ReactNode } from 'react';
import { poe1IconUrl } from '../../compiled-data/poe1-icons.ts';
import { poe2IconUrl } from '../../compiled-data/poe2-icons.ts';
import type { GameId } from '../../core/games/types.ts';
import { itemArtFallbackKey, itemArtFallbackUrl, officialItemArtMatchesSlot, type FallbackItem, type ItemArtKey } from './item-art-fallback.ts';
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

export default function ItemArtwork({
  game = 'poe1',
  kind,
  name,
  officialName = name,
  item,
  fallbackKey,
  compactLabel = false,
  lastResort,
  frames = 'single',
  className = '',
}: {
  game?: GameId;
  kind: Poe1IconKind;
  name: string;
  /** A pinned exact source ID; null explicitly disables uncertain official lookup. */
  officialName?: string | null;
  item?: FallbackItem;
  fallbackKey?: ItemArtKey;
  /** Gem sockets keep the label legible without widening or covering the icon. */
  compactLabel?: boolean;
  /** Original synthetic art retained only when all image candidates fail. */
  lastResort?: ReactNode;
  frames?: Poe1ArtFrames;
  className?: string;
}) {
  const [failedOfficial, setFailedOfficial] = useState<string>();
  const [failedFallback, setFailedFallback] = useState<ItemArtKey>();
  const [layout, setLayout] = useState<SheetLayout>();
  const compatible = !item || officialItemArtMatchesSlot(game, item);
  const official = compatible && officialName !== null
    ? (game === 'poe1' ? poe1IconUrl : poe2IconUrl)(kind, officialName, import.meta.env.BASE_URL)
    : undefined;
  const src = official === failedOfficial ? undefined : official;
  const key = fallbackKey ?? (item ? itemArtFallbackKey(game, item) : undefined);
  const fallbackSrc = key && failedFallback !== key ? itemArtFallbackUrl(key) : undefined;
  const label = `${name} artwork`;
  const reason = !compatible ? 'incompatible-metadata' : official ? 'official-image-unavailable' : 'no-official-artwork';
  const fallbackLabel = compatible ? 'AI-generated placeholder art, not official game art'
    : 'AI-generated placeholder art: the pinned item metadata does not match this equipment slot';

  useEffect(() => {
    if (!src || frames !== 'composite') return;
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (alive) setLayout(layoutFor(image.naturalWidth, image.naturalHeight));
    };
    image.onerror = () => {
      if (alive) setFailedOfficial(src);
    };
    image.src = src;
    setLayout(undefined);
    return () => {
      alive = false;
    };
  }, [src, name, frames]);

  if (!src && fallbackSrc && key) {
    return (
      <>
        <span className={`pointer-events-none ${className}`} aria-hidden data-artwork-status="ai" data-art-key={key} data-artwork-reason={reason}>
          <img src={fallbackSrc} alt="" className="max-h-full max-w-full object-contain" loading="lazy"
            onError={() => setFailedFallback(key)} />
        </span>
        <span className={compactLabel
          ? 'pointer-events-none absolute right-0 top-0 z-20 rounded bg-[#090c12]/80 px-[1px] text-[6px] font-semibold leading-none text-white/75'
          : 'pointer-events-none absolute right-1 top-1 z-20 text-[6px] uppercase tracking-[0.08em] text-white/40'}
          aria-label={compactLabel ? 'AI generated' : undefined}
          title={fallbackLabel}>{compactLabel ? 'AI' : 'AI generated'}</span>
      </>
    );
  }

  if (!src) {
    // The marker makes a genuinely uncovered item observable in coverage tests.
    return (
      <span className="contents" data-artwork-status="missing" data-artwork-name={name} data-artwork-game={game} data-artwork-reason={reason}>
        {lastResort ?? <AssetPlaceholder
          descriptor={{
            game,
            entityType: kind === 'gem' ? 'skill' : 'item',
            alt: name,
            accessibleLabel: label,
          }}
          decorative
          className={className}
        />}
      </span>
    );
  }

  if (frames === 'composite' && layout && layout.columns > 1) {
    return (
      <span className={`pointer-events-none overflow-hidden ${className}`} aria-hidden data-artwork-status="official">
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
    return <span className={`pointer-events-none overflow-hidden ${className}`} aria-hidden data-artwork-status="official" />;
  }

  return (
    <span className={`pointer-events-none ${className}`} aria-hidden data-artwork-status="official">
      <img
        src={src}
        alt=""
        className="max-h-full max-w-full object-contain"
        loading="lazy"
        onError={() => setFailedOfficial(src)}
      />
    </span>
  );
}
