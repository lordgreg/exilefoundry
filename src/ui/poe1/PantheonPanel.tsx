import {
  BANDITS,
  PANTHEON_MAJOR,
  PANTHEON_MINOR,
  getBandit,
  getMajorGod,
  getMinorGod,
} from '../../compiled-data/pantheon.ts';
import PantheonSigil, { type SigilSize } from './PantheonSigil.tsx';

interface CatalogueEntry {
  id: string;
  name: string;
  effect: string;
  type: 'Major' | 'Minor' | 'Bandit';
}

function PickCard({
  role,
  sigilId,
  name,
  effect,
  meta,
  sigil,
  bandit = false,
}: {
  role: string;
  sigilId: string;
  name: string;
  effect: string;
  meta: string;
  sigil: SigilSize;
  bandit?: boolean;
}) {
  return (
    <article
      className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-4 ${
        bandit
          ? 'border-[#332c22] bg-[#1f1b15]/40 shadow-[0_22px_40px_-38px_#000]'
          : 'border-ink-700 bg-ink-800/40 shadow-[0_22px_40px_-38px_#000]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9px] uppercase leading-4 tracking-[0.16em] text-zinc-400">
          {role}
        </p>
        <span className="rounded-full border border-gold-400/40 bg-gold-400/[0.08] px-2 py-0.5 text-[8.5px] uppercase tracking-[0.14em] text-gold-300">
          Build pick
        </span>
      </div>
      <div className="flex items-center gap-3">
        <PantheonSigil id={sigilId} size={sigil} lit />
        <h4 className="text-base font-semibold leading-tight tracking-[-0.01em] text-[#f4f0e6]">
          {name}
        </h4>
      </div>
      <p className="text-xs leading-relaxed text-zinc-400">{effect}</p>
      <p className="mt-auto flex items-center gap-1 border-t border-ink-800 pt-2 text-[9px] uppercase tracking-[0.12em] text-zinc-400">
        {meta}
      </p>
    </article>
  );
}

/**
 * The pantheon and bandit choices read as one decision block: the two gods and
 * the bandit the build keeps, the reason, and the full catalogue one click
 * away. The gods are a fixed recommendation, so nothing here is interactive
 * except the disclosure.
 */
export default function PantheonPanel({
  major,
  minor,
  bandit,
  note,
}: {
  major: string;
  minor: string;
  bandit: string;
  note?: string;
}) {
  const selectedMajor = getMajorGod(major);
  const selectedMinor = getMinorGod(minor);
  const selectedBandit = getBandit(bandit);

  const otherBandits = Object.entries(BANDITS).filter(([id]) => id !== bandit);

  const catalogue: CatalogueEntry[] = [
    ...Object.entries(PANTHEON_MAJOR).map(([id, god]) => ({
      id,
      ...god,
      type: 'Major' as const,
    })),
    ...Object.entries(PANTHEON_MINOR).map(([id, god]) => ({
      id,
      ...god,
      type: 'Minor' as const,
    })),
    ...Object.entries(BANDITS).map(([id, choice]) => ({
      id,
      ...choice,
      type: 'Bandit' as const,
    })),
  ];

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-[1.15fr_1.15fr_0.9fr]">
        <PickCard
          role="Major god"
          sigilId={major}
          name={selectedMajor?.name ?? major}
          effect={selectedMajor?.effect ?? ''}
          meta="Permanent · all steps"
          sigil="xl"
        />
        <PickCard
          role="Minor god"
          sigilId={minor}
          name={selectedMinor?.name ?? minor}
          effect={selectedMinor?.effect ?? ''}
          meta="Permanent · all steps"
          sigil="xl"
        />
        <PickCard
          role="Bandit"
          sigilId={bandit}
          name={selectedBandit?.name ?? bandit}
          effect={selectedBandit?.effect ?? ''}
          meta="Act 2 · permanent"
          sigil="lg"
          bandit
        />
      </div>

      <div className="mt-3 rounded-xl border border-ink-700 bg-ink-900/40 px-3.5 py-3">
        <p className="text-[9px] uppercase tracking-[0.16em] text-zinc-400">
          Other bandit options
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {otherBandits.map(([id, choice]) => (
            <span
              key={id}
              title={`${choice.name}: ${choice.effect}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-800/50 py-1 pl-1 pr-2.5 text-[10.5px] text-zinc-400"
            >
              <PantheonSigil id={id} size="xs" framed={false} />
              <span className="font-medium text-zinc-200">
                {choice.name.replace(/^Help /, '')}
              </span>
              <span className="text-zinc-400">{choice.effect.replace(/\.$/, '')}</span>
            </span>
          ))}
        </div>
      </div>

      {note && (
        <p className="mt-3 border-l-2 border-gold-400/50 bg-gold-400/5 px-3 py-2 text-xs leading-relaxed text-zinc-400">
          <span className="mr-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-gold-300">
            Why
          </span>
          {note}
        </p>
      )}

      <details className="group mt-3 rounded-xl border border-ink-700 bg-ink-900/50">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-3.5 py-2.5 text-[10px] uppercase tracking-[0.12em] text-[#8a8577] [&::-webkit-details-marker]:hidden">
          All pantheon and bandit choices
          <span
            aria-hidden="true"
            className="text-sm leading-none text-gold-400 group-open:hidden"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="hidden text-sm leading-none text-gold-400 group-open:inline"
          >
            −
          </span>
        </summary>
        <div className="overflow-x-auto px-3.5 pb-3.5">
          <table className="w-full border-collapse text-left text-xs sm:min-w-[34rem]">
            <thead>
              <tr className="text-[9px] uppercase tracking-[0.14em] text-zinc-400">
                <th scope="col" className="pb-1.5 pr-2.5 font-normal">
                  Choice
                </th>
                <th scope="col" className="hidden pb-1.5 pr-2.5 font-normal sm:table-cell">
                  Type
                </th>
                <th scope="col" className="pb-1.5 font-normal">
                  What it gives
                </th>
              </tr>
            </thead>
            <tbody>
              {catalogue.map((entry) => {
                const selected =
                  entry.id === major || entry.id === minor || entry.id === bandit;
                return (
                  <tr
                    key={`${entry.type}-${entry.id}`}
                    className={`border-t border-ink-800/80 ${selected ? 'bg-gold-400/5' : ''}`}
                  >
                    <th scope="row" className="py-1.5 pr-2.5 font-normal">
                      <span
                        className={`flex items-center gap-2 whitespace-nowrap ${
                          selected ? 'text-gold-200' : 'text-zinc-300'
                        }`}
                      >
                        <PantheonSigil
                          id={entry.id}
                          size="xs"
                          framed={false}
                          lit={selected}
                        />
                        <span>
                          {entry.name}
                          <span className="ml-1.5 text-[8px] uppercase tracking-[0.1em] text-zinc-400 sm:hidden">
                            {entry.type}
                          </span>
                        </span>
                      </span>
                    </th>
                    <td className="hidden py-1.5 pr-2.5 text-[9px] uppercase tracking-[0.12em] text-zinc-400 sm:table-cell">
                      {entry.type}
                    </td>
                    <td
                      className={`py-1.5 leading-snug ${selected ? 'text-gold-200' : 'text-zinc-400'}`}
                    >
                      {entry.effect}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
