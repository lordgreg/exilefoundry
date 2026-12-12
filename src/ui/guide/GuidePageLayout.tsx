import type { ReactNode } from 'react';
import type { StepViewRoot } from '../../core/builds/step-view.ts';
import GuideSectionNav, { type GuideSection } from '../build/GuideSectionNav.tsx';

/**
 * The shared guide page skeleton: two-column reading layout, one section nav,
 * and the game-supplied header and body. Each game keeps its own copy, sections
 * and panels; the page chrome is not duplicated.
 */
export default function GuidePageLayout({
  sections,
  roots,
  step,
  onSelect,
  header,
  children,
}: {
  sections: readonly GuideSection[];
  roots: readonly StepViewRoot[];
  step: string;
  onSelect: (id: string) => void;
  header: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-6xl px-5 py-10 pb-28 sm:px-8 lg:pb-10"
    >
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-10">
          <header>{header}</header>
          {children}
        </div>
        <GuideSectionNav sections={sections} roots={roots} step={step} onSelect={onSelect} />
      </div>
    </main>
  );
}
