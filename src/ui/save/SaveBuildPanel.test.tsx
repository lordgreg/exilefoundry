// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SaveBuildPanel from './SaveBuildPanel.tsx';
import type { FiltersFolder } from './useFiltersFolder.ts';
import type { SavedBuild } from '../presets/storage.ts';
import { coerceWizardState, type WizardState } from '../wizard-state.ts';
import { APP_VERSION } from '../../version.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { FILTER_FORMAT_VERSION } from '../../core/filter/version.ts';
import type { FilterFileInfo } from '../../sync/file-system.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const cleanup: Array<() => void> = [];
afterEach(() => cleanup.splice(0).forEach((fn) => fn()));

const state = (strictness: 'soft' | 'strict'): WizardState =>
  coerceWizardState({
    mode: 'family',
    familyId: 'minion',
    phase: 'leveling',
    strictness,
    name: '',
  });

const strictFile = 'exilefoundry-minion-leveling-strict.filter';
const softFile = 'exilefoundry-minion-leveling-soft.filter';
const otherFile = 'exilefoundry-minion-ending-old.filter';

const builds: SavedBuild[] = [
  {
    id: 'strict-build',
    name: 'Minion Army Spirit Walker',
    createdAt: '2026-12-20T00:00:00.000Z',
    presetVersion: PRESET_VERSION,
    state: state('strict'),
  },
  {
    id: 'soft-build',
    name: 'Minion Army Spirit Walker',
    createdAt: '2026-12-20T00:01:00.000Z',
    presetVersion: PRESET_VERSION,
    state: state('soft'),
  },
];

const file = (name: string): FilterFileInfo => ({
  name,
  size: 1,
  modified: Date.parse('2026-12-20T00:00:00.000Z'),
  appVersion: APP_VERSION,
  formatVersion: FILTER_FORMAT_VERSION,
  presetVersion: PRESET_VERSION,
  build: null,
  selection: 'mode=family&family=minion&phase=leveling&strictness=strict',
  game: null,
  ambiguous: false,
});

const folder: FiltersFolder = {
  supported: true,
  platform: 'linux',
  handle: { name: 'Path of Exile' } as FileSystemDirectoryHandle,
  permission: 'granted',
  files: [file(strictFile), file(softFile), file(otherFile)],
  status: null,
  probe: 'ok',
  busy: false,
  choose: vi.fn(async () => {}),
  grant: vi.fn(async () => {}),
  test: vi.fn(async () => {}),
  forget: vi.fn(async () => {}),
  write: vi.fn(async () => ({ ok: true as const, message: 'written' })),
  autoWrite: vi.fn(async () => ({ ok: false as const, reason: 'no-snapshot' as const })),
  remove: vi.fn(async () => {}),
};

describe('SaveBuildPanel saved-filter list', () => {
  it('labels saved filters by phase and strictness, marks current, and avoids duplicate folder rows', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });

    const render = (dirty: boolean) => act(() => {
      root.render(
        <SaveBuildPanel
          state={state('strict')}
          customRules={[]}
          fileName={strictFile}
          text=""
          appVersion={APP_VERSION}
          dirty={dirty}
          name=""
          autoName="minion"
          activeBuildId="strict-build"
          folder={folder}
          presetVersion={PRESET_VERSION}
          listBuilds={() => builds}
          saveBuild={() => builds[0]!}
          updateBuild={() => builds[0]!}
          deleteBuild={() => {}}
          onNameChange={() => {}}
          onLoad={() => {}}
          onLoadFile={() => {}}
          onSaved={() => {}}
          onUpdated={() => {}}
          onWritten={() => {}}
          onDownloaded={() => {}}
          onDeleted={() => {}}
          fileNameForBuild={(build) =>
            build.id === 'strict-build' ? strictFile : softFile}
          buildMeta={(build) => ({
            phaseLabel: 'Leveling',
            strictnessLabel: build.id === 'strict-build' ? 'Strict' : 'Soft',
            current: build.id === 'strict-build',
          })}
          footer={{
            title: 'Minion Army Spirit Walker',
            phaseLabel: 'Leveling',
            strictnessLabel: 'Strict',
            customRuleCount: 0,
            onReset: () => {},
            onDownload: () => {},
          }}
        />,
      );
    });

    await render(false);
    const savedHeading = [...host.querySelectorAll('h3')]
      .find((heading) => heading.textContent === 'Saved filters');
    const savedRows = [...(savedHeading?.nextElementSibling?.querySelectorAll('li') ?? [])]
      .map((row) => row.textContent?.replace(/\s+/g, ' ').trim());
    expect(savedRows).toHaveLength(2);
    expect(savedRows[0]).toContain('current');
    expect(savedRows[0]).toContain('Leveling');
    expect(savedRows[0]).toContain('Strict');
    expect(savedRows[0]).not.toContain(strictFile);
    expect(savedRows[0]).not.toContain('Update');
    expect(savedRows[1]).not.toContain('current');
    expect(savedRows[1]).toContain('Leveling');
    expect(savedRows[1]).toContain('Soft');
    expect(savedRows[1]).not.toContain(softFile);

    const folderRows = [...host.querySelectorAll('table tbody tr')]
      .map((row) => row.textContent?.replace(/\s+/g, ' ').trim());
    expect(folderRows).toHaveLength(2);
    expect(folderRows[0]).toContain(softFile);
    expect(folderRows[0]).toContain('saved filter');
    expect(folderRows[1]).toContain(otherFile);
    expect(folderRows[1]).toContain('folder only');
    expect(folderRows.every((row) => !row?.includes(strictFile))).toBe(true);

    const footer = host.querySelector('footer[aria-label="Filter status"]');
    const saveButton = [...(footer?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.textContent?.trim() === 'Save');
    expect(saveButton?.disabled).toBe(true);

    await render(true);
    expect(saveButton?.disabled).toBe(false);
    const dirtySavedList = [...host.querySelectorAll('h3')]
      .find((heading) => heading.textContent === 'Saved filters')?.nextElementSibling;
    const dirtyRows = [...(dirtySavedList?.querySelectorAll('li') ?? [])]
      .map((row) => row.textContent?.replace(/\s+/g, ' ').trim());
    expect(dirtyRows[0]).toContain('Update');
    expect(dirtyRows[1]).not.toContain('Update');
  });

  it('distinguishes an unsaved draft from a missing folder file in the footer', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });

    const render = (activeBuildId: string | null, files: FilterFileInfo[]) => act(() => {
      root.render(
        <SaveBuildPanel
          state={state('strict')}
          customRules={[]}
          fileName={strictFile}
          text=""
          appVersion={APP_VERSION}
          dirty={false}
          name=""
          autoName="minion"
          activeBuildId={activeBuildId}
          folder={{ ...folder, files }}
          presetVersion={PRESET_VERSION}
          listBuilds={() => builds}
          saveBuild={() => builds[0]!}
          updateBuild={() => builds[0]!}
          deleteBuild={() => {}}
          onNameChange={() => {}}
          onLoad={() => {}}
          onLoadFile={() => {}}
          onSaved={() => {}}
          onUpdated={() => {}}
          onWritten={() => {}}
          onDownloaded={() => {}}
          onDeleted={() => {}}
          fileNameForBuild={(build) => build.id === 'strict-build' ? strictFile : softFile}
          footer={{
            title: 'Minion Army Spirit Walker',
            phaseLabel: 'Leveling',
            strictnessLabel: 'Strict',
            customRuleCount: 0,
            onReset: () => {},
            onDownload: () => {},
          }}
        />,
      );
    });
    const footer = () => host.querySelector('footer[aria-label="Filter status"]');
    const saveButton = () => [...(footer()?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.textContent?.trim() === 'Save');

    await render(null, [file(otherFile)]);
    expect(footer()?.textContent).toContain('Not saved');
    expect(footer()?.textContent).toContain('no saved filter or matching folder file');
    expect(saveButton()?.disabled).toBe(false);

    await render('strict-build', [file(otherFile)]);
    expect(footer()?.textContent).toContain('Not in folder');
    expect(footer()?.textContent).toContain('saved locally · not in folder');
    expect(saveButton()?.disabled).toBe(true);
  });
});
