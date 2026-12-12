export interface LeagueOption {
  id: string;
  name: string;
}

export function LeagueSelector({
  value,
  options,
  onChange,
  note,
  id = 'league',
}: {
  value: string;
  options: readonly LeagueOption[];
  onChange: (value: string) => void;
  note?: string;
  id?: string;
}) {
  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2
        id={`${id}-heading`}
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
      >
        League
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="relative w-56 max-w-full">
          <select
            aria-label="League"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="w-full appearance-none rounded-lg border border-ink-600 bg-ink-800 py-2 pl-3 pr-7 text-sm text-zinc-100 outline-none focus:border-gold-400"
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 12 12"
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-zinc-400"
          >
            <path
              d="M2 4.5L6 8l4-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        {note && <p className="text-[11px] text-zinc-400">{note}</p>}
      </div>
    </section>
  );
}
