import type { ReactNode } from 'react';
import type { GameId } from '../core/games/types.ts';
import type { StepPlan } from '../core/builds/types.ts';
import { CHECKLISTS, whereLine, type ChecklistEntry } from './quest-checklist/checklist.ts';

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

export interface PlanGroup {
  goal: string;
  details: Advice[];
}

/** Assign each gear or crafting entry to the one authored goal that names it. */
export function groupPlan(plan: StepPlan): { grouped: PlanGroup[]; unmatched: Advice[] } {
  const grouped: PlanGroup[] = plan.goals.map((goal) => ({ goal, details: [] }));
  const unmatched: Advice[] = [];
  const advice: Advice[] = [
    ...plan.lookFor.map((entry) => ({ ...entry, kind: 'gear' as const })),
    ...(plan.crafting ?? []).map((entry) => ({ ...entry, kind: 'crafting' as const })),
  ];
  for (const detail of advice) {
    const index = goalForAdvice(plan.goals, detail);
    const details = index === undefined ? unmatched : grouped[index]!.details;
    details.push(detail);
  }
  return { grouped, unmatched };
}

export function adviceLine(detail: Advice): { line: string; note?: string } {
  return {
    line: `${detail.kind === 'gear' ? 'Look for' : 'Crafting'} (${detail.slot}): ${detail.mods.join(', ')}`,
    ...(detail.note ? { note: detail.note } : {}),
  };
}

function Badge({ number, tone }: { number?: number; tone: 'task' | 'reward' | 'extra' }) {
  const frame =
    tone === 'task'
      ? 'border-ink-500 text-zinc-200'
      : tone === 'reward'
        ? 'border-gold-400/50 bg-gold-400/10'
        : 'border-ink-600';
  return (
    <span
      aria-hidden="true"
      className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs ${frame}`}
    >
      {number ?? <span className={`size-1.5 rounded-full ${tone === 'extra' ? 'bg-zinc-500' : 'bg-gold-400'}`} />}
    </span>
  );
}

function Row({
  number,
  tone,
  title,
  lines,
  muted = false,
}: {
  number?: number;
  tone: 'task' | 'reward' | 'extra';
  title: ReactNode;
  lines?: readonly { line: string; note?: string }[];
  muted?: boolean;
}) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-3 py-3">
      <Badge number={number} tone={tone} />
      <div className="min-w-0">
        <p className={`text-sm font-semibold leading-snug ${muted ? 'text-zinc-300' : 'text-white'}`}>
          {title}
        </p>
        {lines?.map((entry, index) => (
          <p key={index} className="mt-1 text-xs leading-relaxed text-zinc-400">
            {entry.line}
            {entry.note && <span className="mt-0.5 block">{entry.note}</span>}
          </p>
        ))}
      </div>
    </li>
  );
}

/**
 * What to do at this checkpoint, with the campaign rewards still available
 * beside it. Both columns use the same rows; priorities are numbered, rewards
 * carry a gold dot so they never read as an ordered step.
 */
function ActList({ rewards, acts }: { rewards: readonly ChecklistEntry[]; acts: number[] }) {
  return (
    <div className="divide-y divide-ink-700">
      {acts.map((act) => {
        const entries = rewards.filter((entry) => entry.act === act);
        return (
          <details key={act} className="py-2">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300">
              Act {act}
              <span className="ml-2 font-normal normal-case tracking-normal text-zinc-500">{entries.length}</span>
            </summary>
            <ul className="mt-1">
              {entries.map((entry) => (
                <Row
                  key={entry.id}
                  tone="reward"
                  title={entry.reward}
                  lines={[{ line: whereLine(entry) }]}
                />
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

export default function StepPlanPanel({
  plan,
  step,
  game,
  act,
}: {
  plan: StepPlan;
  step: string;
  game: GameId;
  /** Campaign act of this checkpoint; drives which rewards are shown. */
  act?: number;
}) {
  const { grouped, unmatched } = groupPlan(plan);
  const allRewards = CHECKLISTS[game];
  const acts = [...new Set(allRewards.map((entry) => entry.act))].sort((a, b) => a - b);
  // Past the last act (maps and endgame) every reward is listed, collapsed.
  const lateGame = act === undefined || act >= acts.length;
  const reachable = lateGame
    ? allRewards
    : allRewards.filter((entry) => entry.act <= act);

  return (
    <div key={step} className="grid gap-x-6 gap-y-5 md:grid-cols-2">
      <section aria-labelledby="step-plan-tasks">
        <h4
          id="step-plan-tasks"
          className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300"
        >
          What to do
        </h4>
        <ul aria-label="Priorities this step" className="mt-1 divide-y divide-ink-700">
          {grouped.map((group, index) => (
            <Row
              key={`${index}:${group.goal}`}
              number={index + 1}
              tone="task"
              title={group.goal}
              lines={group.details.map(adviceLine)}
            />
          ))}
          {unmatched.map((detail, index) => {
            const text = adviceLine(detail);
            return (
              <Row
                key={`other-${index}`}
                tone="extra"
                title={`Also ${text.line.charAt(0).toLowerCase()}${text.line.slice(1)}`}
                lines={text.note ? [{ line: text.note }] : []}
                muted
              />
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="step-plan-rewards">
        <h4
          id="step-plan-rewards"
          className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-300"
        >
          Campaign rewards
        </h4>
        {!lateGame && act !== undefined && (
          <p className="mt-0.5 text-xs text-zinc-500">Through Act {act}.</p>
        )}
        {lateGame ? (
          <div className="mt-1">
            <ActList rewards={allRewards} acts={acts} />
          </div>
        ) : (
          <ul className="mt-1 divide-y divide-ink-700">
            {reachable.map((entry) => (
              <Row
                key={entry.id}
                tone="reward"
                title={entry.reward}
                lines={[{ line: `Act ${entry.act}: ${whereLine(entry)}` }]}
              />
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-zinc-400">
          {lateGame ? `All ${allRewards.length} rewards, by act.` : `${reachable.length} of ${allRewards.length} shown.`}{' '}
          <a
            href={`./quest-checklist.html?game=${game}`}
            className="text-gold-300 underline underline-offset-4 hover:text-gold-200"
          >
            Open the full reward checklist
          </a>
          .
        </p>
      </section>
    </div>
  );
}
