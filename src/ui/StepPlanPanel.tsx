import type { StepPlan } from '../core/builds/types.ts';

type Advice = StepPlan['lookFor'][number] & { kind: 'gear' | 'crafting' };

function uniqueGoal(goals: readonly string[], pattern: RegExp): number | undefined {
  const indexes = goals.flatMap((goal, index) => pattern.test(goal) ? [index] : []);
  return indexes.length === 1 ? indexes[0] : undefined;
}

function goalForAdvice(goals: readonly string[], detail: Advice): number | undefined {
  // An authored note about fixing resistance gaps can override the crafting
  // slot so it sits under the elemental resistance goal instead of an upgrade.
  if (detail.kind === 'crafting' && /\bresistance gaps\b/i.test(detail.note ?? '')) {
    const capGoal = uniqueGoal(goals, /\b(?:cap|reach)\b[^.!?]*\belemental resistances?\b/i);
    if (capGoal !== undefined) return capGoal;
  }
  const slot = detail.slot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return uniqueGoal(goals, new RegExp(`\\b${slot}\\b`, 'i'));
}

function AdviceRows({ details }: { details: readonly Advice[] }) {
  return (
    <ul aria-label="Gear and crafting advice" className="space-y-2 text-xs leading-relaxed text-zinc-300">
      {details.map((detail, index) => (
        <li key={`${detail.kind}:${detail.slot}:${index}`}>
          <span className="font-semibold text-zinc-200">
            {detail.kind === 'gear' ? 'Look for' : 'Crafting'} ({detail.slot}):
          </span>{' '}
          {detail.mods.join(', ')}
          {detail.note && <p className="mt-0.5 text-zinc-400">{detail.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function AdviceDisclosure({ details, label }: { details: readonly Advice[]; label: string }) {
  return (
    <details className="mt-2 text-sm text-zinc-300">
      <summary className="cursor-pointer text-xs font-medium text-gold-200">{label}</summary>
      <div className="mt-2 border-l border-ink-700 pl-3">
        <AdviceRows details={details} />
      </div>
    </details>
  );
}

export default function StepPlanPanel({ plan, step }: { plan: StepPlan; step: string }) {
  const grouped = plan.goals.map(goal => ({ goal, details: [] as Advice[] }));
  const unmatched: Advice[] = [];
  const advice: Advice[] = [
    ...plan.lookFor.map(entry => ({ ...entry, kind: 'gear' as const })),
    ...(plan.crafting ?? []).map(entry => ({ ...entry, kind: 'crafting' as const })),
  ];
  for (const detail of advice) {
    const index = goalForAdvice(plan.goals, detail);
    const details = index === undefined ? unmatched : grouped[index]!.details;
    details.push(detail);
  }

  return (
    <div key={step} className="rounded-xl border border-ink-700 bg-ink-900/40 px-4 sm:px-5">
      {grouped.length > 0 && (
        <ol aria-label="Priorities this step" className="divide-y divide-ink-700">
          {grouped.map(({ goal, details }, index) => (
            <li key={`${index}:${goal}`} className="grid grid-cols-[auto_1fr] items-start gap-x-3 py-3">
              <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full border text-xs ${
                index === 0 ? 'border-emerald-400/40 text-emerald-200' : 'border-ink-600 text-zinc-300'
              }`}>
                {index + 1}
              </span>
              <div>
                <h4 className="text-sm font-semibold leading-6 text-white">{goal}</h4>
                {details.length === 1 && details[0]?.kind === 'gear' && !details[0].note ? (
                  <div className="mt-0.5"><AdviceRows details={details} /></div>
                ) : details.length > 0 && (
                  <AdviceDisclosure details={details} label="Gear & crafting details" />
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {unmatched.length > 0 && (
        <div className={`py-2 ${grouped.length ? 'border-t border-ink-700' : ''}`}>
          {grouped.length > 0 ? (
            <AdviceDisclosure details={unmatched} label="Other gear & crafting details" />
          ) : (
            <AdviceRows details={unmatched} />
          )}
        </div>
      )}
    </div>
  );
}
