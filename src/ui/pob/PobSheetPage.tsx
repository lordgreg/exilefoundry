import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PobBuild, PobGame } from '../../core/pob/types.ts';
import { decodePobCode } from '../../core/pob/decode.ts';
import { parsePobXml } from '../../core/pob/parse.ts';
import { copyText } from '../download.ts';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import { usePageMeta } from '../seo/meta.ts';
import { pageGame } from '../site-header-navigation.ts';
import PobImportCard from './PobImportCard.tsx';
import PobStepView from './PobStepView.tsx';
import {
  findPobSourceLinks,
  getPobStepStats,
  loadPobGeometry,
  pobGameLabel,
  type PobGeometry,
  type PobSourceLinks,
} from './pob-view-data.ts';

const SIDEBAR_STORAGE_KEY = 'exilefoundry.pob.sidebar-collapsed';
const STEP_PARAM = 'step';
const SHARE_HASH_PARAM = 'pob';

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // Private mode or storage denied: the toggle still works for this visit.
  }
}

function replaceQuery(update: (params: URLSearchParams) => void): void {
  const params = new URLSearchParams(window.location.search);
  update(params);
  const query = params.toString();
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
  );
}

function readSharedCode(): string | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const value = new URLSearchParams(hash).get(SHARE_HASH_PARAM)?.trim();
  return value || null;
}

function clearSharedHash(): void {
  if (!window.location.hash) return;
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (!hashParams.has(SHARE_HASH_PARAM)) return;
  hashParams.delete(SHARE_HASH_PARAM);
  const hash = hashParams.toString();
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ''}`,
  );
}

function normalizePobCode(code: string): string {
  return code.replace(/\s+/g, '');
}

async function samplePobCode(): Promise<string> {
  const [raw, guide, exporter] = await Promise.all([
    import('../../builds-poe1/absolution-guardian.json'),
    import('../../compiled-data/poe1-guide.ts'),
    import('../../core/builds/pob1-export.mjs'),
  ]);
  const build = guide.enrichPoe1(raw.default);
  const result = await exporter.generatePob1(build);
  return result.code;
}

function FeatureIcon({ name }: { name: 'steps' | 'tree' | 'gems' | 'gear' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'size-3.5',
    'aria-hidden': true,
  };
  if (name === 'steps') {
    return <svg {...common}><path d="M4 18h5v-5h5V8h6" /><path d="M4 18v-3h3M15 8V5h3" /></svg>;
  }
  if (name === 'tree') {
    return <svg {...common}><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /><circle cx="12" cy="19" r="2.2" /><path d="M12 7.2v3.1M10 10.3h4M7.2 12h2.8M14 12h2.8M12 13.7v3.1" /></svg>;
  }
  if (name === 'gems') {
    return <svg {...common}><path d="M12 3.5 18.5 12 12 20.5 5.5 12 12 3.5Z" /><path d="M5.5 12h13M12 3.5v17" /></svg>;
  }
  return <svg {...common}><path d="M12 3.5 19 7v5.2c0 4.2-2.7 6.9-7 8.3-4.3-1.4-7-4.1-7-8.3V7l7-3.5Z" /><path d="m9 12 2 2 4-4" /></svg>;
}

function Icon({ name, className = 'size-4' }: { name: string; className?: string }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
  switch (name) {
    case 'tree':
      return <svg {...common}><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /><circle cx="12" cy="19" r="2.2" /><path d="M12 7.2v3.1M10 10.3h4M7.2 12h2.8M14 12h2.8M12 13.7v3.1" /></svg>;
    case 'gems':
      return <svg {...common}><path d="M12 3.5 18.5 12 12 20.5 5.5 12 12 3.5Z" /><path d="M5.5 12h13M12 3.5v17" /></svg>;
    case 'gear':
      return <svg {...common}><path d="M12 3.5 19 7v5.2c0 4.2-2.7 6.9-7 8.3-4.3-1.4-7-4.1-7-8.3V7l7-3.5Z" /><path d="m9 12 2 2 4-4" /></svg>;
    case 'refresh':
      return <svg {...common}><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M6.1 8.2A7 7 0 0 1 18.5 9M5.5 15a7 7 0 0 0 12.4.8" /></svg>;
    case 'lock':
      return <svg {...common}><rect x="5" y="10.5" width="14" height="9.5" rx="1.8" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>;
    case 'book':
      return <svg {...common}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5.5Z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7V5.5Z" /></svg>;
    case 'filter':
      return <svg {...common}><path d="M4 5h16l-6 7v5l-4 2v-7L4 5Z" /></svg>;
    case 'arrow':
      return <svg {...common}><path d="M5 12h14M14 7l5 5-5 5" /></svg>;
    case 'share':
      return <svg {...common}><path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15" /><path d="M14 11a5 5 0 0 0-7.07 0l-2 2a5 5 0 0 0 7.07 7.07l1.15-1.15" /></svg>;
    case 'check':
      return <svg {...common}><path d="m5 12.5 4.2 4.2L19 7" /></svg>;
    case 'chevron':
      return <svg {...common}><path d="m6 9 6 6 6-6" /></svg>;
    case 'collapse-left':
      return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /><path d="m16 10-3 2 3 2" /></svg>;
    case 'expand-right':
      return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /><path d="m14 10 3 2-3 2" /></svg>;
    default:
      return null;
  }
}

function ImportButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-ink-600 bg-ink-900/60 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-gold-400/50 hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${className}`}
    >
      <Icon name="refresh" className="size-3.5" />
      Import another
    </button>
  );
}

function StepSelect({
  build,
  stepId,
  onSelect,
}: {
  build: PobBuild;
  stepId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="mt-3">
      <label htmlFor="pob-step" className="mb-1 flex items-baseline gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
        Step
        <span className="font-normal normal-case tracking-normal text-zinc-500">· PoB loadout</span>
      </label>
      <span className="relative block">
        <select
          id="pob-step"
          value={stepId}
          onChange={(event) => onSelect(event.target.value)}
          className="w-full appearance-none rounded-lg border border-ink-600 bg-ink-950/80 py-2 pl-3 pr-8 text-xs font-medium text-zinc-100 outline-none transition-colors focus:border-gold-400 focus:ring-1 focus:ring-gold-400/40"
        >
          {build.steps.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.title}</option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400">
          <Icon name="chevron" className="size-3.5" />
        </span>
      </span>
      <p className="mt-1 text-[10px] leading-snug text-zinc-500">
        Tree, gems and gear follow this step together.
      </p>
    </div>
  );
}

function SidebarStat({ label, children, valueClass = 'text-white' }: {
  label: string;
  children: ReactNode;
  valueClass?: string;
}) {
  return (
    <div>
      <dt className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">{label}</dt>
      <dd className={`mt-1 text-base font-semibold leading-none ${valueClass}`}>{children}</dd>
    </div>
  );
}

function ImportScreen({
  game,
  code,
  onCodeChange,
  onImport,
  onSample,
  busy,
  error,
}: {
  game: PobGame;
  code: string;
  onCodeChange: (value: string) => void;
  onImport: () => void;
  onSample: () => void;
  busy: boolean;
  error: string | null;
}) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-5 py-12 pb-24 sm:px-8 sm:py-16">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-400/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-gold-200">
            <FeatureIcon name="steps" /> Path of Building import
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            A compact character dossier from any PoB code.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            Keep the character summary, step switcher and section links at hand while the tree, gems and gear scroll beside it.
            Read-only for {pobGameLabel(game)}; paste either game&apos;s Path of Building code.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-zinc-300">
            {([
              ['steps', 'Switchable steps', 'Every PoB loadout moves tree, gems and gear together'],
              ['tree', 'Full passive tree', 'Allocated points, notables and jewel sockets'],
              ['gems', 'Gem links', 'Socket colours, levels and quality per item'],
              ['gear', 'Equipment sheet', 'Rare and unique items with modifiers on hover'],
            ] as const).map(([icon, title, detail]) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-gold-300">
                  <FeatureIcon name={icon} />
                </span>
                <span>
                  <span className="block text-xs font-semibold text-zinc-200">{title}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-400">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <PobImportCard
          code={code}
          onCodeChange={onCodeChange}
          onImport={onImport}
          onSample={onSample}
          busy={busy}
          error={error}
        />
      </div>
    </main>
  );
}

function SheetView({
  build,
  code,
  geometry,
  stepId,
  source,
  onSelectStep,
  onReset,
  collapsed,
  onCollapsedChange,
}: {
  build: PobBuild;
  code: string;
  geometry: PobGeometry | null;
  stepId: string;
  source: PobSourceLinks | null;
  onSelectStep: (id: string) => void;
  onReset: () => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const step = useMemo(
    () => build.steps.find((entry) => entry.id === stepId)
      ?? build.steps.find((entry) => entry.id === build.defaultStepId)
      ?? build.steps[0]!,
    [build, stepId],
  );
  const stats = getPobStepStats(step, geometry);
  const classLine = [build.className, build.ascendancy].filter(Boolean).join(' / ').toUpperCase();
  const showSteps = build.steps.length > 1;
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (shareStatus === 'idle') return;
    const timer = window.setTimeout(() => setShareStatus('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [shareStatus]);

  const copyShareLink = async () => {
    const params = new URLSearchParams();
    params.set('game', build.game);
    params.set(STEP_PARAM, step.id);
    const hash = new URLSearchParams({ [SHARE_HASH_PARAM]: code }).toString();
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}#${hash}`;
    const ok = await copyText(url);
    setShareStatus(ok ? 'copied' : 'failed');
  };

  const jumpToSection = (id: string) => (event: { preventDefault: () => void }) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const shareLabel = shareStatus === 'copied'
    ? 'Link copied'
    : shareStatus === 'failed'
      ? 'Copy failed'
      : 'Copy share link';

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-5 py-6 pb-20 sm:px-8">
      <div className={`lg:grid lg:items-start lg:gap-8 ${collapsed ? 'lg:grid-cols-[3.25rem_minmax(0,1fr)]' : 'lg:grid-cols-[18rem_minmax(0,1fr)]'}`}>
        <aside className="mb-4 lg:sticky lg:top-[calc(var(--site-header-height)_+_1rem)] lg:mb-0 lg:max-h-[calc(100dvh-var(--site-header-height)-2rem)] lg:overflow-y-auto">
          {collapsed ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-ink-700 bg-ink-900/55 p-1.5 shadow-[0_24px_60px_-42px_rgba(0,0,0,0.9)] lg:flex-col lg:rounded-2xl">
              <h1 className="sr-only">{build.title}</h1>
              <button
                type="button"
                onClick={() => onCollapsedChange(false)}
                aria-label="Expand character sidebar"
                aria-expanded={false}
                title="Expand character sidebar"
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-gold-400/35 bg-gold-400/10 text-gold-200 transition-colors hover:bg-gold-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <Icon name="expand-right" className="size-4" />
              </button>
              <div className="min-w-0 flex-1 px-1.5 lg:hidden">
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-gold-300">PoB import</p>
                <p className="truncate text-xs font-semibold text-white">{build.title}</p>
              </div>
              <button
                type="button"
                onClick={() => onCollapsedChange(false)}
                aria-label={`Expand sidebar to change step. Current step ${step.title}`}
                title={`Step: ${step.title} — expand sidebar to change`}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-ink-700 bg-ink-950/60 leading-none transition-colors hover:border-gold-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <span className="block text-[8px] font-semibold uppercase tracking-wide text-zinc-500">Lv</span>
                <span className="mt-0.5 block text-xs font-semibold text-gold-200">{step.level}</span>
              </button>
              <span className="my-0.5 hidden h-px w-6 bg-ink-700 lg:block" aria-hidden="true" />
              {[
                ['pob-tree', 'Jump to passive tree', 'tree'],
                ['pob-gems', 'Jump to gems', 'gems'],
                ['pob-gear', 'Jump to gear', 'gear'],
              ].map(([id, label, icon]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={jumpToSection(id)}
                  aria-label={label}
                  title={label}
                  className="hidden size-9 shrink-0 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 lg:grid"
                >
                  <Icon name={icon} className="size-4" />
                </a>
              ))}
              <button
                type="button"
                onClick={() => void copyShareLink()}
                aria-label={shareStatus === 'copied' ? 'Share link copied' : 'Copy share link'}
                title={shareStatus === 'copied' ? 'Link copied' : 'Copy share link'}
                className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                  shareStatus === 'copied'
                    ? 'text-emerald-300'
                    : 'text-zinc-400 hover:bg-ink-800/70 hover:text-gold-200'
                }`}
              >
                <Icon name={shareStatus === 'copied' ? 'check' : 'share'} className="size-4" />
              </button>
              <button
                type="button"
                onClick={onReset}
                aria-label="Import another build"
                title="Import another build"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-ink-800/70 hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <Icon name="refresh" className="size-4" />
              </button>
              <span role="status" className="sr-only">
                {shareStatus === 'copied' ? 'Share link copied.' : shareStatus === 'failed' ? 'Could not copy share link.' : ''}
              </span>
            </div>
          ) : (
            <div className="rounded-2xl border border-ink-700 bg-ink-900/55 p-4 shadow-[0_24px_60px_-42px_rgba(0,0,0,0.9)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300">
                    <span className="size-1.5 rounded-full bg-gold-400" />
                    PoB import
                  </p>
                  <p className="mt-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">{classLine || 'Path of Building'}</p>
                  <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight text-white">{build.title}</h1>
                </div>
                <button
                  type="button"
                  onClick={() => onCollapsedChange(true)}
                  aria-label="Collapse character sidebar"
                  aria-expanded={true}
                  title="Collapse character sidebar"
                  className="grid size-7 shrink-0 place-items-center rounded-md border border-ink-700 bg-ink-950/45 text-zinc-400 transition-colors hover:border-gold-400/45 hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                >
                  <Icon name="collapse-left" className="size-3.5" />
                </button>
              </div>
              <p className="mt-2 text-xs text-zinc-400">
                Imported from Path of Building <span className="mx-1.5 text-zinc-600">·</span> {build.game === 'poe1' ? 'PoE 1' : 'PoE 2'}
              </p>

              {showSteps ? (
                <StepSelect build={build} stepId={step.id} onSelect={onSelectStep} />
              ) : (
                <p className="mt-3 text-[10px] text-zinc-500">Single PoB loadout</p>
              )}

              <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-y border-ink-700 py-3">
                <SidebarStat label="Level" valueClass="text-xl text-gold-200">{step.level}</SidebarStat>
                <SidebarStat label="Passive points" valueClass="text-xl">{stats.points}</SidebarStat>
                <SidebarStat label="Notables">{stats.notables.length}</SidebarStat>
                <SidebarStat label="Jewels">{stats.jewels}</SidebarStat>
              </dl>

              <nav aria-label="Character sections" className="mt-3">
                <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">Sections</p>
                <ul className="mt-2 grid gap-0.5 text-xs">
                  {[
                    ['pob-tree', 'Passive tree', `${stats.points} pts`, 'tree'],
                    ['pob-gems', 'Gems', `${stats.gems}`, 'gems'],
                    ['pob-gear', 'Gear', `${stats.gear}`, 'gear'],
                  ].map(([id, label, count, icon], index) => (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        onClick={jumpToSection(id)}
                        className={`flex items-center gap-2 rounded-lg px-2 py-1 ${
                          index === 0
                            ? 'bg-gold-400/10 text-gold-200'
                            : 'text-zinc-300 hover:bg-ink-800/70 hover:text-zinc-100'
                        }`}
                      >
                        <Icon name={icon} className="size-3.5 text-gold-400/80" />
                        <span className="flex-1">{label}</span>
                        <span className="text-[10px] text-zinc-500">{count}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {source && (
                <div className="mt-3">
                  <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-500">From ExileFoundry</p>
                  <div className="mt-1.5 grid gap-1.5">
                    <a
                      href={source.guideHref}
                      className="group flex items-center gap-2.5 rounded-xl border border-ink-700 bg-ink-900/45 p-2 transition-colors hover:border-gold-400/40 hover:bg-ink-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-gold-300">
                        <Icon name="book" className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-zinc-200 group-hover:text-gold-200">Build guide</span>
                        <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{source.name}</span>
                      </span>
                      <Icon name="arrow" className="size-3.5 shrink-0 text-zinc-500 group-hover:text-gold-300" />
                    </a>
                    <a
                      href={source.filterHref}
                      className="group flex items-center gap-2.5 rounded-xl border border-ink-700 bg-ink-900/45 p-2 transition-colors hover:border-gold-400/40 hover:bg-ink-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-gold-300">
                        <Icon name="filter" className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-zinc-200 group-hover:text-gold-200">Loot filter</span>
                        <span className="mt-0.5 block truncate text-[10px] text-zinc-500">Open in Filter builder</span>
                      </span>
                      <Icon name="arrow" className="size-3.5 shrink-0 text-zinc-500 group-hover:text-gold-300" />
                    </a>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => void copyShareLink()}
                className={`mt-4 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                  shareStatus === 'copied'
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                    : shareStatus === 'failed'
                      ? 'border-rose-400/40 bg-rose-400/10 text-rose-200'
                      : 'border-gold-400/40 bg-gold-400/10 text-gold-200 hover:border-gold-400/70 hover:bg-gold-400/15'
                }`}
              >
                <Icon name={shareStatus === 'copied' ? 'check' : 'share'} className="size-3.5" />
                {shareLabel}
              </button>
              <span role="status" className="sr-only">
                {shareStatus === 'copied' ? 'Share link copied.' : shareStatus === 'failed' ? 'Could not copy share link.' : ''}
              </span>
              <ImportButton onClick={onReset} className="mt-1.5 w-full" />
              <p className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-500">
                <Icon name="lock" className="size-3" /> Decoded locally in your browser
              </p>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          {build.warnings.map((warning) => (
            <p key={warning} role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
              {warning}
            </p>
          ))}
          <PobStepView build={build} step={step} geometry={geometry} />
        </div>
      </div>
    </main>
  );
}

export default function PobSheetPage() {
  const [game, setGame] = useState<PobGame>(() => pageGame(window.location.search));
  const [view, setView] = useState<{
    build: PobBuild;
    code: string;
    geometry: PobGeometry | null;
    stepId: string;
    source: PobSourceLinks | null;
  } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(() => Boolean(readSharedCode()));
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const lastSharedCode = useRef<string | null>(null);

  usePageMeta({
    title: view ? `${view.build.title} — PoB character sheet | ExileFoundry` : 'PoB Character Sheet | ExileFoundry',
    description: 'Import a Path of Building code and inspect its passive tree, gems and gear as a clean, read-only character sheet with switchable PoB loadouts.',
    canonicalPath: '/pob.html',
  });

  const setSidebarCollapsed = useCallback((next: boolean) => {
    setCollapsed(next);
    writeSidebarCollapsed(next);
  }, []);

  const applyCode = useCallback(async (rawCode: string) => {
    const xml = await decodePobCode(rawCode);
    const build = parsePobXml(xml);
    const [geometry, source] = await Promise.all([
      loadPobGeometry(build.game),
      findPobSourceLinks(build),
    ]);
    const requestedStep = new URLSearchParams(window.location.search).get(STEP_PARAM);
    const step = build.steps.find((entry) => entry.id === requestedStep)
      ?? build.steps.find((entry) => entry.id === build.defaultStepId)
      ?? build.steps[0]!;
    replaceQuery((params) => {
      params.set('game', build.game);
      params.set(STEP_PARAM, step.id);
    });
    setGame(build.game);
    setError(null);
    setView({ build, code: normalizePobCode(rawCode), geometry, stepId: step.id, source });
  }, []);

  useEffect(() => {
    const loadSharedCode = () => {
      const sharedCode = readSharedCode();
      if (!sharedCode || sharedCode === lastSharedCode.current) return;
      lastSharedCode.current = sharedCode;
      setBusy(true);
      void (async () => {
        try {
          await applyCode(sharedCode);
        } catch (reason) {
          lastSharedCode.current = null;
          setError(reason instanceof Error
            ? `This share link could not be opened: ${reason.message}`
            : 'This share link could not be opened.');
          clearSharedHash();
        } finally {
          setBusy(false);
        }
      })();
    };
    loadSharedCode();
    window.addEventListener('hashchange', loadSharedCode);
    return () => window.removeEventListener('hashchange', loadSharedCode);
  }, [applyCode]);

  const importCode = async () => {
    setBusy(true);
    setError(null);
    try {
      await applyCode(code);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const importSample = async () => {
    setBusy(true);
    setError(null);
    try {
      const sampleCode = await samplePobCode();
      setCode(sampleCode);
      await applyCode(sampleCode);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const selectStep = useCallback((id: string) => {
    setView((current) => (current ? { ...current, stepId: id } : current));
    replaceQuery((params) => {
      params.set(STEP_PARAM, id);
    });
  }, []);

  const reset = useCallback(() => {
    setView(null);
    setCode('');
    setError(null);
    replaceQuery((params) => {
      params.delete(STEP_PARAM);
    });
    lastSharedCode.current = null;
    clearSharedHash();
  }, []);

  const changeGame = (nextGame: PobGame) => {
    setGame(nextGame);
    setView(null);
    setCode('');
    setError(null);
    replaceQuery((params) => {
      params.set('game', nextGame);
      params.delete(STEP_PARAM);
    });
    lastSharedCode.current = null;
    clearSharedHash();
  };

  const changeCode = (value: string) => {
    setCode(value);
    if (error) setError(null);
  };

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader active="pob" game={game} onGameChange={changeGame} />
      {view ? (
        <SheetView
          build={view.build}
          code={view.code}
          geometry={view.geometry}
          stepId={view.stepId}
          source={view.source}
          onSelectStep={selectStep}
          onReset={reset}
          collapsed={collapsed}
          onCollapsedChange={setSidebarCollapsed}
        />
      ) : (
        <ImportScreen
          game={game}
          code={code}
          onCodeChange={changeCode}
          onImport={() => void importCode()}
          onSample={() => void importSample()}
          busy={busy}
          error={error}
        />
      )}
      <SiteFooter />
    </div>
  );
}
