import { useEffect, useRef, useState } from 'react';
import type { StepViewRoot } from '../../core/builds/step-view.ts';
import { currentStep, stepRangeLabel } from '../../core/builds/step-view.ts';
import StepPicker from './StepPicker.tsx';

export interface GuideSection {
  id: string;
  label: string;
  /** True for a subsection of the preceding entry. */
  nested?: boolean;
}

function ContentsList({
  sections,
  activeSection,
  onJump,
  className,
}: {
  sections: readonly GuideSection[];
  activeSection: string;
  onJump: (id: string) => void;
  className: string;
}) {
  return (
    <ul className={className}>
      {sections.map(({ id, label, nested }) => {
        const active = activeSection === id;
        return (
          <li key={id} className={nested ? 'lg:pl-3' : ''}>
            <a
              href={`#${id}`}
              aria-current={active ? 'location' : undefined}
              onClick={(event) => {
                event.preventDefault();
                onJump(id);
              }}
              className={
                active
                  ? 'text-white underline-offset-2'
                  : 'underline-offset-2 hover:text-zinc-300 hover:underline'
              }
            >
              {label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The guide's sticky contents rail plus a compact mobile step bar. Both game
 * pages pass their own sections; the scroll tracker and step state are shared.
 *
 * On mobile the rail is a bottom sheet so the current step and every phase stay
 * one tap away at any scroll position instead of sitting after the whole guide.
 */
export default function GuideSectionNav({
  sections,
  roots,
  step,
  onSelect,
}: {
  sections: readonly GuideSection[];
  roots: readonly StepViewRoot[];
  step: string;
  onSelect: (id: string) => void;
}) {
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id ?? '');
  const selected = currentStep(roots, step);
  const selectedLabel = selected ? stepRangeLabel(selected) : 'Choose a step';
  const mobileMenu = useRef<HTMLDetailsElement | null>(null);
  const mobileSummary = useRef<HTMLElement | null>(null);
  const rail = useRef<HTMLElement | null>(null);

  // A step in another phase re-docks the rail at its first root header, so
  // Leveling and every phase before the open list stay visible instead of
  // ending up scrolled out above it.
  useEffect(() => {
    if (rail.current) rail.current.scrollTop = 0;
  }, [selected?.root]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      let current = sections[0]?.id ?? '';
      for (const { id } of sections) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 120) current = id;
        else break;
      }
      setActiveSection((previous) => (previous === current ? previous : current));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [sections]);

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const closeMobileMenu = () => {
    if (!mobileMenu.current) return;
    mobileMenu.current.open = false;
    mobileSummary.current?.focus();
  };

  return (
    <aside className="lg:order-none">
      <nav
        ref={rail}
        aria-label="Contents"
        className="hidden text-xs text-zinc-400 lg:sticky lg:top-[calc(var(--site-header-height)_+_0.5rem)] lg:block lg:max-h-[calc(100dvh_-_var(--site-header-height)_-_2rem)] lg:overflow-y-auto"
      >
        <div className="mb-5">
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            Your step
          </p>
          <StepPicker roots={roots} step={step} onSelect={onSelect} variant="menu" />
        </div>
        <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
          Contents
        </p>
        <ContentsList
          sections={sections}
          activeSection={activeSection}
          onJump={jump}
          className="flex flex-wrap gap-x-3 gap-y-1 lg:flex-col lg:gap-y-2"
        />
      </nav>

      <details
        ref={mobileMenu}
        onToggle={(event) => {
          if (!event.currentTarget.open) return;
          window.requestAnimationFrame(() => {
            mobileMenu.current
              ?.querySelector<HTMLElement>('[aria-current="step"]')
              ?.scrollIntoView({ block: 'nearest' });
          });
        }}
        className="group fixed inset-x-0 bottom-0 z-40 border-t border-ink-700 bg-ink-950/95 text-xs text-zinc-400 shadow-[0_-10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md lg:hidden"
      >
        <summary
          ref={mobileSummary}
          className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          <span className="min-w-0">
            <span className="block text-[9px] uppercase tracking-[0.18em] text-zinc-400">
              Your step
            </span>
            <span className="mt-0.5 block truncate text-[12px] font-medium text-gold-200">
              {selectedLabel}
            </span>
          </span>
          <span className="shrink-0 rounded border border-ink-600 px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-zinc-300 group-open:text-gold-300">
            Steps
          </span>
        </summary>
        <div className="absolute bottom-full left-0 right-0 max-h-[70dvh] overflow-y-auto border-t border-ink-700 bg-ink-950 p-4">
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            Your step
          </p>
          <StepPicker
            roots={roots}
            step={step}
            onSelect={(id) => {
              onSelect(id);
              closeMobileMenu();
            }}
            variant="menu"
          />
          <p className="mb-2 mt-4 text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            Contents
          </p>
          <ContentsList
            sections={sections}
            activeSection={activeSection}
            onJump={(id) => {
              jump(id);
              closeMobileMenu();
            }}
            className="flex flex-col gap-y-2"
          />
        </div>
      </details>
    </aside>
  );
}
