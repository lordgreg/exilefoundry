/**
 * Storage migration helpers for the ExileFoundry rebrand.
 *
 * Reads raw strings from the new key first, then falls back to legacy keys.
 * On legacy hit, writes the raw value to the new key and removes the legacy key.
 * All functions are dependency-free and safe to use when storage is blocked.
 */

function readMigratedFromStorage(
  storage: Storage,
  newKey: string,
  legacyKeys: readonly string[],
): string | null {
  try {
    const current = storage.getItem(newKey);
    if (current !== null) return current;

    for (const legacyKey of legacyKeys) {
      const legacy = storage.getItem(legacyKey);
      if (legacy !== null) {
        try {
          storage.setItem(newKey, legacy);
          storage.removeItem(legacyKey);
        } catch {
          // Ignore quota/blocked storage during migration; still return legacy value.
        }
        return legacy;
      }
    }
  } catch {
    // Ignore blocked storage.
  }
  return null;
}

function writeToStorage(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeFromStorage(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore blocked storage.
  }
}

export function readMigratedItem(
  newKey: string,
  legacyKeys: readonly string[],
): string | null {
  return readMigratedFromStorage(localStorage, newKey, legacyKeys);
}

export function writeItem(key: string, value: string): boolean {
  return writeToStorage(localStorage, key, value);
}

export function removeItem(key: string): void {
  removeFromStorage(localStorage, key);
}

export function readMigratedSessionItem(
  newKey: string,
  legacyKeys: readonly string[],
): string | null {
  return readMigratedFromStorage(sessionStorage, newKey, legacyKeys);
}

export function writeSessionItem(key: string, value: string): boolean {
  return writeToStorage(sessionStorage, key, value);
}

export function removeSessionItem(key: string): void {
  removeFromStorage(sessionStorage, key);
}
