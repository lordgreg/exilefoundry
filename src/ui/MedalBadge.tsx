import type { BuildMedal } from '../core/builds/ratings.ts';
import { SITE_NAME } from '../core/site.ts';

const MEDAL_STYLE: Record<BuildMedal, string> = {
  C: 'border-zinc-500/50 bg-zinc-500/10 text-zinc-300',
  B: 'border-sky-500/50 bg-sky-500/10 text-sky-300',
  A: 'border-gold-400/60 bg-gold-400/10 text-gold-200',
  S: 'border-emerald-400/60 bg-emerald-400/10 text-emerald-200',
  'S+': 'border-fuchsia-400/60 bg-fuchsia-400/10 text-fuchsia-200',
};

export default function MedalBadge({
  medal,
  small = false,
}: {
  medal: BuildMedal;
  small?: boolean;
}) {
  return (
    <span
      aria-label={`Editorial endgame medal ${medal}`}
      title={`${SITE_NAME} endgame medal ${medal}. Campaign leveling does not affect it.`}
      className={`inline-flex items-center justify-center rounded-full border font-semibold tracking-wide ${
        MEDAL_STYLE[medal]
      } ${small ? 'h-7 min-w-7 px-1.5 text-[11px]' : 'h-12 min-w-12 px-2 text-lg'}`}
    >
      {medal}
    </span>
  );
}
