import { lazy, Suspense } from 'react';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { POE2_LOCAL_CANDIDATE } from './availability.ts';

const CandidatePage = lazy(() =>
  import.meta.env.DEV || __BUILD_ENV__ === 'development'
    ? import('./Poe2FilterCandidate.tsx')
    : Promise.reject(new Error('PoE 2 candidate unavailable')),
);

export default function Poe2FilterPage() {
  if (POE2_LOCAL_CANDIDATE) {
    return (
      <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
        <CandidatePage />
      </Suspense>
    );
  }

  return (
    <div className="min-h-dvh">
      <SiteHeader active="filter" game="poe2" />
      <main className="mx-auto flex min-h-[65dvh] max-w-4xl flex-col px-5 py-8 sm:px-8 sm:py-12">
        <PageHeading
          eyebrow="Path of Exile 2"
          title="Filter candidate unavailable"
          description="The PoE 2 filter builder is a development candidate, not a production feature."
        />
        <section
          aria-label="Production restriction"
          className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-relaxed text-amber-100"
        >
          <p>
            Candidate compilation and downloads are available on the development site. Production builds keep
            the PoE 2 candidate disabled.
          </p>
          <p className="mt-2 text-xs text-amber-200/70">
            Static validation and browser previews are not proof of client
            syntax acceptance or in-game item matching.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
