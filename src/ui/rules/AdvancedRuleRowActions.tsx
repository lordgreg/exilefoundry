import { useEffect, useRef, useState } from 'react';

/** Overflows a rule's reorder, duplicate and delete actions into a small menu. */
export default function AdvancedRuleRowActions({
  index,
  count,
  onMove,
  onDuplicate,
  onDelete,
}: {
  index: number;
  count: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const run = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`Rule ${index + 1} actions`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex size-7 items-center justify-center rounded text-sm leading-none text-zinc-400 transition-colors hover:bg-ink-800 hover:text-white"
      >
        ⋯
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`Rule ${index + 1} actions`}
          className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-ink-600 bg-ink-900 p-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            disabled={index === 0}
            onClick={() => run(() => onMove(index, -1))}
            className="block w-full rounded px-2 py-1 text-left text-[11px] text-zinc-300 hover:bg-ink-800 disabled:opacity-30"
          >
            Move up
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={index === count - 1}
            onClick={() => run(() => onMove(index, 1))}
            className="block w-full rounded px-2 py-1 text-left text-[11px] text-zinc-300 hover:bg-ink-800 disabled:opacity-30"
          >
            Move down
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => onDuplicate(index))}
            className="block w-full rounded px-2 py-1 text-left text-[11px] text-zinc-300 hover:bg-ink-800"
          >
            Duplicate
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => run(() => onDelete(index))}
            className="block w-full rounded px-2 py-1 text-left text-[11px] text-red-300 hover:bg-ink-800"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
