import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';
import type { StoredFilterStatus } from '../filter/stored-filters.ts';

export type ManagedFileStatusKind =
  | 'current' | 'outdated' | 'missing' | 'permission' | 'problem'
  | 'checking' | 'unavailable' | 'disconnected';

const STATES: Record<ManagedFileStatusKind, { label: string; tone?: StoredFilterStatus }> = {
  current: { label: 'Up to date', tone: 'current' },
  outdated: { label: 'Update required', tone: 'outdated' },
  missing: { label: 'Not saved locally', tone: 'outdated' },
  permission: { label: 'Permission needed', tone: 'problem' },
  problem: { label: 'Needs attention', tone: 'problem' },
  checking: { label: 'Checking…' },
  unavailable: { label: 'Unavailable', tone: 'problem' },
  disconnected: { label: 'Not connected' },
};

/** The same status vocabulary, colors and glyphs as the stored-filter cards.
 * Only the button performs the action; the nested badge is presentational. */
export default function ManagedFileStatus({ status, onAction, actionLabel, disabled = false }: {
  status: ManagedFileStatusKind;
  onAction: () => void;
  actionLabel: string;
  disabled?: boolean;
}) {
  const { label, tone } = STATES[status];
  const inactive = disabled || status === 'checking' || status === 'unavailable';
  return (
    <button type="button" disabled={inactive} onClick={onAction}
      title={inactive ? label : actionLabel}
      aria-label={inactive ? label : `${label}: ${actionLabel}`}
      className="shrink-0 rounded-full text-[11px] leading-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 enabled:hover:brightness-125 disabled:cursor-default">
      {tone ? <StoredFileBadge status={tone}>{label}</StoredFileBadge>
        : <span className="inline-flex items-center gap-1 rounded-full border border-ink-600 px-2 py-1 text-[10px] text-zinc-400">{label}</span>}
    </button>
  );
}
