import { useEffect, useState } from 'react';
import type { StepViewRoot } from '../../core/builds/stepView.ts';
import StepPicker from './StepPicker.tsx';

export interface GuideSection {
  id: string;
  label: string;
  /** True for a subsection of the preceding entry. */
  nested?: boolean;
}

/**
 * The guide's sticky contents rail: the step menu plus every section anchor.
 * Both game pages pass their own sections; the scroll tracker is identical.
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

  return (
    <aside className="order-first mb-6 lg:order-none lg:mb-0">
      <nav
        aria-label="Contents"
        className="lg:sticky lg:top-20 lg:mt-2 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto text-xs text-zinc-500"
      >
        <div className="mb-5">
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
            Your step
          </p>
          <StepPicker roots={roots} step={step} onSelect={onSelect} variant="menu" />
        </div>
        <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
          Contents
        </p>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 lg:flex-col lg:gap-y-2">
          {sections.map(({ id, label, nested }) => {
            const active = activeSection === id;
            return (
              <li key={id} className={nested ? 'lg:pl-3' : ''}>
                <a
                  href={`#${id}`}
                  aria-current={active ? 'location' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    document
                      .getElementById(id)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      </nav>
    </aside>
  );
}
