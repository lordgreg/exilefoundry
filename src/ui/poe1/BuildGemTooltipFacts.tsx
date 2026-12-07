import type { GemAvailability, GemLink } from '../../core/builds/types.ts';

export type GemTooltipRole =
  | 'main skill'
  | 'support'
  | 'trigger'
  | 'linked skill'
  | 'solo skill';

export default function BuildGemTooltipFacts({
  gem,
  role,
  availability,
}: {
  gem: GemLink;
  role: GemTooltipRole;
  availability: GemAvailability | undefined;
}) {
  return (
    <>
      <span className="block text-[9px] uppercase tracking-[0.14em] text-zinc-400">
        This build
      </span>
      <span className="block text-zinc-400">
        Gem level {gem.level}
        {gem.quality ? ` · ${gem.quality}% quality` : ''} · {role}
      </span>
      {availability && (
        <>
          <span className="mt-2 block border-t border-ink-700 pt-1.5 text-[9px] uppercase tracking-[0.14em] text-zinc-400">
            Base gem data
          </span>
          <span className="block text-zinc-400">
            Usable from character level {availability.requiredLevel} (gem level 1)
          </span>
        </>
      )}
    </>
  );
}
