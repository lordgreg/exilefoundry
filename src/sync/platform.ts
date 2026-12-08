export type Platform = 'windows' | 'linux' | 'mac' | 'unknown';

export const WINDOWS_FILTER_PATH = 'Documents\\My Games\\Path of Exile';
export const PROTON_FILTER_PATH =
  '~/.local/share/Steam/steamapps/compatdata/238960/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile';
export const PROTON_EXTRA_LIBRARY =
  '/path/to/SteamLibrary/steamapps/compatdata/238960/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile';
export const PROTON_FIND_COMMAND =
  'find ~ /mnt /media -path "*compatdata/238960*" -type d -name "Path of Exile" 2>/dev/null';
export const LINUX_WRITE_COMMAND = 'chmod u+w "/path/to/Path of Exile"';
/** Relative to a Steam library root; verified from the PoE 2 filter runbook. */
export const POE2_LINUX_FILTER_PATH =
  'steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/My Documents/My Games/Path of Exile 2';
/**
 * Documented by the pinned NeverSink PoE 2 filter README; Documents may be
 * relocated: https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/blob/1fc5b3ab99644388263fc991f832d9fac24a1f5d/README.md#L47-L50
 */
export const POE2_WINDOWS_FILTER_PATH =
  '%userprofile%\\Documents\\My Games\\Path of Exile 2';

/**
 * The in-game Build Planner watches a `BuildPlanner` folder inside the same
 * Path of Exile 2 documents directory. The Windows path and the SteamOS shape
 * are documented by GGG:
 * https://www.pathofexile.com/developer/docs/game#buildplanner
 */
export const POE2_WINDOWS_BUILD_PLANNER_PATH =
  '%userprofile%\\Documents\\My Games\\Path of Exile 2\\BuildPlanner';
export const POE2_LINUX_BUILD_PLANNER_PATH =
  'steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/My Documents/My Games/Path of Exile 2/BuildPlanner';
export const POE2_BUILD_PLANNER_FOLDER = 'BuildPlanner';

export function platformFrom(value: string): Platform {
  if (/windows|win32|win64/i.test(value)) return 'windows';
  if (/linux|x11/i.test(value)) return 'linux';
  if (/mac|darwin/i.test(value)) return 'mac';
  return 'unknown';
}

/** Best-effort: browsers expose a platform hint, not a reliable OS name. */
export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'unknown';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const value =
    nav.userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent ??
    '';
  return platformFrom(value);
}

export function writeHint(platform: Platform): string {
  if (platform === 'windows') {
    return 'Windows: right-click the folder, open Properties → Security, and give your user Modify permission.';
  }
  if (platform === 'mac') {
    return 'macOS: open Finder → Get Info → Sharing & Permissions and allow your user to read and write.';
  }
  return `Linux/Proton: make the folder writable for your user, e.g. ${LINUX_WRITE_COMMAND}.`;
}

/** PoE 2 path guidance is intentionally limited to the documented Linux target. */
export function poe2FilterPathHint(platform: Platform): string {
  if (platform === 'windows') {
    return `Windows: prefer the game's Open Folder button. The documented path is ${POE2_WINDOWS_FILTER_PATH}; relocated Documents folders may differ.`;
  }
  if (platform === 'linux') {
    return `Linux/Steam: under your Steam library, use ${POE2_LINUX_FILTER_PATH}.`;
  }
  return 'No verified PoE 2 filter-folder path is available for this platform.';
}

/** Where the game watches for `.build` files. */
export function poe2BuildPlannerPathHint(platform: Platform): string {
  if (platform === 'windows') {
    return `Windows: choose ${POE2_WINDOWS_BUILD_PLANNER_PATH}. Create it if it does not exist.`;
  }
  if (platform === 'linux') {
    return `Linux/Steam: choose the BuildPlanner folder inside your Path of Exile 2 prefix, e.g. ${POE2_LINUX_BUILD_PLANNER_PATH}.`;
  }
  return 'No verified PoE 2 BuildPlanner folder path is available for this platform.';
}

/** Why a folder write failed, in the terms of the Build Planner. */
export function poe2BuildPlannerPermissionHint(platform: Platform): string {
  if (platform === 'windows') {
    return `Windows: give your user Modify permission on the Path of Exile 2 folder. ${poe2BuildPlannerPathHint(platform)}`;
  }
  if (platform === 'mac') {
    return `macOS: allow your user to read and write the Path of Exile 2 folder. ${poe2BuildPlannerPathHint(platform)}`;
  }
  if (platform === 'linux') {
    return `Linux/Steam: make the Path of Exile 2 folder writable for your user. ${poe2BuildPlannerPathHint(platform)}`;
  }
  return `Make the Build Planner folder writable for your user. ${poe2BuildPlannerPathHint(platform)}`;
}
export const BRAVE_FILE_ACCESS_FLAG = 'brave://flags/#file-system-access-api';

export type BrowserKind =
  | 'brave'
  | 'chromium'
  | 'firefox'
  | 'safari'
  | 'unknown';

export function isBraveNavigator(nav: Navigator | undefined): boolean {
  return !!nav && 'brave' in nav;
}

/**
 * Best-effort browser family for folder-writing guidance. iOS browsers all use
 * WebKit and cannot write folders, even when their UA looks like Chrome/Edge.
 */
export function browserKindFrom(ua: string, brave: boolean): BrowserKind {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'safari';
  if (brave) return 'brave';
  if (/CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(ua)) return 'safari';
  if (/Firefox\//i.test(ua)) return 'firefox';
  if (/Edg\/|EdgA\/|OPR\/|Opera\/|Chrome\/|Chromium\/|Vivaldi\//i.test(ua)) {
    return 'chromium';
  }
  if (/Safari\/|AppleWebKit\//i.test(ua)) return 'safari';
  return 'unknown';
}

export function browserKind(): BrowserKind {
  if (typeof navigator === 'undefined') return 'unknown';
  return browserKindFrom(navigator.userAgent ?? '', 'brave' in navigator);
}

/** Brave exposes a `brave` object; the File System Access API is off by default. */
export function isBrave(): boolean {
  return browserKind() === 'brave';
}
