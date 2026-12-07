import type { SkillGroup } from '../../core/builds/types.ts';

function gemLabel(gem: SkillGroup['gems'][number]): string {
  if (typeof gem === 'string') return gem;
  return gem.maxLevel ? `${gem.name} (max level ${gem.maxLevel})` : gem.name;
}

/** PoE 2's authored gem table; it does not claim measured quality or links. */
export default function GemsPoe2({ groups }: { groups: SkillGroup[] }) {
  return (
    <section aria-labelledby="gems">
      <h3
        id="gems"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        Gems at this step
      </h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm text-zinc-300">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">
              <th className="py-1 pr-4 font-normal">Gear slot</th>
              <th className="py-1 font-normal">Gems, main first</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.slot} className="border-t border-ink-700 align-top">
                <td className="py-2 pr-4 whitespace-nowrap text-zinc-400">{group.slot}</td>
                <td className="py-2">
                  {group.gems.map((gem, index) => {
                    const label = gemLabel(gem);
                    return (
                      <span key={`${label}-${index}`}>
                        {index > 0 && <span className="text-zinc-400"> · </span>}
                        {label}
                      </span>
                    );
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
