import {
  validatePoe2CandidateState,
  type Poe2CandidateState,
  type Poe2CatalogueIds,
  type Poe2Phase,
  type Poe2Strictness,
} from './candidate-state.ts';
import { DEFAULT_THEME } from '../../core/filter/themes.ts';

export interface Poe2FamilyOption {
  id: string;
  name: string;
  summary: string;
}

export interface Poe2AscendancyOption {
  id: string;
  name: string;
  className: string;
  defaultFamilyId?: string;
}

export interface Poe2PhaseOption {
  id: Poe2Phase;
  name: string;
}

export interface Poe2StrictnessOption {
  id: Poe2Strictness;
  name: string;
}

export interface Poe2BuildFilterOption {
  id: string;
  name: string;
  summary: string;
  className?: string;
  ascendancy?: string;
  mainSkill?: string;
  phaseNotice?: Partial<Record<Poe2Phase, string>>;
}

/** The catalogue data the candidate UI may render. It never includes guides. */
export interface Poe2Catalogue {
  version: string;
  families: readonly Poe2FamilyOption[];
  ascendancies: readonly Poe2AscendancyOption[];
  phases: readonly Poe2PhaseOption[];
  strictness: readonly Poe2StrictnessOption[];
}

export type Poe2CatalogueValidation =
  | { ok: true; catalogue: Poe2Catalogue }
  | { ok: false; errors: readonly string[] };

export interface Poe2StatePatch {
  mode?: Poe2CandidateState['mode'];
  familyId?: string;
  ascendancyId?: string;
  buildId?: string;
  phase?: Poe2Phase;
  strictness?: Poe2Strictness;
  league?: Poe2CandidateState['league'];
  theme?: Poe2CandidateState['theme'];
}

export interface Poe2SelectionSummary {
  title: string;
  eyebrow: string;
  summary: string;
}

export const POE2_MODES = [
  {
    id: 'family',
    label: 'By family',
    hint: 'Prioritize a weapon and gear family.',
  },
  {
    id: 'ascendancy',
    label: 'By ascendancy',
    hint: 'Start from a class profile.',
  },
  {
    id: 'build',
    label: 'Our builds',
    hint: 'One of our authored builds.',
  },
  {
    id: 'from-scratch',
    label: 'From scratch',
    hint: 'Blank priority filter; My rules decide what changes.',
  },
] as const satisfies readonly {
  id: Poe2CandidateState['mode'];
  label: string;
  hint: string;
}[];

const PHASES: readonly Poe2Phase[] = ['campaign', 'maps', 'endgame'];
const STRICTNESS: readonly Poe2Strictness[] = ['soft', 'strict', 'uber'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function uniqueIds(
  entries: readonly { id: string }[],
  label: string,
  errors: string[],
): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.id)) errors.push(`Duplicate ${label} id "${entry.id}".`);
    seen.add(entry.id);
  }
}

function readOptions<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  errors: string[],
): { id: T; name: string }[] {
  if (!Array.isArray(value)) {
    errors.push(`${label} must be an array.`);
    return [];
  }
  const options: { id: T; name: string }[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      !hasOnlyKeys(entry, ['id', 'name']) ||
      typeof entry.id !== 'string' ||
      !allowed.includes(entry.id as T) ||
      !isNonEmptyString(entry.name)
    ) {
      errors.push(`Invalid ${label} option.`);
      continue;
    }
    if (seen.has(entry.id)) errors.push(`Duplicate ${label} id "${entry.id}".`);
    seen.add(entry.id);
    options.push({ id: entry.id as T, name: entry.name });
  }
  for (const id of allowed) {
    if (!seen.has(id)) errors.push(`${label} is missing "${id}".`);
  }
  return options;
}

/**
 * Validates the already-normalised catalogue the UI renders. Extra fields are
 * rejected so an unfinished preset shape cannot be mistaken for this model.
 */
export function validatePoe2Catalogue(value: unknown): Poe2CatalogueValidation {
  if (!isRecord(value)) return { ok: false, errors: ['Catalogue must be an object.'] };
  const errors: string[] = [];
  if (
    !hasOnlyKeys(value, [
      'version',
      'families',
      'ascendancies',
      'phases',
      'strictness',
    ])
  ) {
    errors.push('Catalogue has unsupported fields.');
  }
  if (!isNonEmptyString(value.version)) errors.push('Catalogue version is required.');

  const families: Poe2FamilyOption[] = [];
  if (!Array.isArray(value.families) || value.families.length === 0) {
    errors.push('Catalogue families must be a non-empty array.');
  } else {
    for (const entry of value.families) {
      if (
        !isRecord(entry) ||
        !hasOnlyKeys(entry, ['id', 'name', 'summary']) ||
        typeof entry.id !== 'string' ||
        !ID_PATTERN.test(entry.id) ||
        !isNonEmptyString(entry.name) ||
        typeof entry.summary !== 'string'
      ) {
        errors.push('Invalid family option.');
        continue;
      }
      families.push({ id: entry.id, name: entry.name, summary: entry.summary });
    }
    uniqueIds(families, 'family', errors);
  }

  const ascendancies: Poe2AscendancyOption[] = [];
  if (!Array.isArray(value.ascendancies)) {
    errors.push('Catalogue ascendancies must be an array.');
  } else {
    for (const entry of value.ascendancies) {
      if (
        !isRecord(entry) ||
        !hasOnlyKeys(entry, ['id', 'name', 'className', 'defaultFamilyId']) ||
        typeof entry.id !== 'string' ||
        !ID_PATTERN.test(entry.id) ||
        !isNonEmptyString(entry.name) ||
        !isNonEmptyString(entry.className) ||
        (entry.defaultFamilyId !== undefined && !isNonEmptyString(entry.defaultFamilyId))
      ) {
        errors.push('Invalid ascendancy option.');
        continue;
      }
      if (
        entry.defaultFamilyId !== undefined &&
        !families.some((family) => family.id === entry.defaultFamilyId)
      ) {
        errors.push(
          `Ascendancy "${entry.id}" references unknown family "${entry.defaultFamilyId}".`,
        );
        continue;
      }
      ascendancies.push({
        id: entry.id,
        name: entry.name,
        className: entry.className,
        ...(entry.defaultFamilyId !== undefined
          ? { defaultFamilyId: entry.defaultFamilyId }
          : {}),
      });
    }
    uniqueIds(ascendancies, 'ascendancy', errors);
  }

  const phases = readOptions(value.phases, PHASES, 'phase', errors);
  const strictness = readOptions(
    value.strictness,
    STRICTNESS,
    'strictness',
    errors,
  );
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    catalogue: {
      version: isNonEmptyString(value.version) ? value.version : '',
      families,
      ascendancies,
      phases,
      strictness,
    },
  };
}

function readCompiledEntity(
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
  errors: string[],
): Record<string, unknown> | null {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, [...required, ...optional]) ||
    required.some((key) => !(key in value))
  ) {
    errors.push('Compiled preset entity has an unsupported shape.');
    return null;
  }
  return value;
}

/**
 * Adapts the standalone compiled PoE 2 preset artifact from #59 without
 * importing it, so the UI can land before that pipeline is merged. The
 * artifact must not contain a meta/guide snapshot, because PoE 2 guides are
 * not available.
 */
export function toPoe2Catalogue(value: unknown): Poe2CatalogueValidation {
  if (!isRecord(value)) return { ok: false, errors: ['Compiled presets must be an object.'] };
  const errors: string[] = [];
  if (value.game !== 'poe2') errors.push('Compiled presets are not for PoE 2.');
  if (value.meta !== null && value.meta !== undefined) {
    errors.push('PoE 2 meta/guide presets are not available.');
  }
  if (!Array.isArray(value.families)) {
    errors.push('Compiled families must be an array.');
    return { ok: false, errors };
  }
  if (!Array.isArray(value.ascendancies)) {
    errors.push('Compiled ascendancies must be an array.');
    return { ok: false, errors };
  }

  const families: Poe2FamilyOption[] = [];
  for (const entry of value.families) {
    const family = readCompiledEntity(
      entry,
      ['id', 'name'],
      ['kind', 'summary', 'gearFocus', 'armourTags', 'shieldTags', 'excludedBases', 'excludedMagicBases', 'excludedClasses'],
      errors,
    );
    if (family) {
      families.push({
        id: String(family.id ?? ''),
        name: String(family.name ?? ''),
        summary: typeof family.summary === 'string' ? family.summary : '',
      });
    }
  }

  const ascendancies: Poe2AscendancyOption[] = [];
  for (const entry of value.ascendancies) {
    const ascendancy = readCompiledEntity(
      entry,
      ['id', 'name', 'characterClass'],
      ['kind', 'defaultFamily'],
      errors,
    );
    if (ascendancy) {
      ascendancies.push({
        id: String(ascendancy.id ?? ''),
        name: String(ascendancy.name ?? ''),
        className: String(ascendancy.characterClass ?? ''),
        ...(typeof ascendancy.defaultFamily === 'string'
          ? { defaultFamilyId: ascendancy.defaultFamily }
          : {}),
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return validatePoe2Catalogue({
    version: typeof value.version === 'string' ? value.version : '',
    families,
    ascendancies,
    phases: value.phases,
    strictness: value.strictness,
  });
}

export function poe2CatalogueIds(catalogue: Poe2Catalogue): Poe2CatalogueIds {
  return {
    families: catalogue.families.map((family) => family.id),
    ascendancies: catalogue.ascendancies.map((ascendancy) => ascendancy.id),
  };
}

export function poe2BuildIds(
  builds: readonly Poe2BuildFilterOption[] = [],
): readonly string[] {
  return builds.map(({ id }) => id);
}

export function getPoe2Family(
  catalogue: Poe2Catalogue,
  id: string,
): Poe2FamilyOption | undefined {
  return catalogue.families.find((family) => family.id === id);
}

export function getPoe2Ascendancy(
  catalogue: Poe2Catalogue,
  id: string,
): Poe2AscendancyOption | undefined {
  return catalogue.ascendancies.find((ascendancy) => ascendancy.id === id);
}

export function defaultPoe2State(catalogue: Poe2Catalogue): Poe2CandidateState {
  return {
    mode: 'from-scratch',
    phase: catalogue.phases[0]?.id ?? 'campaign',
    strictness: catalogue.strictness[0]?.id ?? 'soft',
    league: 'current',
    theme: DEFAULT_THEME,
  };
}

/**
 * Applies one UI change and validates the result. An unsupported combination
 * returns null instead of being coerced into a different selection.
 */
export function updatePoe2State(
  current: Poe2CandidateState,
  patch: Poe2StatePatch,
  catalogue: Poe2Catalogue,
  builds: readonly Poe2BuildFilterOption[] = [],
): Poe2CandidateState | null {
  const mode = patch.mode ?? current.mode;
  const phase = patch.phase ?? current.phase;
  const strictness = patch.strictness ?? current.strictness;
  const league = patch.league ?? current.league;
  const theme = patch.theme ?? current.theme;
  const selectionStyle = {
    ...(league ? { league } : {}),
    ...(theme ? { theme } : {}),
  };

  let candidate: Record<string, unknown>;
  if (mode === 'from-scratch') {
    candidate = { mode, phase, strictness, ...selectionStyle };
  } else if (mode === 'family') {
    const familyId =
      patch.familyId ??
      (current.mode === 'family' && getPoe2Family(catalogue, current.familyId)
        ? current.familyId
        : catalogue.families[0]?.id);
    candidate = { mode, familyId, phase, strictness, ...selectionStyle };
  } else if (mode === 'ascendancy') {
    const ascendancyId =
      patch.ascendancyId ??
      (current.mode === 'ascendancy' ? current.ascendancyId : catalogue.ascendancies[0]?.id);
    const ascendancy = ascendancyId
      ? getPoe2Ascendancy(catalogue, ascendancyId)
      : undefined;
    const familyId =
      patch.familyId ??
      (current.mode === 'ascendancy' &&
      current.familyId &&
      getPoe2Family(catalogue, current.familyId)
        ? current.familyId
        : ascendancy?.defaultFamilyId);
    candidate = {
      mode,
      ascendancyId,
      ...(familyId ? { familyId } : {}),
      phase,
      strictness,
      ...selectionStyle,
    };
  } else {
    const buildId =
      patch.buildId ??
      (current.mode === 'build' && builds.some(({ id }) => id === current.buildId)
        ? current.buildId
        : builds[0]?.id);
    candidate = { mode, buildId, phase, strictness, ...selectionStyle };
  }

  return validatePoe2CandidateState(candidate, {
    ...poe2CatalogueIds(catalogue),
    builds: poe2BuildIds(builds),
  });
}

export function describePoe2Selection(
  catalogue: Poe2Catalogue,
  state: Poe2CandidateState,
  builds: readonly Poe2BuildFilterOption[] = [],
): Poe2SelectionSummary {
  if (state.mode === 'family') {
    const family = getPoe2Family(catalogue, state.familyId);
    return {
      title: family?.name ?? state.familyId,
      eyebrow: 'Family preset',
      summary:
        family?.summary ??
        'Gear-family focus from the reviewed PoE 2 candidate catalogue.',
    };
  }
  if (state.mode === 'ascendancy') {
    const ascendancy = getPoe2Ascendancy(catalogue, state.ascendancyId);
    const family = state.familyId
      ? getPoe2Family(catalogue, state.familyId)
      : undefined;
    return {
      title: ascendancy?.name ?? state.ascendancyId,
      eyebrow: `${ascendancy?.className ?? 'Ascendancy'} / Ascendancy`,
      summary: family
        ? `${family.name} equipment focus.`
        : 'Class-based equipment priorities.',
    };
  }
  if (state.mode === 'build') {
    const build = builds.find(({ id }) => id === state.buildId);
    const phaseNotice = build?.phaseNotice?.[state.phase];
    const eyebrow =
      build?.className && build.ascendancy
        ? `${build.className} / ${build.ascendancy}`
        : 'Build candidate';
    return {
      title: build?.name ?? state.buildId,
      eyebrow,
      summary: [build?.summary, phaseNotice].filter(Boolean).join(' '),
    };
  }
  return {
    title: 'From Scratch',
    eyebrow: 'Custom filter',
    summary:
      'No preset gear focus. The currency, gem and waystone matrix still applies; My rules are added on top.',
  };
}
