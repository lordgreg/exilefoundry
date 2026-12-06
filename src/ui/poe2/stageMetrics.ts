import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';

export interface Poe2MeasuredStage {
  id: string;
  label: string;
  dps: number;
}

export type Poe2GuideRootId = 'leveling' | 'maps' | 'endgame';

/**
 * PoE 1-style short stage label. Authored triggers that do not match the
 * standard checkpoint wording keep their own text.
 */
export function poe2StageLabel(trigger: string): string {
  return trigger.replace(/^Level (\d+) modeled checkpoint$/i, 'Lv $1');
}

/** The authored short label, so both step selectors show the same text. */
export function poe2StepLabel(
  build: Poe2BuildArtifact,
  step: { id: string; trigger: string; state?: { fields: Readonly<Record<string, unknown>> } },
): string {
  const authored = build.presentation?.steps?.[step.id]?.label ?? poe2StageLabel(step.trigger);
  const characterLevel = step.state?.fields.characterLevel;
  if (typeof characterLevel !== 'number' || !Number.isFinite(characterLevel)) return authored;

  const authoredMilestone = authored
    .replace(/\b(?:(?:character|gem)[- ]?)?level[- ]?\d+\b/gi, '')
    .replace(/\bthrough\b/gi, '')
    .replace(/\s*[·—–-]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const mainSkill = step.state?.fields.mainSkill;
  const milestone = /gem[- ]level|breakpoint/i.test(authored) &&
      typeof mainSkill === 'string'
    ? mainSkill
    : authoredMilestone;
  const conciseMilestone = characterLevel === 100 && /^optimization$/i.test(milestone)
    ? 'Min-max'
    : milestone;
  return `Lv ${characterLevel}${conciseMilestone ? ` — ${conciseMilestone}` : ''}`;
}

/**
 * The three player-facing roots. `phase` is their stable authored ID; `kind`
 * remains a fallback only for legacy single-state drafts.
 */
export function poe2GuideRoots(build: Poe2BuildArtifact): {
  id: Poe2GuideRootId;
  label: string;
  steps: { id: string; label: string }[];
}[] {
  const order: Poe2GuideRootId[] = ['leveling', 'maps', 'endgame'];
  const label: Record<Poe2GuideRootId, string> = {
    leveling: 'Leveling / Campaign',
    maps: 'Maps',
    endgame: 'Endgame',
  };
  const grouped = new Map<Poe2GuideRootId, { id: string; label: string }[]>();
  for (const step of [...build.progression].sort((a, b) => a.order - b.order)) {
    const phase = (step as { phase?: string }).phase;
    const root: Poe2GuideRootId = phase === 'leveling' || phase === 'maps' || phase === 'endgame'
      ? phase
      : step.kind === 'endgame' ? 'endgame' : 'leveling';
    const entries = grouped.get(root) ?? [];
    entries.push({ id: step.id, label: poe2StepLabel(build, step) });
    grouped.set(root, entries);
  }
  return order.map((id) => ({ id, label: label[id], steps: grouped.get(id) ?? [] }));
}

/**
 * Measured Hit DPS for stages whose authored PoB2 code is exactly the code the
 * checkpoint report measured. A stage with a different code is omitted rather
 * than showing a number that belongs to another loadout, and there is no
 * fallback value: an absent measurement stays absent.
 */
export function measuredPoe2Stages(build: Poe2BuildArtifact): Poe2MeasuredStage[] {
  const checkpoints = new Map(build.evidence.checkpoints.map((checkpoint) => [checkpoint.id, checkpoint]));
  return [...build.progression]
    .sort((a, b) => a.order - b.order)
    .flatMap((step) => {
      const checkpoint = checkpoints.get(step.id);
      if (!checkpoint || !step.pobCode || !checkpoint.pobCode ||
          !checkpoint.codeSha256 || step.pobCode !== checkpoint.pobCode) return [];
      const dps = checkpoint.measurements?.hitDps;
      if (!Number.isFinite(dps)) return [];
      return [{ id: step.id, label: poe2StageLabel(step.trigger), dps: dps! }];
    });
}

/**
 * Two concise phase metrics for the catalogue and guide header, matching the
 * PoE 1 "red maps / pinnacle" line. Only measured, code-matched stages count;
 * no rating, tier or comparable DPS is invented.
 */
export function poe2PhaseMetrics(
  build: Poe2BuildArtifact,
): { id: string; label: 'Campaign' | 'Endgame'; dps: number }[] {
  const stages = measuredPoe2Stages(build);
  const byId = new Map(stages.map((stage) => [stage.id, stage]));
  const ordered = [...build.progression].sort((a, b) => a.order - b.order);
  const campaign = [...ordered].reverse().find((step) =>
    step.kind === 'campaign' &&
    (step as { phase?: string }).phase !== 'campaign-endgame-handoff' &&
    byId.has(step.id));
  const endgame = [...ordered].reverse().find((step) => step.kind === 'endgame' && byId.has(step.id));
  return [
    campaign && { id: campaign.id, label: 'Campaign' as const, dps: byId.get(campaign.id)!.dps },
    endgame && { id: endgame.id, label: 'Endgame' as const, dps: byId.get(endgame.id)!.dps },
  ].filter((metric): metric is { id: string; label: 'Campaign' | 'Endgame'; dps: number } =>
    Boolean(metric));
}
