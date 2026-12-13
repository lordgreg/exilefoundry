import ItemArtwork from '../assets/ItemArtwork.tsx';
import { normalizedItemBase, type FallbackItem } from '../assets/item-art-fallback.ts';

/** Compatibility wrapper around the artwork component shared by both games. */
export default function Poe2ItemArt({ item, className = '' }: { item: FallbackItem; className?: string }) {
  return <ItemArtwork game="poe2" item={item} kind={item.rarity?.toUpperCase() === 'UNIQUE' ? 'unique' : 'base'}
    name={normalizedItemBase(item.base)} className={className} />;
}
