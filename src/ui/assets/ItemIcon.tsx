import type { ResolveAssetResult } from '../../core/assets/resolve.ts';
import AssetImage from './AssetImage.tsx';

export type ItemRarity = 'normal' | 'magic' | 'rare' | 'unique';

const RARITY_STYLE: Record<ItemRarity, { border: string; label: string }> = {
  normal: { border: 'border-[#3f4650]', label: 'Normal' },
  magic: { border: 'border-[#3f4f8f]', label: 'Magic' },
  rare: { border: 'border-[#7a6f2a]', label: 'Rare' },
  unique: { border: 'border-[#7a4a1f]', label: 'Unique' },
};

export default function ItemIcon({
  result,
  rarity,
  decorative = false,
  className = '',
  size = 48,
}: {
  result: ResolveAssetResult;
  rarity?: ItemRarity;
  decorative?: boolean;
  className?: string;
  size?: number;
}) {
  const style = rarity ? RARITY_STYLE[rarity] : undefined;
  return (
    <span className={`inline-flex rounded-sm ${style ? `border ${style.border} p-0.5` : ''} ${className}`}>
      {style && !decorative && <span className="sr-only">{style.label} item</span>}
      <AssetImage result={result} decorative={decorative} width={size} height={size} />
    </span>
  );
}
