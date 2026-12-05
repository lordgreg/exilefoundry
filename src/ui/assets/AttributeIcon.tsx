export type Attribute = 'strength' | 'dexterity' | 'intelligence';

const ATTRIBUTES: Record<Attribute, { label: string; glyph: string; tone: string }> = {
  strength: { label: 'Strength', glyph: 'STR', tone: 'text-red-300' },
  dexterity: { label: 'Dexterity', glyph: 'DEX', tone: 'text-green-300' },
  intelligence: { label: 'Intelligence', glyph: 'INT', tone: 'text-blue-300' },
};

export default function AttributeIcon({
  attribute,
  decorative = false,
  className = '',
  size = 32,
}: {
  attribute: Attribute;
  decorative?: boolean;
  className?: string;
  size?: number;
}) {
  const { label, glyph, tone } = ATTRIBUTES[attribute];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-current bg-ink-900 font-bold ${tone} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(9, size * 0.3) }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      title={decorative ? undefined : label}
    >
      <span aria-hidden>{glyph}</span>
    </span>
  );
}
