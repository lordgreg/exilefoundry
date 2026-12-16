import type { NotableProgressEntry } from '../../core/builds/notable-progression.ts';
import TreeNodeIcon from '../assets/TreeNodeIcon.tsx';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';

/**
 * All notables picked from the first step through the displayed step, in the
 * order they were taken. Clicking one focuses it without changing the zoom.
 */
export default function NotableProgressList({
  entries,
  onFocusNode,
  onHoverNode,
  treeArt,
}: {
  entries: readonly NotableProgressEntry[];
  onFocusNode?: (nodeId: number) => void;
  onHoverNode?: (nodeId: number | null, point?: { x: number; y: number }) => void;
  /** Optional game-scoped artwork resolved by the notable's exact node ID. */
  treeArt?: (nodeId: number, allocated: boolean) => TreeSpriteFrame | undefined;
}) {
  if (entries.length === 0) return null;

  return (
    <div className="rounded-md border border-ink-700 bg-ink-900/60 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
        Notable progression · {entries.length} picked
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
        Notables picked so far, in the order you take them. Click one to bring it
        into view.
      </p>
      <ol className="mt-2 overflow-hidden rounded-md border border-ink-700">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => onFocusNode?.(entry.id)}
              onMouseEnter={(event) =>
                onHoverNode?.(entry.id, { x: event.clientX, y: event.clientY })}
              onMouseMove={(event) =>
                onHoverNode?.(entry.id, { x: event.clientX, y: event.clientY })}
              onMouseLeave={() => onHoverNode?.(null)}
              className={`flex min-h-10 w-full items-center gap-2.5 border-b border-ink-700 px-2.5 py-1.5 text-left last:border-b-0 ${
                entry.addedNow ? 'bg-gold-400/[0.08]' : 'hover:bg-ink-800/70'
              }`}
            >
              <TreeNodeIcon frame={treeArt?.(entry.id, true)} size={32} />
              <span className="min-w-0 flex-1 truncate text-[12px] text-zinc-200">
                {entry.name}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
