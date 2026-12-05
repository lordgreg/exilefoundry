import type { CSSProperties } from 'react';

export interface FilterLootPreviewItem {
  id: string;
  label: string;
  shown: boolean;
  style: CSSProperties;
}

const POSITIONS = [
  [20, 18], [52, 16], [82, 20], [16, 50], [46, 48], [76, 52],
  [18, 82], [48, 84], [78, 82],
] as const;

/** Shared compact loot overlay used by both game adapters in filter summaries. */
export default function FilterLootPreview({
  items,
  href,
  gameName,
  height = 'h-[340px]',
  countCaption = 'local preview',
  linkText = 'Open loot simulator ↗',
}: {
  items: readonly FilterLootPreviewItem[];
  href: string;
  gameName: string;
  height?: string;
  countCaption?: string;
  linkText?: string;
}) {
  const shown = items.filter((item) => item.shown).length;
  return (
    <a
      href={href}
      aria-label={`Open ${gameName} Loot simulator`}
      title={`Open ${gameName} Loot simulator`}
      className="group relative mt-4 block overflow-hidden rounded-xl border border-ink-700 bg-ink-950 bg-cover bg-center shadow-2xl transition-colors hover:border-ink-500"
      style={{ backgroundImage: `url(${import.meta.env.BASE_URL}demo-ground.png)` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/40" />
      <div className={`relative ${height}`}>
        {items.slice(0, POSITIONS.length).map((item, index) => {
          const [x, y] = POSITIONS[index]!;
          return (
            <span
              key={item.id}
              className={[
                'absolute max-w-[8.5rem] -translate-x-1/2 -translate-y-1/2 truncate rounded-sm border px-3 py-1 font-serif leading-tight shadow-[0_2px_8px_rgba(0,0,0,0.65)]',
                item.shown ? 'opacity-100' : 'border-dashed opacity-35 grayscale',
              ].join(' ')}
              style={{ left: `${x}%`, top: `${y}%`, ...item.style }}
              title={`${item.label}: ${item.shown ? 'shown' : 'hidden'} by this candidate`}
            >
              {item.label}
            </span>
          );
        })}
        <span className="absolute bottom-2 left-3 text-[10px] uppercase tracking-[0.16em] text-white/70">
          {shown}/{Math.min(items.length, POSITIONS.length)} shown · {countCaption}
        </span>
        <span className="absolute bottom-2 right-3 text-[10px] uppercase tracking-[0.16em] text-white/70 transition-colors group-hover:text-white">
          {linkText}
        </span>
      </div>
    </a>
  );
}
