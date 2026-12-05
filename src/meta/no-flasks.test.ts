import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BUILDS } from './builds.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = resolve(root, 'src/generated/builds/validation/no-flasks.json');
const calibrationPath = resolve(root, 'src/generated/builds/calibration.json');

interface NoFlaskResult {
  id: string;
  seed: string;
  step: string;
  metrics: {
    dps: number;
    life: number;
    ehp: number;
    maxHit: number;
    chaosResist: number;
  };
  thresholds: Record<string, unknown>;
  pass: boolean;
  failures: string[];
}

interface NoFlaskReport {
  schemaVersion: number;
  scenario: string;
  pobRef: string;
  gatesHash: string;
  allPass: boolean;
  failedCount: number;
  stepCount: number;
  results: NoFlaskResult[];
}

const report = JSON.parse(readFileSync(reportPath, 'utf8')) as NoFlaskReport;
const calibration = JSON.parse(readFileSync(calibrationPath, 'utf8')) as {
  pobRef: string;
  gatesHash: string;
};

function measuredIds(buildId: string): string[] {
  const build = JSON.parse(
    readFileSync(resolve(root, `src/generated/builds/${buildId}.json`), 'utf8'),
  ) as {
    steps?: { sub: { id: string; measure?: boolean }[] }[];
    measurements?: Record<string, unknown>;
  };
  if (build.steps) {
    return build.steps.flatMap((root) =>
      root.sub.filter((step) => step.measure).map((step) => `${buildId}/${step.id}`),
    );
  }
  return Object.keys(build.measurements ?? {}).map((id) => `${buildId}/${id}`);
}

describe('no-flask validation report', () => {
  it('preserves the historical no-flasks comparison report', () => {
    expect(report.scenario).toBe('no-flasks');
    expect(report.schemaVersion).toBe(1);
    expect(report.pobRef).toBe(calibration.pobRef);
    expect(report.gatesHash).toBe(calibration.gatesHash);
    expect(report.allPass).toBe(report.failedCount === 0);
  });

  it('covers every measured step without affecting build eligibility', () => {
    const expected = BUILDS.flatMap((build) => measuredIds(build.id)).sort();
    const actual = report.results.map((result) => result.id).sort();
    // This report is retained historical evidence, not a live performance
    // gate. New level-100 endpoints postdate its pinned scenario and must not
    // inherit an unmeasured flask-off claim.
    const laterEndpoints = [
      'arc-elementalist/endgame-level-100',
      'boneshatter-juggernaut/endgame-level-100',
    ];
    expect(expected.filter((id) => !laterEndpoints.includes(id))).toEqual(actual);
    expect(laterEndpoints.filter((id) => actual.includes(id))).toEqual([]);
    expect(report.stepCount).toBe(actual.length);
    const reviewed = report.results.filter(
      (result) => result.seed === 'boneshatter-juggernaut',
    );
    expect(reviewed).toHaveLength(7);
    for (const result of reviewed) {
      expect(result.pass, result.id).toBe(true);
      expect(result.failures, result.id).toEqual([]);
    }
    for (const result of report.results) {
      expect(Object.keys(result.metrics).sort(), result.id).toEqual([
        'chaosResist',
        'dps',
        'ehp',
        'life',
        'maxHit',
      ]);
    }
  });

  it('keeps Repulsion legal for all no-flask gates, including the pinnacle chaos floor', () => {
    const results = report.results.filter(
      (result) => result.seed === 'meta-storm-burst-repulsion-hierophant',
    );
    expect(results).toHaveLength(8);
    for (const result of results) {
      expect(result.failures, result.id).toEqual([]);
      expect(result.pass, result.id).toBe(true);
    }
    for (const step of ['endgame-pinnacle', 'endgame-minmax']) {
      expect(results.find((result) => result.step === step)?.metrics.chaosResist).toBe(75);
    }
  });
});
