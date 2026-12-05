export default function AdvancedRuleRowActions({
  index,
  count,
  onMove,
  onDuplicate,
  onDelete,
}: {
  index: number;
  count: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
}) {
  return (
    <span className="ml-auto flex items-center gap-1">
      <button
        type="button"
        aria-label={`Move rule ${index + 1} up`}
        disabled={index === 0}
        onClick={() => onMove(index, -1)}
        className="px-1 text-xs text-zinc-500 hover:text-white disabled:opacity-30"
      >
        up
      </button>
      <button
        type="button"
        aria-label={`Move rule ${index + 1} down`}
        disabled={index === count - 1}
        onClick={() => onMove(index, 1)}
        className="px-1 text-xs text-zinc-500 hover:text-white disabled:opacity-30"
      >
        down
      </button>
      <button
        type="button"
        aria-label={`Duplicate rule ${index + 1}`}
        onClick={() => onDuplicate(index)}
        className="px-1 text-xs text-zinc-500 hover:text-white"
      >
        copy
      </button>
      <button
        type="button"
        aria-label={`Delete rule ${index + 1}`}
        onClick={() => onDelete(index)}
        className="px-1 text-xs text-red-300"
      >
        del
      </button>
    </span>
  );
}
