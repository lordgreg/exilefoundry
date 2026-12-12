import { useCallback, useState } from 'react';
import { LEGACY_STORAGE_PREFIX, STORAGE_PREFIX } from '../../core/site.ts';
import { readMigratedItem, writeItem } from '../legacy-storage.ts';

export type GemView = 'board' | 'table';

const DEFAULT_VIEW: GemView = 'board';
const STORAGE_KEY = `${STORAGE_PREFIX}ui.poe2-gems-view`;
const LEGACY_STORAGE_KEY = `${LEGACY_STORAGE_PREFIX}ui.poe2-gems-view`;

/** Reads the remembered gem presentation, defaulting to the socket board. */
export function readGemView(): GemView {
  if (typeof localStorage === 'undefined') return DEFAULT_VIEW;
  const raw = readMigratedItem(STORAGE_KEY, [LEGACY_STORAGE_KEY]);
  return raw === 'table' ? 'table' : DEFAULT_VIEW;
}

/** Stores the chosen presentation; blocked storage is ignored. */
export function writeGemView(view: GemView): void {
  writeItem(STORAGE_KEY, view);
}

/**
 * The PoE 2 guide's gem view, remembered across reloads and steps. The board
 * is the default; the compact table is one click away.
 */
export function useGemView(): [GemView, (view: GemView) => void] {
  const [view, setViewState] = useState<GemView>(readGemView);
  const setView = useCallback((next: GemView) => {
    setViewState(next);
    writeGemView(next);
  }, []);
  return [view, setView];
}
