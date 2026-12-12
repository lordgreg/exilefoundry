import { describe, expect, it } from 'vitest';
import {
  foreignPoe2Target,
  poe2CleanupCandidates,
  poe2FilterFileName,
  poe2OwnedFiles,
  poe2PermissionHint,
  validatePoe2ArtifactOwnership,
  type Poe2ArtifactCandidate,
} from './poe2-file.ts';
import {
  parseFilterHeader,
  type FilterFileInfo,
} from './file-system.ts';

function text(
  game: 'poe1' | 'poe2' = 'poe2',
  appVersion = '1.0.0',
  presetVersion = 'abc123',
): string {
  return `# ExileFoundry ${appVersion} - filter format 1\n# Game: ${game}\n# Presets: ${presetVersion}\nShow\n`;
}

function candidate(
  overrides: Partial<Poe2ArtifactCandidate> = {},
): Poe2ArtifactCandidate {
  return {
    compiled: true,
    game: 'poe2',
    fileName: 'exilefoundry2-sorceress.filter',
    text: text(),
    appVersion: '1.0.0',
    presetVersion: 'abc123',
    formatVersion: 1,
    ...overrides,
  };
}

function file(name: string, contents: string): FilterFileInfo {
  return {
    name,
    size: contents.length,
    modified: 0,
    ...parseFilterHeader(contents),
  };
}

const STRICT_NAME = /^exilefoundry2-[a-z0-9]+(?:-[a-z0-9]+)*\.filter$/;

describe('validatePoe2ArtifactOwnership', () => {
  it('rejects malformed candidate metadata without throwing', () => {
    for (const input of [
      null,
      { ...candidate(), text: null },
      { ...candidate(), fileName: false },
      { ...candidate(), formatVersion: Infinity },
    ]) {
      expect(validatePoe2ArtifactOwnership(input)).toEqual({ ok: false, reason: 'malformed' });
    }
  });

  it('accepts only a compiler-marked owned PoE 2 artifact', () => {
    const result = validatePoe2ArtifactOwnership(candidate());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifact).toMatchObject({
      compiled: true,
      game: 'poe2',
      fileName: 'exilefoundry2-sorceress.filter',
      appVersion: '1.0.0',
      presetVersion: 'abc123',
      formatVersion: 1,
    });
  });

  it('refuses to brand an output the compiler did not mark as successful', () => {
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ compiled: false as unknown as true }),
      ),
    ).toEqual({ ok: false, reason: 'not-compiled' });
  });

  it('rejects a PoE 1 game value before looking at the file', () => {
    expect(
      validatePoe2ArtifactOwnership(candidate({ game: 'poe1' })),
    ).toEqual({ ok: false, reason: 'wrong-game' });
  });

  it('requires the portable lowercase slug with no separators or variants', () => {
    for (const fileName of [
      'exilefoundry-sorceress.filter',
      'ExileFoundry2-sorceress.filter',
      'exilefoundry2-Sorceress.filter',
      'exilefoundry2-sorceress.filter.bak',
      'exilefoundry2-sorceress.filter ',
      'exilefoundry2-sorceress.filter.',
      'exilefoundry2-../sorceress.filter',
      'exilefoundry2-..\\sorceress.filter',
      'exilefoundry2-sorceress:evil.filter',
      'exilefoundry2-sorceress?.filter',
      'exilefoundry2-sorceress*.filter',
      'exilefoundry2-sorceress<.filter',
      'exilefoundry2-sorceress>.filter',
      'exilefoundry2-sorceress|.filter',
      'exilefoundry2-sorceress".filter',
      'exilefoundry2--sorceress.filter',
      'exilefoundry2-sorceress-.filter',
      'exilefoundry2-.filter',
      '',
    ]) {
      expect(validatePoe2ArtifactOwnership(candidate({ fileName }))).toEqual({
        ok: false,
        reason: 'file-name',
      });
    }
  });

  it('rejects empty and non-ASCII filters', () => {
    expect(
      validatePoe2ArtifactOwnership(candidate({ text: '  \n' })),
    ).toEqual({ ok: false, reason: 'empty-text' });
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ text: `${text()}Show "é"\n` }),
      ),
    ).toEqual({ ok: false, reason: 'non-ascii' });
  });

  it('rejects NUL, DEL, tab and lone CR but accepts LF and CRLF', () => {
    for (const control of [
      '\x00',
      '\x01',
      '\t',
      '\x0b',
      '\x0c',
      '\x1f',
      '\x7f',
    ]) {
      expect(
        validatePoe2ArtifactOwnership(
          candidate({ text: `${text()}Show${control}\n` }),
        ),
      ).toEqual({ ok: false, reason: 'control-char' });
    }
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ text: `${text()}Show\rMore\n` }),
      ),
    ).toEqual({ ok: false, reason: 'control-char' });
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ text: text().replace(/\n/g, '\r\n') }),
      ).ok,
    ).toBe(true);
  });

  it('never exports a header-only or comment-only artifact', () => {
    const header = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\n# Presets: abc123\n';
    expect(
      validatePoe2ArtifactOwnership(candidate({ text: header })),
    ).toEqual({ ok: false, reason: 'no-rules' });
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ text: `${header}# just a comment\n\n` }),
      ),
    ).toEqual({ ok: false, reason: 'no-rules' });
  });

  it('requires the leading ExileFoundry header and an explicit PoE 2 game line', () => {
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ text: '# ExileFoundry 1.0.0 - filter format 1\nShow\n' }),
      ),
    ).toEqual({ ok: false, reason: 'header-missing' });
    expect(
      validatePoe2ArtifactOwnership(
        candidate({
          text: '# ExileFoundry 1.0.0 - filter format 1\n# Game: poe2\nShow\n',
        }),
      ),
    ).toEqual({ ok: false, reason: 'header-missing' });
    expect(
      validatePoe2ArtifactOwnership(
        candidate({
          text: '# ExileFoundry 1.0.0 - filter format 1\n# Presets: abc123\nShow\n',
        }),
      ),
    ).toEqual({ ok: false, reason: 'header-game' });
    expect(
      validatePoe2ArtifactOwnership(candidate({ text: text('poe1') })),
    ).toEqual({ ok: false, reason: 'header-game' });
  });

  it('rejects a header that contradicts itself', () => {
    const ambiguous =
      '# ExileFoundry 1.0.0 - filter format 1\n# Game: poe2\n# Game: poe1\n# Presets: abc123\nShow\n';
    expect(
      validatePoe2ArtifactOwnership(candidate({ text: ambiguous })),
    ).toEqual({ ok: false, reason: 'header-ambiguous' });
  });

  it('accepts a file with valid ExileFoundry PoE 2 identity regardless of provenance', () => {
    const validIdentity =
      '# ExileFoundry 1.0.0 - filter format 1\n# Game: poe2\n# Presets: abc123\nShow\n';
    expect(
      validatePoe2ArtifactOwnership(
        candidate({ fileName: 'exilefoundry2-foreign.filter', text: validIdentity }),
      ).ok,
    ).toBe(true);
  });

  it('rejects declared metadata that does not match the header', () => {
    expect(
      validatePoe2ArtifactOwnership(candidate({ appVersion: '9.9.9' })),
    ).toEqual({ ok: false, reason: 'metadata-mismatch' });
    expect(
      validatePoe2ArtifactOwnership(candidate({ presetVersion: 'other' })),
    ).toEqual({ ok: false, reason: 'metadata-mismatch' });
    expect(
      validatePoe2ArtifactOwnership(candidate({ formatVersion: 2 })),
    ).toEqual({ ok: false, reason: 'metadata-mismatch' });
  });
});

describe('poe2FilterFileName', () => {
  it('always uses the exilefoundry2- prefix and a strict portable slug', () => {
    expect(poe2FilterFileName('Sorceress Spark')).toBe(
      'exilefoundry2-sorceress-spark.filter',
    );
    expect(poe2FilterFileName('Sorceress ✓')).toBe(
      'exilefoundry2-sorceress.filter',
    );
    expect(poe2FilterFileName('  ...  ')).toBe('exilefoundry2-filter.filter');
    for (const label of ['Sorceress Spark', 'A'.repeat(200), '✓']) {
      expect(poe2FilterFileName(label)).toMatch(STRICT_NAME);
    }
  });
});

describe('poe2PermissionHint', () => {
  it('uses neutral PoE 2 permission help, not the PoE 1 chmod path', () => {
    for (const platform of ['windows', 'linux', 'mac', 'unknown'] as const) {
      const hint = poe2PermissionHint(platform);
      expect(hint).toContain('Path of Exile 2');
      expect(hint).not.toMatch(/chmod|238960|compatdata\/238960/);
    }
    expect(poe2PermissionHint('linux')).toContain('2694490');
  });
});

describe('PoE 2 folder ownership selectors', () => {
  const owned = file('exilefoundry2-owned.filter', text());
  const poe1 = file('exilefoundry-poe1.filter', text('poe1'));
  const foreign = file('exilefoundry2-foreign.filter', '# NeverSink\nShow\n');
  const crossTagged = file('exilefoundry2-cross.filter', text('poe1'));
  const ambiguous = file(
    'exilefoundry2-ambiguous.filter',
    '# ExileFoundry 1.0.0 - filter format 1\n# Game: poe2\n# Game: poe1\n# Presets: abc123\n',
  );
  const all = [owned, poe1, foreign, crossTagged, ambiguous];

  it('lists only files ExileFoundry wrote for PoE 2', () => {
    expect(poe2OwnedFiles(all).map((entry) => entry.name)).toEqual([
      'exilefoundry2-owned.filter',
    ]);
  });

  it('detects a same-name foreign file case-insensitively', () => {
    expect(foreignPoe2Target(all, 'EXILEFOUNDRY2-FOREIGN.filter')).toBe(foreign);
    expect(foreignPoe2Target(all, 'exilefoundry2-owned.filter')).toBeNull();
  });

  it('never offers PoE 1 or foreign files for cleanup', () => {
    expect(poe2CleanupCandidates(all)).toEqual([owned]);
    expect(poe2CleanupCandidates(all, 'EXILEFOUNDRY2-OWNED.FILTER')).toEqual([]);
    expect(poe2CleanupCandidates(all).map((entry) => entry.name)).not.toContain(
      'exilefoundry-poe1.filter',
    );
    expect(poe2CleanupCandidates(all).map((entry) => entry.name)).not.toContain(
      'exilefoundry2-cross.filter',
    );
  });
});
