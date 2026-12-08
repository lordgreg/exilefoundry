import { useMemo, useState } from 'react';
import {
  buildPoe2BuildPlannerFile,
  type BuildPlannerExport,
} from '../../../compiled-data/poe2BuildPlanner.ts';
import type { Poe2Guide } from '../../../compiled-data/poe2Guides.ts';
import {
  poe2BuildPlannerSubscribeUrl,
  POE2_BUILD_PLANNER_UPLOAD_URL,
} from '../../../core/data/poe2-build-planner.ts';
import { hashText } from '../../../sync/snapshot.ts';
import { usePoe2BuildPlannerFolder } from '../../save/usePoe2BuildPlannerFolder.ts';
import { copyText, downloadFilter } from '../../download.ts';

export type BuildPlannerPreview =
  | { ok: true; value: BuildPlannerExport }
  | { ok: false; error: string };

export interface BuildPlannerExportState {
  preview: BuildPlannerPreview;
  folder: ReturnType<typeof usePoe2BuildPlannerFolder>;
  status: string | null;
  copied: boolean;
  changedSinceWrite: boolean;
  subscribeUrl: string | undefined;
  uploadUrl: string;
  download: () => void;
  publish: () => void;
  copyJson: () => Promise<void>;
  write: () => Promise<void>;
}

/**
 * One export for every design variant: build the whole-guide file, download
 * it, and keep the BuildPlanner folder state. The variants only choose how to
 * show this.
 */
export function useBuildPlannerExport(
  guide: Poe2Guide,
): BuildPlannerExportState {
  const preview = useMemo<BuildPlannerPreview>(() => {
    try {
      return { ok: true, value: buildPoe2BuildPlannerFile(guide) };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'The export could not be built.',
      };
    }
  }, [guide]);

  const folder = usePoe2BuildPlannerFolder();
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [written, setWritten] = useState<{ fileName: string; hash: string } | null>(null);

  const currentHash = preview.ok ? hashText(preview.value.text) : '';
  const writtenForCurrent =
    preview.ok && written?.fileName === preview.value.fileName;
  const changedSinceWrite =
    writtenForCurrent && written !== null && written.hash !== currentHash;
  const subscribeUrl = poe2BuildPlannerSubscribeUrl(guide.pathofexile2BuildId);

  const download = () => {
    if (!preview.ok) {
      setStatus(preview.error);
      return;
    }
    downloadFilter(preview.value.fileName, preview.value.text);
    setStatus(`Downloaded ${preview.value.fileName}.`);
  };

  const publish = () => {
    if (!preview.ok) {
      setStatus(preview.error);
      return;
    }
    downloadFilter(preview.value.fileName, preview.value.text);
    if (typeof window !== 'undefined') {
      window.open(
        POE2_BUILD_PLANNER_UPLOAD_URL,
        '_blank',
        'noopener,noreferrer',
      );
    }
    setStatus(
      `Downloaded ${preview.value.fileName}. Add it once on the official upload page that opened.`,
    );
  };

  const copyJson = async () => {
    if (!preview.ok) return;
    setCopied(false);
    const ok = await copyText(preview.value.text);
    setCopied(ok);
    setStatus(ok ? 'Copied the .build JSON.' : 'Copy failed.');
  };

  const write = async () => {
    if (!preview.ok) {
      setStatus(preview.error);
      return;
    }
    const result = await folder.write(preview.value.fileName, preview.value.text);
    setStatus(result.message);
    if (result.ok) {
      setWritten({ fileName: preview.value.fileName, hash: currentHash });
    }
  };

  return {
    preview,
    folder,
    status: status ?? folder.status,
    copied,
    changedSinceWrite,
    subscribeUrl,
    uploadUrl: POE2_BUILD_PLANNER_UPLOAD_URL,
    download,
    publish,
    copyJson,
    write,
  };
}
