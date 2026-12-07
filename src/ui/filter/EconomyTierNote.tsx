import { ECONOMY } from '../../core/data/economy.ts';

/**
 * Generated presets rank rules by committed economy tiers. This note names the
 * league behind those tiers and makes clear they are a snapshot, not live prices.
 */
export default function EconomyTierNote({
  leagueName = ECONOMY.league.name,
}: {
  leagueName?: string;
}) {
  return (
    <p
      role="note"
      aria-label="Economy tier snapshot"
      className="mt-3 text-[11px] leading-relaxed text-zinc-400"
    >
      <span className="font-medium text-zinc-400">Economy snapshot:</span>{' '}
      {leagueName} tiers applied offline. Snapshot values, not live prices.
    </p>
  );
}
