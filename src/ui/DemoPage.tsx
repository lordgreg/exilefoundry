import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { poe1 } from '../core/games/poe1.ts';
import { configKey } from '../core/rules/key.ts';
import { APP_VERSION } from '../version.ts';
import { loadCustomRules } from './rules/storage.ts';
import {
  asSelected,
  parseWizardHash,
  wizardHash,
  type WizardState,
} from './wizardState.ts';
import LootSimulator from './demo/LootSimulator.tsx';
import { PageHeading } from './PageHeading.tsx';
import { POE2_LOCAL_CANDIDATE } from './poe2/availability.ts';
import { POE2_LOCAL_CATALOGUE_IDS } from './poe2/localCatalogue.ts';
import {
  classifyHashRoute,
  GameUnavailable,
  gameFromHash,
  useHashRoute,
  type HashRoute,
} from './gameRoute.tsx';
import { buildSessionChannel, liveHashStorageKey } from './sessionKeys.ts';

function latestBuilderHash(): string | null {
  try {
    return sessionStorage.getItem(liveHashStorageKey('poe1'));
  } catch {
    return null;
  }
}

function Poe1DemoPage({ route }: { route: Extract<HashRoute, { status: 'ready' }> }) {
  const [state, setState] = useState<WizardState>(() => {
    return parseWizardHash(window.location.hash);
  });

  useEffect(() => {
    const apply = async (hash: string) => {
      if (!hash || gameFromHash(`#${hash}`) !== 'poe1') return;
      const currentHash = window.location.hash;
      const target = await classifyHashRoute(`#${hash}`);
      if (
        target.status !== 'ready' ||
        new URLSearchParams(hash).has('code') ||
        window.location.hash !== currentHash
      ) return;
      const current = await classifyHashRoute(currentHash);
      if (current.status !== 'ready' || window.location.hash !== currentHash) return;
      setState(parseWizardHash(`#${hash}`));
      if (window.location.hash.slice(1) !== hash) {
        window.history.replaceState(null, '', `#${hash}`);
      }
    };
    if (!route.hash && !window.location.hash) {
      const latest = latestBuilderHash();
      if (latest) void apply(latest);
    }

    const channel =
      'BroadcastChannel' in window
        ? new BroadcastChannel(buildSessionChannel('poe1'))
        : null;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; hash?: string };
      if (data?.type === 'state' && typeof data.hash === 'string') {
        apply(data.hash);
      }
    };
    channel?.addEventListener('message', onMessage);

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const latest = latestBuilderHash();
      if (latest) apply(latest);
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const latest = latestBuilderHash();
      if (latest && window.location.hash.slice(1) !== latest) apply(latest);
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      channel?.removeEventListener('message', onMessage);
      channel?.close();
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [route.hash]);

  const customRules = useMemo(() => {
    if (state.mode === 'start') return [];
    return loadCustomRules(configKey(asSelected(state)));
  }, [state]);

  const filter = useMemo(
    () =>
      state.mode === 'start'
        ? null
        : poe1.generate({
            selection: asSelected(state),
            phase: state.phase,
            strictness: state.strictness,
            theme: state.theme,
            sections: state.sections,
            version: APP_VERSION,
            customRules,
            buildName: state.name,
          }),
    [state, customRules],
  );

  if (!filter) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-4 px-6">
        <PageHeading
          title="No filter selected"
          description="Pick how you want to build a filter first, then the loot simulator shows what it would label."
        />
        <a
          href="./filter.html"
          className="rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950"
        >
          Open the builder
        </a>
      </main>
    );
  }

  return (
    <LootSimulator
      rules={filter.rules}
      label={`${filter.archetype.name} - ${filter.archetype.verifiedFor}`}
      fileName={filter.fileName}
      builderHash={wizardHash(state)}
    />
  );
}

const Poe2DemoPage = lazy(() =>
  import.meta.env.DEV || __BUILD_ENV__ === 'development'
    ? import('./poe2/Poe2LocalDemo.tsx')
    : Promise.reject(new Error('PoE 2 candidate unavailable')),
);
const POE2_DEMO_CATALOGUE_IDS = POE2_LOCAL_CATALOGUE_IDS
  ? {
      ...POE2_LOCAL_CATALOGUE_IDS,
       builds: (import.meta.env.DEV || __BUILD_ENV__ === 'development') ? ['spark-sorceress-chronomancer-' + 'draft'] : [],
    }
  : undefined;

export default function DemoPage() {
  const route = useHashRoute(
    POE2_LOCAL_CANDIDATE
      ? { enabled: true, catalogue: POE2_DEMO_CATALOGUE_IDS }
      : undefined,
  );
  if (route.status === 'pending') {
    return <main className="min-h-dvh bg-ink-950" aria-busy="true" />;
  }
  if (route.status === 'candidate') {
    return (
      <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
        <Poe2DemoPage
          state={route.state}
          rules={route.payload?.customRules ?? route.payload?.rules}
        />
      </Suspense>
    );
  }
  if (route.status === 'unavailable') {
    return <GameUnavailable game={route.game} />;
  }
  return <Poe1DemoPage key={route.hash} route={route} />;
}
