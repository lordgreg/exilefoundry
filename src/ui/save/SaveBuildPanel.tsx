import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Rule } from '../../core/filter/types.ts';
import { SaveBuildFields } from './SaveBuildFields.tsx';
import { SaveBuildPanelShell } from './SaveBuildPanelShell.tsx';
import FolderSyncPanel, { savedDateTime } from './FolderSyncPanel.tsx';
import StickyFilterFooter from '../filter/StickyFilterFooter.tsx';
import { FILTER_PREFIX, SITE_NAME } from '../../core/site.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import {
  filterUpdateKind as defaultFilterUpdateKind,
  isOwnedFilterFile as defaultIsOwnedFilterFile,
  staleFilterFiles as defaultStaleFilterFiles,
  type FilterFileInfo,
} from '../../sync/file-system.ts';
import { downloadFilter } from '../download.ts';
import {
  deleteBuild as defaultDeleteBuild,
  listBuilds as defaultListBuilds,
  saveBuild as defaultSaveBuild,
  updateBuild as defaultUpdateBuild,
  type SavedBuild,
} from '../presets/storage.ts';
import type { WizardState } from '../wizard-state.ts';
import { asSelected } from '../wizard-state.ts';
import type { FiltersFolder, WriteResult } from './useFiltersFolder.ts';

export interface SaveBuildPanelFooter {
  title: string;
  phaseLabel: string;
  strictnessLabel: string;
  customRuleCount: number;
  onReset: () => void;
  onDownload: () => void;
}

export default function SaveBuildPanel({
  state,
  customRules,
  fileName,
  autoFileName = fileName,
  fileNamePrefix = FILTER_PREFIX,
  fileNameSuffix = '.filter',
  text,
  appVersion,
  dirty,
  name,
  autoName,
  activeBuildId,
  folder,
  onNameChange,
  onLoad,
  onLoadFile,
  onUpdateFile,
  onSaved,
  onUpdated,
  onWritten,
  onDownloaded,
  onDeleted,
  presetVersion = PRESET_VERSION,
  listBuilds = defaultListBuilds,
  saveBuild = defaultSaveBuild,
  updateBuild = defaultUpdateBuild,
  deleteBuild = defaultDeleteBuild,
  onDownload,
  fileNameForBuild,
  permissionHint,
  staleFilterFiles = defaultStaleFilterFiles,
  isOwnedFilterFile = defaultIsOwnedFilterFile,
  fileUpdateKind = defaultFilterUpdateKind,
  footer,
  children,
}: {
  state: WizardState;
  customRules?: Rule[];
  fileName: string;
  autoFileName?: string;
  fileNamePrefix?: string;
  fileNameSuffix?: string;
  text: string;
  appVersion: string;
  dirty: boolean;
  name: string;
  autoName: string;
  activeBuildId: string | null;
  folder: FiltersFolder;
  onNameChange: (name: string) => void;
  onLoad: (build: SavedBuild) => void;
  /** Loads an ExileFoundry filter from the connected folder into the builder. */
  onLoadFile: (file: FilterFileInfo) => void;
  /** Regenerates and rewrites an outdated file, defaulting to a load. */
  onUpdateFile?: (file: FilterFileInfo) => void;
  onSaved: (build: SavedBuild) => void;
  onUpdated: (build: SavedBuild) => void;
  /** Called after the .filter file is written to the folder. */
  onWritten: () => void;
  /** Called after the generated .filter is downloaded. */
  onDownloaded: () => void;
  onDeleted: (id: string) => void;
  presetVersion?: string;
  listBuilds?: () => SavedBuild[];
  saveBuild?: (name: string, state: WizardState, rules?: Rule[]) => SavedBuild;
  updateBuild?: (id: string, name: string, state: WizardState, rules?: Rule[]) => SavedBuild | null;
  deleteBuild?: (id: string) => void;
  onDownload?: (fileName: string) => void;
  /** Resolve the canonical filename for a saved configuration after saving. */
  fileNameForBuild?: (build: SavedBuild) => string;
  permissionHint?: string;
  staleFilterFiles?: typeof defaultStaleFilterFiles;
  isOwnedFilterFile?: typeof defaultIsOwnedFilterFile;
  fileUpdateKind?: typeof defaultFilterUpdateKind;
  footer?: SaveBuildPanelFooter;
  children?: ReactNode;
}) {
  const [builds, setBuilds] = useState<SavedBuild[]>(() => listBuilds());
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The name labels the saved configuration, not the generated file.
  const [nameDraft, setNameDraft] = useState(name);

  useEffect(() => {
    setNameDraft(name);
  }, [name]);

  const commitName = () => {
    if (nameDraft !== name) onNameChange(nameDraft);
  };

  const resolvedName = name.trim() || autoName;
  const staleFiles = staleFilterFiles(
    folder.files,
    fileName,
    appVersion,
    presetVersion,
  );

  const writeToFolder = async (targetFileName = fileName): Promise<WriteResult> => {
    if (!folder.handle) return { ok: false, message: '' };
    return folder.write(targetFileName, text, {
      confirmOverwrite: true,
      source: { selection: asSelected(state), rules: customRules ?? [] },
    });
  };

  const save = async () => {
    setBusy(true);
    try {
      const build = saveBuild(resolvedName, state, customRules);
      setBuilds(listBuilds());
      onSaved(build);

      let message = 'Build saved locally.';
      if (folder.handle) {
        const result = await writeToFolder(fileNameForBuild?.(build) ?? fileName);
        message = `${message} ${result.message}`;
        if (result.ok) onWritten();
      } else if (folder.supported) {
        message += ' Choose a filters folder below to also write the .filter file.';
      } else {
        message += ' This browser cannot write the folder; use Download.';
      }
      setStatus(message);
    } catch {
      setStatus('Could not save the build or write the filter.');
    } finally {
      setBusy(false);
    }
  };

  const updateActive = async () => {
    if (!activeBuildId) return;
    setBusy(true);
    try {
      const build = updateBuild(
        activeBuildId,
        resolvedName,
        state,
        customRules,
      );
      if (!build) {
        setStatus('That saved build no longer exists.');
        return;
      }
      setBuilds(listBuilds());
      onUpdated(build);
      let message = `Updated ${build.name}.`;
      if (folder.handle) {
        const result = await writeToFolder(fileNameForBuild?.(build) ?? fileName);
        message = `${message} ${result.message}`;
        if (result.ok) onWritten();
      }
      setStatus(message);
    } catch {
      setStatus('Could not update the saved build.');
    } finally {
      setBusy(false);
    }
  };

  const saveFile = async () => {
    if (!folder.handle) return;
    const result = await writeToFolder();
    setStatus(result.message);
    if (result.ok) onWritten();
  };

  return (
    <>
      <SaveBuildPanelShell dirty={dirty}>
      <SaveBuildFields
        name={nameDraft}
        placeholder={`${autoName} (auto)`}
        onNameChange={setNameDraft}
        onNameCommit={commitName}
        onSave={() => void save()}
        busy={busy || folder.busy}
        buttonLabel={busy ? 'Saving…' : activeBuildId ? 'Save as copy' : 'Save build'}
        description={<>Saves the selection and advanced rules locally. The name is a saved configuration label only; the filter filename is always generated from its selection.</>}
      />
      {children}

      {builds.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {builds.map((build) => (
            <li
              key={build.id}
              className="flex flex-wrap items-center gap-2 rounded border border-ink-700 bg-ink-900/50 px-2 py-1.5 text-xs"
            >
              <span className="min-w-0 flex-1 truncate text-zinc-300">
                {build.name}
                {build.id === activeBuildId && (
                  <span className="ml-2 rounded bg-gold-400/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-gold-300">
                    editing
                  </span>
                )}
              </span>
              <span className="text-[10px] text-zinc-400">
                {savedDateTime(build.updatedAt ?? build.createdAt)}
              </span>
              <span className="text-[10px] text-zinc-400">
                {build.customRules?.length
                  ? `${build.customRules.length} custom rules`
                  : 'preset only'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onLoad(build);
                  setStatus(`Loaded ${build.name}.`);
                }}
                className="rounded border border-ink-600 px-2 py-0.5 text-zinc-300"
              >
                Load
              </button>
              {build.id === activeBuildId && (
                <button
                  type="button"
                  onClick={() => void updateActive()}
                  disabled={busy || folder.busy}
                  className="rounded border border-gold-400/50 px-2 py-0.5 text-gold-300 disabled:opacity-40"
                >
                  Update
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  deleteBuild(build.id);
                  setBuilds(listBuilds());
                  onDeleted(build.id);
                }}
                className="rounded border border-ink-600 px-2 py-0.5 text-red-300"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <FolderSyncPanel
        title="Filters folder"
        folder={folder}
        fileName={fileName}
        autoFileName={autoFileName}
        fileNamePrefix={fileNamePrefix}
        fileNameSuffix={fileNameSuffix}
        downloadLabel="Download .filter"
        onDownload={() => {
          if (onDownload) onDownload(fileName);
          else downloadFilter(fileName, text);
          onDownloaded();
        }}
        writeLabel="Write file now"
        onWrite={() => void saveFile()}
        {...(permissionHint ? { permissionHint } : {})}
        extraActions={
          staleFiles.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `Remove ${staleFiles.length} outdated ${SITE_NAME} filter${
                      staleFiles.length === 1 ? '' : 's'
                    }? Their ${SITE_NAME} .bak copies go too.\n\n${staleFiles
                      .map((file) => file.name)
                      .join('\n')}`,
                  )
                ) {
                  void folder.remove(staleFiles.map((file) => file.name));
                }
              }}
              disabled={folder.busy}
              className="self-center text-[10px] text-red-300 underline underline-offset-2 hover:text-red-200 disabled:opacity-40"
            >
              Remove {staleFiles.length} outdated
            </button>
          ) : null
        }
        className="mt-4 border-t border-ink-700 pt-3"
      >
        {folder.files.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[11px] text-zinc-400">
              <thead className="text-[10px] uppercase tracking-wide text-zinc-400">
                <tr>
                  <th className="py-1 pr-3">File</th>
                  <th className="py-1 pr-3">Version</th>
                  <th className="py-1 pr-3">Saved</th>
                  <th className="py-1">Status</th>
                </tr>
              </thead>
              <tbody>
                {folder.files.map((file) => {
                  const updateKind = fileUpdateKind(
                    file,
                    appVersion,
                    presetVersion,
                  );
                  return (
                    <tr key={file.name} className="border-t border-ink-800">
                      <td className="py-1 pr-3 text-zinc-300">{file.name}</td>
                      <td className="py-1 pr-3">{file.appVersion ?? '—'}</td>
                      <td className="py-1 pr-3 text-zinc-400">{savedDateTime(file.modified)}</td>
                      <td className="py-1">
                        {updateKind !== null && file.selection && isOwnedFilterFile(file) && (
                          <button
                            type="button"
                            title={`Regenerate ${file.name} with the current presets`}
                            onClick={() => (onUpdateFile ?? onLoadFile)(file)}
                            className="mr-2 rounded border border-gold-400/40 px-1.5 py-0.5 text-gold-300 transition-colors hover:border-gold-400"
                          >
                            Update
                          </button>
                        )}
                        {file.selection && file.name !== fileName && (
                          <button
                            type="button"
                            onClick={() => onLoadFile(file)}
                            className="mr-2 rounded border border-ink-600 px-1.5 py-0.5 text-zinc-300 transition-colors hover:border-ink-500"
                          >
                            Load
                          </button>
                        )}
                        {isOwnedFilterFile(file) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove ${file.name} and its ${SITE_NAME} .bak copy from ${folder.handle?.name}?`,
                                )
                              ) {
                                void folder.remove([file.name]);
                              }
                            }}
                            disabled={folder.busy}
                            className="mr-2 rounded border border-ink-600 px-1.5 py-0.5 text-red-300 transition-colors hover:border-ink-500 disabled:opacity-40"
                          >
                            Delete
                          </button>
                        )}
                        {file.name === fileName && (
                          <span className="mr-2 rounded bg-gold-400/15 px-1.5 py-0.5 text-gold-300">
                            current
                          </span>
                        )}
                        {updateKind === 'version' && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                            stale
                          </span>
                        )}
                        {updateKind === 'presets' && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                            old presets
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </FolderSyncPanel>

      {status && <p className="mt-1 text-xs text-zinc-400">{status}</p>}
      </SaveBuildPanelShell>
      {footer && (
        <StickyFilterFooter
          title={footer.title}
          fileName={fileName}
          dirty={dirty}
          phaseLabel={footer.phaseLabel}
          strictnessLabel={footer.strictnessLabel}
          customRuleCount={footer.customRuleCount}
          busy={busy || folder.busy}
          onReset={footer.onReset}
          onSave={() => {
            if (activeBuildId) void updateActive();
            else void save();
          }}
          onDownload={footer.onDownload}
        />
      )}
    </>
  );
}
