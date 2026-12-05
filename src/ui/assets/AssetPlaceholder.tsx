import type { AssetDescriptor } from '../../core/assets/placeholders.ts';

const CATEGORY_GLYPHS: Record<string, string> = {
  item: '◇',
  attribute: '✦',
  skill: '✧',
  currency: '◈',
};

const GAME_MARKS = {
  poe1: 'Wraeclast',
  poe2: 'Wraeclast II',
} as const;

export default function AssetPlaceholder({
  descriptor,
  decorative = false,
  className = '',
}: {
  descriptor: Pick<AssetDescriptor, 'game' | 'entityType' | 'alt' | 'accessibleLabel'>;
  decorative?: boolean;
  className?: string;
}) {
  const glyph = CATEGORY_GLYPHS[descriptor.entityType.toLowerCase()] ?? '◇';
  return (
    <span
      className={`flex h-full w-full items-center justify-center overflow-hidden rounded-sm bg-[linear-gradient(45deg,#30343b_25%,transparent_25%,transparent_75%,#30343b_75%),linear-gradient(45deg,#30343b_25%,#20242a_25%,#20242a_75%,#30343b_75%)] bg-[length:12px_12px] bg-[position:0_0,6px_6px] text-gold-300 ${className}`}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `Artwork unavailable: ${descriptor.accessibleLabel || descriptor.alt} — ${GAME_MARKS[descriptor.game]}`}
      aria-hidden={decorative || undefined}
      title={decorative ? undefined : GAME_MARKS[descriptor.game]}
    >
      <span aria-hidden className="select-none text-[1.35em] leading-none">{glyph}</span>
    </span>
  );
}
