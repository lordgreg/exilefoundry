import { useEffect, useState } from 'react';
import {
  buildAuditReport,
  type AuditBuild,
  type AuditReport,
  type AuditVariant,
} from '../core/audit/report.ts';
import { DEFAULT_THEME, type ThemeId } from '../core/filter/themes.ts';
import { AuditPage } from './audit/AuditPage.tsx';
import {
  buildPoe1AuditModel,
  encodePoe1Selection,
  readPoe1Selection,
  type Poe1Selection,
} from './audit/poe1Audit.tsx';
import type {
  Poe2AuditPreset,
  Poe2AuditRow,
  Poe2AuditSelection,
} from './audit/poe2Audit.tsx';

type Poe2AuditModule = typeof import('./audit/poe2Audit.tsx');

type AuditGame = 'poe1' | 'poe2';

const LOADING_LABELS: Record<AuditGame, string> = {
  poe1: 'Building the Path of Exile 1 behaviour audit…',
  poe2: 'Running the Path of Exile 2 behaviour audit…',
};

/** `filter-audit.html#game=poe2` selects the PoE 2 data set. */
function readGame(): AuditGame {
  if (typeof window === 'undefined') return 'poe1';
  return new URLSearchParams(window.location.hash.slice(1)).get('game') === 'poe2'
    ? 'poe2'
    : 'poe1';
}

export default function TestsPage() {
  const game = readGame();
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [reporting, setReporting] = useState(true);

  const [report, setReport] = useState<AuditReport | null>(null);
  const [selection, setSelection] = useState<Poe1Selection | null>(() =>
    readPoe1Selection(window.location.hash),
  );
  const [buildLabel, setBuildLabel] = useState(
    () => readPoe1Selection(window.location.hash)?.build ?? '',
  );

  const [poe2Module, setPoe2Module] = useState<Poe2AuditModule | null>(null);
  const [poe2Presets, setPoe2Presets] = useState<Poe2AuditPreset[]>([]);
  const [poe2Rows, setPoe2Rows] = useState<Poe2AuditRow[] | null>(null);
  const [poe2Selection, setPoe2Selection] = useState<Poe2AuditSelection | null>(null);
  const [poe2SelectedPresetId, setPoe2SelectedPresetId] = useState('');
  const poe2PresetId = poe2Module
    ? poe2Module.activePoe2PresetId(poe2Presets, poe2SelectedPresetId)
    : '';
  const poe2Preset = poe2Module
    ? poe2Presets.find(
        (preset) => poe2Module.poe2AuditPresetId(preset.base) === poe2PresetId,
      )
    : undefined;

  // Only the PoE 2 audit needs the local candidate compiler and catalogue, so
  // load that module on demand instead of weighing down the PoE 1 page.
  useEffect(() => {
    if (game !== 'poe2') return;
    let active = true;
    void import('./audit/poe2Audit.tsx').then((module) => {
      if (!active) return;
      setPoe2Module(module);
      setPoe2Presets(module.poe2AuditStateOptions());
    });
    return () => {
      active = false;
    };
  }, [game]);

  // The report builds every preset variant and the PoE 2 candidate compiles
  // every sample. Defer both past the first paint so the page shows its shell
  // and a loading state instead of a blank screen.
  useEffect(() => {
    if (game === 'poe2' && (!poe2Module || !poe2Preset)) return;
    let active = true;
    setReporting(true);
    const timer = window.setTimeout(() => {
      if (game === 'poe2' && poe2Module && poe2Preset) {
        const next = poe2Module.buildPoe2AuditRows(theme, poe2Preset);
        if (!active) return;
        setPoe2Rows(next);
      } else if (game === 'poe1') {
        const next = buildAuditReport({ theme });
        if (!active) return;
        setReport(next);
      } else {
        return;
      }
      setReporting(false);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [game, theme, poe2Module, poe2Preset]);

  function selectBuild(label: string) {
    setBuildLabel(label);
    setSelection(null);
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search,
    );
  }

  function selectCell(build: AuditBuild, variant: AuditVariant, caseId: string) {
    const next: Poe1Selection = {
      build: build.label,
      phase: variant.phase,
      strictness: variant.strictness,
      caseId,
    };
    setSelection(next);
    window.history.replaceState(null, '', encodePoe1Selection(next));
  }

  function selectPoe2Preset(presetId: string) {
    setPoe2SelectedPresetId(presetId);
    setPoe2Selection(null);
  }

  const model = game === 'poe2'
    ? poe2Module && poe2Rows
      ? poe2Module.buildPoe2AuditModel({
          presets: poe2Presets,
          rows: poe2Rows,
          selectedPresetId: poe2SelectedPresetId,
          selection: poe2Selection,
          theme,
          onThemeChange: setTheme,
          reporting,
          onPresetChange: selectPoe2Preset,
          onSelect: setPoe2Selection,
          onCloseDetail: () => setPoe2Selection(null),
        })
      : null
    : report
      ? buildPoe1AuditModel({
          report,
          theme,
          onThemeChange: setTheme,
          reporting,
          buildLabel,
          selection,
          onBuildChange: selectBuild,
          onSelect: selectCell,
          onCloseDetail: () => setSelection(null),
        })
      : null;

  return <AuditPage game={game} loadingLabel={LOADING_LABELS[game]} model={model} />;
}
