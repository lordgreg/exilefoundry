import type { ComponentProps, ReactNode } from 'react';
import PresetSummaryCard from '../PresetSummaryCard.tsx';
import ThemePreview from '../filter-simulator/ThemePreview.tsx';

export interface FilterSummaryChip {
  label: string;
  tone?: 'default' | 'gold';
}

/** The selected-filter summary both game adapters render above the preview. */
export default function FilterSummaryPanel({
  eyebrow,
  title,
  description,
  backgroundImage,
  chips,
  economyNote,
  share,
  preview,
}: {
  eyebrow: string;
  title: string;
  description: string;
  backgroundImage?: string;
  chips: readonly FilterSummaryChip[];
  economyNote?: ReactNode;
  /** Copy/import surface rendered below the summary chips. */
  share?: ReactNode;
  preview: ComponentProps<typeof ThemePreview> | null;
}) {
  return (
    <div className="min-w-0 space-y-6">
      <PresetSummaryCard
        eyebrow={eyebrow}
        title={title}
        description={description}
        {...(backgroundImage ? { backgroundImage } : {})}
      >
        <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
          {chips.map((chip, index) => (
            <span
              key={`${chip.label}-${index}`}
              className={
                chip.tone === 'gold'
                  ? 'rounded-full border border-gold-400/50 px-2 py-0.5 text-gold-300'
                  : 'rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300'
              }
            >
              {chip.label}
            </span>
          ))}
        </div>
        {economyNote}
        {share}
      </PresetSummaryCard>
      {preview && <ThemePreview {...preview} />}
    </div>
  );
}
