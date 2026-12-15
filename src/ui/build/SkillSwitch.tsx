import type { ReactNode } from 'react';

export default function SkillSwitch({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="switch-when"
      className="rounded-lg border border-gold-400/40 bg-gold-400/[0.06] px-3 py-2.5"
    >
      <h3
        id="switch-when"
        className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300"
      >
        Switch when…
      </h3>
      {children}
    </section>
  );
}
