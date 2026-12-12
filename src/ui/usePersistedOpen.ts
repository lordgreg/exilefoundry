import { useCallback, useState } from 'react';
import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../core/site.ts';
import { readMigratedItem, writeItem } from './legacy-storage.ts';

const PREFIX = `${STORAGE_PREFIX}ui.`;
const LEGACY_PREFIX = `${LEGACY_STORAGE_PREFIX}ui.`;

/** Reads a remembered collapse flag, falling back when nothing is stored. */
export function readOpenFlag(key: string, fallback = false): boolean {
  if (typeof localStorage === 'undefined') return fallback;
  const newKey = PREFIX + key;
  const legacyKey = LEGACY_PREFIX + key;
  const raw = readMigratedItem(newKey, [legacyKey]);
  if (raw === null) return fallback;
  return raw === '1';
}

/** Remembers a collapse flag; storage failures are ignored. */
export function writeOpenFlag(key: string, value: boolean): void {
  writeItem(PREFIX + key, value ? '1' : '0');
}

/**
 * Collapse state for a `<details>` section, remembered per key so the user's
 * choice survives a reload.
 */
export function usePersistedOpen(
  key: string,
  defaultOpen = false,
): [boolean, (open: boolean) => void] {
  const [open, setOpenState] = useState(() => readOpenFlag(key, defaultOpen));
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      writeOpenFlag(key, next);
    },
    [key],
  );
  return [open, setOpen];
}
