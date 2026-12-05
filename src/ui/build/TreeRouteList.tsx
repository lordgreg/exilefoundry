import type { RouteLimb } from '../../core/builds/tree-route.ts';
import TreeNodeIcon from '../assets/TreeNodeIcon.tsx';
import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';

/**
 * One colour per direction, in spending order. Deliberately not gold: gold is
 * already "allocated" on the map, and a limb has to read as a plan on top of it.
 */
export const LIMB_COLOURS = [
  '#7fb3e8',
  '#9fd48a',
  '#c79bd8',
  '#e0a86a',
  '#6fc7c0',
  '#e08fae',
] as const;

export function limbColour(index: number): string {
  return LIMB_COLOURS[index % LIMB_COLOURS.length]!;
}

/** "north-east · 3 points to reach · 12 in the limb", the way a player would say it. */
function detail(limb: RouteLimb): string {
  const parts: string[] = [];
  if (limb.direction) parts.push(limb.direction);
  parts.push(`${limb.cost} point${limb.cost === 1 ? '' : 's'} to reach`);
  if (limb.points > limb.cost) parts.push(`${limb.points} in the limb`);
  return parts.join(' · ');
}

/**
 * The spending order for one step's points (docs/STEPS.md).
 *
 * Hover isolates a limb on the map, click pins it; the rows are one joined list
 * with no gap between them, so moving the pointer from row to row never crosses
 * a band where nothing is selected. Clicking a row also brings its payoff node
 * into view, which is why each row is a real button: touch and keyboard get the
 * same action as the pointer.
 *
 * A step that only grows one named direction is not a choice, so this renders
 * nothing: the ordinary step text already says what that one path is.
 */
export default function TreeRouteList({
  limbs,
  added,
  hovered,
  pinned,
  onHover,
  onPin,
  onFocusNode,
  showSingle = false,
  treeArt,
}: {
  limbs: readonly RouteLimb[];
  /** Points the step adds in total, for the heading. */
  added: number;
  hovered: number | null;
  pinned: number | null;
  onHover: (index: number | null) => void;
  onPin: (index: number) => void;
  /** Bring the limb's payoff node into view without changing the step or zoom. */
  onFocusNode?: (nodeId: number) => void;
  /** PoE 2 has no per-step prose, so one named direction is still listed. */
  showSingle?: boolean;
  /** Optional game-scoped artwork resolved by the payoff's exact node ID. */
  treeArt?: (nodeId: number, allocated: boolean) => TreeSpriteFrame | undefined;
}) {
  const named = limbs.filter((limb) => limb.payoff !== null);
  const loose = limbs.filter((limb) => limb.payoff === null);
  if (named.length === 0 || (named.length < 2 && !showSingle)) return null;
  const loosePoints = loose.reduce((sum, limb) => sum + limb.points, 0);

  return (
    <div className="mt-2 rounded-md border border-ink-700 bg-ink-900/60 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
        {added} points this step · spend them in this order
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-600">
        The numbers on the tree follow the same order. Hover a line to isolate that
        direction; click to pin it and bring its notable into view.
      </p>
      <ol className="mt-2 overflow-hidden rounded-md border border-ink-700">
        {named.map((limb) => {
          const index = limbs.indexOf(limb);
          const active = hovered === index || (hovered === null && pinned === index);
          const payoffArt = limb.payoff
            ? treeArt?.(limb.payoff.id, true)
            : undefined;
          return (
            <li key={`${limb.entry}-${limb.rank}`}>
              <button
                type="button"
                aria-pressed={pinned === index}
                onMouseEnter={() => onHover(index)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(index)}
                onBlur={() => onHover(null)}
                onClick={() => {
                  onPin(index);
                  if (limb.payoff) onFocusNode?.(limb.payoff.id);
                }}
                className={`flex min-h-10 w-full items-center gap-2.5 border-b border-ink-700 px-2.5 py-1.5 text-left last:border-b-0 ${
                  active ? 'bg-ink-800/80' : 'hover:bg-ink-800/70'
                }`}
              >
                <span
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-ink-950"
                  style={{ backgroundColor: limbColour(index) }}
                  aria-hidden="true"
                >
                  {limb.rank}
                </span>
                <TreeNodeIcon frame={payoffArt} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] text-zinc-200">
                    {limb.payoff!.name}
                  </span>
                  <span className="block text-[10.5px] text-zinc-500">{detail(limb)}</span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-gold-300">
                  +{limb.points}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {loosePoints > 0 && (
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">
          Also open: {loosePoints} loose point{loosePoints === 1 ? '' : 's'} in{' '}
          {loose.length} spot{loose.length === 1 ? '' : 's'} that reach nothing — take them
          while you walk past, not as a trip of their own.
        </p>
      )}
    </div>
  );
}
