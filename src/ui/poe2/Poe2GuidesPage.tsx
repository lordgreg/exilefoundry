import { useEffect, useState } from 'react';
import GuidePageShell from '../guide/GuidePageShell.tsx';
import CataloguePage from '../catalogue/CataloguePage.tsx';
import { getPoe2Guide, POE2_GUIDES, type Poe2Guide } from '../../compiled-data/poe2Guides.ts';

export function parsePoe2GuideHash(hash: string): {
  buildId: string | null;
  stepId: string | null;
} {
  const parts = hash.replace(/^#/, '').split('&').filter(Boolean);
  const buildPart = parts.find((part) => part.startsWith('build='));
  const stepPart = parts.find((part) => part.startsWith('step='));
  const decode = (value: string | undefined) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  };
  return {
    buildId: decode(buildPart?.slice('build='.length)),
    stepId: decode(stepPart?.slice('step='.length)),
  };
}

export function guideAnchorHash(buildId: string, stepId?: string): string {
  return `#build=${encodeURIComponent(buildId)}${stepId ? `&step=${encodeURIComponent(stepId)}` : ''}`;
}

function GuidePage({ guide, stepId }: { guide: Poe2Guide; stepId: string | null }) {
  const step = guide.steps.find((entry) => entry.id === stepId) ?? guide.steps[0];

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <a
        href="./builds.html?game=poe2"
        className="text-xs text-zinc-500 underline-offset-2 hover:text-zinc-200 hover:underline"
      >
        ← All Path of Exile 2 builds
      </a>
      <header className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold-400">
          {guide.className} / {guide.ascendancy}
        </p>
        <div className="mt-2 flex flex-wrap items-baseline gap-3">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            {guide.name}
          </h1>
          <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-amber-200">
            Placeholder
          </span>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">{guide.summary}</p>
      </header>

      <section aria-label="Guide steps" className="mt-6 grid gap-2 sm:grid-cols-3">
        {guide.steps.map((entry) => {
          const current = entry.id === step?.id;
          return (
            <a
              key={entry.id}
              href={guideAnchorHash(guide.id, entry.id)}
              aria-current={current ? 'step' : undefined}
              className={
                current
                  ? 'rounded-lg border border-gold-400/50 bg-gold-400/10 p-3'
                  : 'rounded-lg border border-ink-700 bg-ink-900/40 p-3 transition-colors hover:border-ink-500'
              }
            >
              <span className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                Level {entry.level}
              </span>
              <span className="mt-1 block text-sm font-semibold text-white">{entry.label}</span>
            </a>
          );
        })}
      </section>

      {step && (
        <p className="mt-4 rounded-lg border border-ink-700 bg-ink-900/40 p-3 text-sm leading-relaxed text-zinc-300">
          {step.summary}
        </p>
      )}

      <div className="mt-8 grid gap-4">
        {guide.sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={section.id}
            className={
              section.id === 'tree'
                ? 'rounded-xl border border-gold-400/30 bg-gold-400/[0.04] p-4'
                : 'rounded-xl border border-ink-700 bg-ink-900/30 p-4'
            }
          >
            <h2
              id={section.id}
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              {section.title}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">
              {section.body}
            </p>
            {section.id === 'tree' && (
              <div className="mt-3 grid min-h-40 place-items-center rounded-lg border border-dashed border-ink-600 bg-ink-950/50 p-4 text-center text-xs text-zinc-500">
                Path of Exile 2 passive tree placeholder
              </div>
            )}
          </section>
        ))}
      </div>

      <p className="mt-8 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-600">
        Path of Exile 2 guides omit the Bandits and Pantheon sections. The passive
        skill tree is Path of Exile 2&apos;s own tree, not the Path of Exile 1 tree.
      </p>
    </main>
  );
}

/** The shared catalogue page renders this list for `game=poe2`. */
export function Poe2Catalogue() {
  return (
    <CataloguePage
      game="poe2"
      title="Builds"
      description="Path of Exile 2 build guides. The catalogue is being rebuilt, so it currently contains one placeholder entry."
      countLabel={`${POE2_GUIDES.length} builds`}
      note={
        <p className="mt-5 rounded border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
          Placeholder guide. It is not a verified Path of Exile 2 build yet.
        </p>
      }
      entries={POE2_GUIDES.map((guide) => ({
        classLine: `${guide.className} / ${guide.ascendancy}`,
        name: guide.name,
        href: `./build.html?game=poe2#build=${encodeURIComponent(guide.id)}`,
        subtitle: guide.mainSkill,
        summary: guide.summary,
        chips: [{ label: 'Placeholder', kind: 'note' }],
        badge: (
          <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-amber-200">
            Placeholder
          </span>
        ),
      }))}
    />
  );
}

export default function Poe2GuidesPage() {
  const [route, setRoute] = useState(() => parsePoe2GuideHash(window.location.hash));
  const selected = (route.buildId ? getPoe2Guide(route.buildId) : undefined) ?? POE2_GUIDES[0]!;

  useEffect(() => {
    const update = () => setRoute(parsePoe2GuideHash(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    document.title = `${selected.name} · ExileFoundry`;
  }, [selected]);

  return (
    <GuidePageShell game="poe2">
      <GuidePage key={selected.id} guide={selected} stepId={route.stepId} />
    </GuidePageShell>
  );
}
