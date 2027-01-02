import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { poe1 } from '../core/games/poe1.ts';
import { configKey } from '../core/rules/key.ts';
import { APP_VERSION } from '../version.ts';
import { loadCustomRules } from './rules/storage.ts';
import {
  asSelected,
  coerceWizardState,
  parseWizardHash,
  wizardHash,
  type WizardState,
} from './wizard-state.ts';
import LootSimulator from './filter-simulator/LootSimulator.tsx';
import { PageHeading } from './PageHeading.tsx';
import { POE2_LOCAL_CATALOGUE_IDS } from './poe2/local-catalogue.ts';
import { POE2_LOCAL_BUILDS } from './poe2/local-candidate.ts';
import { poe2BuildIds } from './poe2/catalogue.ts';
import {
  classifyHashRoute,
  GameUnavailable,
  gameFromHash,
  useHashRoute,
  type HashRoute,
} from './GameRoute.tsx';
import { buildSessionChannel, liveHashStorageKey } from './session-keys.ts';
import { reloadOnStaleChunk } from './reload-on-stale-chunk.ts';

function latestBuilderHash(): string | null {
  try {
    return sessionStorage.getItem(liveHashStorageKey('poe1'));
  } catch {
    return null;
  }
}

/**
 * The default Minion family preset, used only for a first visit with no filter
 * selected. It is a real compiled selection, not a separate demo filter, so the
 * simulator runs the same rules and matcher as the builder.
 */
const SAMPLE_STATE: WizardState = coerceWizardState({
  mode: 'family',
  familyId: 'minion',
});

function sampleSelectionHash(): string {
  return wizardHash(SAMPLE_STATE);
}

function Poe1FilterSimulatorPage({ route }: { route: Extract<HashRoute, { status: 'ready' }> }) {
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
            customFile: customRules.length > 0,
          }),
    [state, customRules],
  );

  if (!filter) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-5 px-6">
        <PageHeading
          eyebrow="Loot simulator"
          title="See a filter in action"
          description="Try a real ExileFoundry preset on sample drops, or open the builder to make a filter for your own build."
        />
        <p className="text-xs text-zinc-400">
          Sample: Minion family preset, leveling, soft strictness.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              window.location.hash = sampleSelectionHash();
            }}
            className="rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-300"
          >
            Try a sample filter
          </button>
          <a
            href="/filter.html"
            className="rounded-lg border border-ink-600 px-4 py-2 text-sm text-zinc-300 hover:border-ink-500"
          >
            Open the builder
          </a>
        </div>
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

const Poe2FilterSimulatorPage = lazy(() =>
  import('./poe2/Poe2FilterSimulator.tsx').catch(reloadOnStaleChunk),
);
const POE2_DEMO_CATALOGUE_IDS = POE2_LOCAL_CATALOGUE_IDS;
const POE2_SIMULATOR_ROUTE = POE2_DEMO_CATALOGUE_IDS
  ? { ...POE2_DEMO_CATALOGUE_IDS, builds: poe2BuildIds(POE2_LOCAL_BUILDS) }
  : undefined;

export default function FilterSimulatorPage() {
  const route = useHashRoute(
    POE2_SIMULATOR_ROUTE ? { catalogue: POE2_SIMULATOR_ROUTE } : undefined,
  );
  if (route.status === 'pending') {
    return <main className="min-h-dvh bg-ink-950" aria-busy="true" />;
  }
  if (route.status === 'candidate') {
    return (
      <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
        <Poe2FilterSimulatorPage
          state={route.state}
          rules={route.payload?.customRules ?? route.payload?.rules}
        />
      </Suspense>
    );
  }
  if (route.status === 'unavailable') {
    return <GameUnavailable game={route.game} />;
  }
  return <Poe1FilterSimulatorPage key={route.hash} route={route} />;
}
