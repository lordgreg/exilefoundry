/** Pros/cons weighting shared by the PoE 1 and PoE 2 introductions. */
export function tradeoffClass(kind: 'pro' | 'con', weight = 2): string {
  if (kind === 'pro') {
    if (weight >= 3) return 'font-semibold text-emerald-200';
    if (weight === 2) return 'text-emerald-300/90';
    return 'text-emerald-400/70';
  }
  if (weight >= 3) return 'font-semibold text-rose-200';
  if (weight === 2) return 'text-rose-300/90';
  return 'text-rose-400/70';
}
