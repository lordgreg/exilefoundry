import { useState } from 'react';
import type { GameId } from '../../core/games/types.ts';
import { PageHeading } from '../PageHeading.tsx';
import SiteFooter from '../SiteFooter.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import { CHECKLISTS, GAME_LABEL, actsOf, whereLine } from './checklist.ts';

export default function QuestChecklistPage() {
  const [game, setGame] = useState<GameId>(() =>
    new URLSearchParams(location.search).get('game') === 'poe1' ? 'poe1' : 'poe2',
  );
  const selectGame = (next: GameId) => {
    setGame(next);
    const url = new URL(location.href);
    url.searchParams.set('game', next);
    history.replaceState(null, '', url);
  };
  const entries = CHECKLISTS[game];

  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader game={game} active="builds" onGameChange={selectGame} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <PageHeading
          eyebrow={`${GAME_LABEL[game]} · Campaign`}
          title="Permanent rewards"
          description={game === 'poe2'
            ? 'Known permanent rewards in act order. Acts 5 and 6 are not yet a complete list for 1.0.'
            : 'Every permanent reward in the campaign, in act order. Check it against your own character; nothing is stored here.'}
        />

        <div className="mt-6 grid gap-4">
          {actsOf(entries).map((act) => {
            const actEntries = entries.filter((entry) => entry.act === act);
            return (
              <section
                key={act}
                aria-labelledby={`act-${act}`}
                className="rounded-xl border border-ink-700 bg-ink-900/40 p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id={`act-${act}`}
                    className="text-sm font-semibold uppercase tracking-wide text-gold-300"
                  >
                    Act {act}
                  </h2>
                  <p className="text-xs text-zinc-400">{actEntries.length} rewards</p>
                </div>
                <ul className="mt-2 divide-y divide-ink-700">
                  {actEntries.map((entry) => (
                    <li key={entry.id} className="py-2.5">
                      <p className="text-sm font-medium text-white">{entry.reward}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">{whereLine(entry)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <p className="mt-6 text-xs text-zinc-500">
          Source: authored quest-reward presets. PoE 1 lists passive-point quests; PoE 2 lists permanent
          campaign rewards.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
