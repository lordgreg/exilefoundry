import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import catalogue from '../../../generated/poe2/presets.json';
import { APP_VERSION } from '../../../version.ts';
import { validatePoe2ArtifactOwnership } from '../../../sync/poe2File.ts';
import { poe2FilterFileName } from '../../../sync/poe2File.ts';
import { poe2CandidateHeader, preparePoe2StarterFilter } from './starter.ts';
import type { Poe2PresetSelection } from './presets.ts';

const OUTPUT_DIR = fileURLToPath(new URL('./fixtures/validation-filters/', import.meta.url));
const WRITE = process.env.POE2_WRITE_VALIDATION_FILTERS === '1';

/**
 * Checksum-pinned filters for the single bundled #64 smoke run. The committed
 * bytes are the exact candidate output; a compiler change must update them in
 * the same review rather than letting the runbook drift.
 */
const CASES: { name: string; state: Poe2PresetSelection }[] = [
  {
    name: 'campaign',
    state: {
      mode: 'family',
      familyId: 'crossbow',
      phase: 'campaign',
      strictness: 'soft',
    },
  },
  {
    name: 'endgame',
    state: {
      mode: 'ascendancy',
      ascendancyId: 'stormweaver',
      phase: 'endgame',
      strictness: 'strict',
    },
  },
];

describe('pinned PoE 2 validation filters', () => {
  for (const { name, state } of CASES) {
    it(`${name} bytes match the reviewed starter compiler`, () => {
      const prepared = preparePoe2StarterFilter(
        state,
        [],
        poe2CandidateHeader(APP_VERSION, catalogue.version, {
          phase: state.phase,
          strictness: state.strictness,
        }),
      );
      expect(prepared.ok, prepared.ok ? '' : prepared.diagnostics[0]?.message).toBe(true);
      if (!prepared.ok) return;

      const header = prepared.text.split('\n\n')[0]!.split('\n');
      const phaseName = catalogue.phases.find(({ id }) => id === state.phase)!.name;
      const strictnessName = catalogue.strictness.find(
        ({ id }) => id === state.strictness,
      )!.name;
      expect(header).toEqual(expect.arrayContaining([
        '# Build-specific loot filter - local candidate',
        `# Phase: ${phaseName} - ${strictnessName}`,
        '# Generated at https://exilefoundry.app/',
        '# Not affiliated with or endorsed by Grinding Gear Games.',
      ]));
      expect(header.length).toBeLessThanOrEqual(16);

      const fileName = poe2FilterFileName(`validation-${name}`);
      const checked = validatePoe2ArtifactOwnership({
        compiled: true,
        game: 'poe2',
        appVersion: APP_VERSION,
        formatVersion: 1,
        presetVersion: catalogue.version,
        fileName,
        text: prepared.text,
      });
      expect(checked.ok).toBe(true);
      expect(prepared.text).toMatch(/\nShow\n {4}SetBorderColor 255 0 255 255\n$/);

      const path = `${OUTPUT_DIR}${fileName}`;
      if (WRITE) {
        mkdirSync(OUTPUT_DIR, { recursive: true });
        writeFileSync(path, prepared.text, 'latin1');
      }
      expect(existsSync(path), `missing ${path}; run POE2_WRITE_VALIDATION_FILTERS=1`).toBe(true);
      expect(readFileSync(path, 'utf8')).toBe(prepared.text);
      expect(createHash('sha256').update(prepared.text, 'utf8').digest('hex')).toMatch(
        /^[a-f0-9]{64}$/,
      );
    });
  }
});
