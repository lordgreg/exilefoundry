import { THEMES, type ThemeId } from '../core/filter/themes.ts';

export function ThemeSelector({
  theme,
  onChange,
  id = 'filter-theme',
}: {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
  id?: string;
}) {
  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2
        id={`${id}-heading`}
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
      >
        Theme
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {THEMES.map((option) => {
          const selected = option.id === theme;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.id)}
              className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                selected
                  ? 'border-gold-400 bg-gold-400/10'
                  : 'border-ink-700 bg-ink-800/40 hover:border-ink-500'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-white">{option.label}</span>
                <span
                  aria-hidden="true"
                  className={`grid size-4 place-items-center rounded-full border ${
                    selected
                      ? 'border-gold-300 bg-gold-400 text-ink-950'
                      : 'border-ink-500 text-transparent'
                  }`}
                >
                  <span className="text-[10px] leading-none">✓</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
