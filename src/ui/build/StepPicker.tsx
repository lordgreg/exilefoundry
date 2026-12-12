import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { stepRangeLabel } from '../../core/builds/step-view.ts';
import type { StepViewStep } from '../../core/builds/step-view.ts';

type PickerStep = StepViewStep | { id: string; label: string };
type PickerRoot = { id: string; label: string; steps: readonly PickerStep[] };
const stepLabel = (entry: PickerStep) => 'label' in entry ? entry.label : stepRangeLabel(entry);

function StepRow({
  entry,
  active,
  onSelect,
  rowRef,
}: {
  entry: PickerStep;
  active: boolean;
  onSelect: (id: string) => void;
  rowRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={active ? rowRef : undefined}
      type="button"
      aria-current={active ? 'step' : undefined}
      onClick={() => onSelect(entry.id)}
      className={
        active
          ? 'flex w-full items-center justify-between gap-2 rounded-md border border-gold-400/40 bg-gold-400/10 px-2.5 py-1.5 text-left text-[11px] font-medium text-gold-200'
          : 'flex w-full items-center justify-between gap-2 rounded-md border border-transparent px-2.5 py-1.5 text-left text-[11px] text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-zinc-200'
      }
    >
      <span className="truncate">{stepLabel(entry)}</span>
    </button>
  );
}

/**
 * Root-first step navigation. The guide gets the full vertical menu; the
 * sticky aside uses the same component with the inactive roots collapsed.
 *
 * In the aside's narrow rail the open root's rows scroll inside a bounded
 * box, so all three root headers stay reachable while reading a long phase,
 * and the selected row is kept in view.
 */
export default function StepPicker({
  roots,
  step,
  onSelect,
  variant = 'guide',
}: {
  roots: readonly PickerRoot[];
  step: string;
  onSelect: (id: string) => void;
  variant?: 'guide' | 'menu';
}) {
  const currentRoot = roots.find((root) => root.steps.some((entry) => entry.id === step));
  const [openRoot, setOpenRoot] = useState<string | null>(currentRoot?.id ?? null);
  const activeRow = useRef<HTMLButtonElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenRoot(currentRoot?.id ?? null);
  }, [currentRoot?.id]);

  useEffect(() => {
    if (variant !== 'menu') return;
    // Reveal the selected row by scrolling the bounded list itself. Calling
    // `scrollIntoView` here would also scroll the rail and the page, which
    // pushed the Leveling and Maps headers under the sticky site header.
    const box = list.current;
    const row = activeRow.current;
    if (!box || !row) return;
    const boxRect = box.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < boxRect.top) {
      box.scrollTop -= boxRect.top - rowRect.top;
    } else if (rowRect.bottom > boxRect.bottom) {
      box.scrollTop += rowRect.bottom - boxRect.bottom;
    }
  }, [step, openRoot, variant]);

  return (
    <div className={variant === 'guide' ? 'rounded-lg border border-ink-700 bg-ink-900/40 p-2' : ''}>
      <div className="space-y-1">
        {roots.map((root) => {
          const open = openRoot === root.id;
          const activeRoot = currentRoot?.id === root.id;
          return (
            <div key={root.id}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => {
                  if (open) {
                    if (!activeRoot) setOpenRoot(null);
                    return;
                  }
                  setOpenRoot(root.id);
                  if (!activeRoot) onSelect(root.steps[0]!.id);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-md border border-transparent px-2.5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-ink-800/70 hover:text-zinc-200 ${
                  activeRoot ? 'text-zinc-300' : 'text-zinc-400'
                }`}
              >
                <span>{root.label}</span>
                <span className="text-[10px] font-normal normal-case tracking-normal text-zinc-400">
                  {activeRoot ? stepLabel(currentRoot!.steps.find((entry) => entry.id === step)!) : `${root.steps.length}`}
                </span>
              </button>
              {open && (
                // No gap between the rows: a gap is a band where nothing is
                // hovered, and the pointer crosses it on the way from one step
                // to the next. The menu rail bounds the list so the root
                // headers above and below never scroll out of reach.
                <div
                  ref={list}
                  className={`mt-1 space-y-0 border-l border-ink-700 pl-2 ${
                    variant === 'menu' ? 'max-h-48 overflow-y-auto overscroll-contain' : ''
                  }`}
                >
                  {root.steps.map((entry) => (
                    <StepRow
                      key={entry.id}
                      entry={entry}
                      active={entry.id === step}
                      onSelect={onSelect}
                      rowRef={activeRow}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
