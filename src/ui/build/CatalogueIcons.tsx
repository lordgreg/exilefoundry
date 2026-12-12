import type { CatalogueState } from '../builds-catalogue.ts';

/** Card/list glyphs shared by the PoE 1 and PoE 2 catalogue controls. */
export function ViewIcon({ view }: { view: 'cards' | 'list' }) {
  if (view === 'cards') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
        <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="0.7" fill="currentColor" />
        <rect x="9" y="1.5" width="5.5" height="5.5" rx="0.7" fill="currentColor" />
        <rect x="1.5" y="9" width="5.5" height="5.5" rx="0.7" fill="currentColor" />
        <rect x="9" y="9" width="5.5" height="5.5" rx="0.7" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
      <rect x="1.5" y="2" width="13" height="2.4" rx="0.7" fill="currentColor" />
      <rect x="1.5" y="6.8" width="13" height="2.4" rx="0.7" fill="currentColor" />
      <rect x="1.5" y="11.6" width="13" height="2.4" rx="0.7" fill="currentColor" />
    </svg>
  );
}

export function DirectionIcon({ direction }: { direction: CatalogueState['direction'] }) {
  return direction === 'desc' ? (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
      <path d="M8 2v10M4 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
      <path d="M8 14V4M4 8l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
