import type { ReactNode } from 'react';
import type { Poe2GemColour, Poe2GemFact, Poe2GemKind } from '../../core/data/poe2-gems.ts';
import { poe2GemColourHex } from '../../core/data/poe2-gems.ts';
import ItemArtwork from '../assets/ItemArtwork.tsx';
import type { GemArtRole } from '../assets/item-art-fallback.ts';

export type Poe2GemGlyph =
  | 'chaos'
  | 'seal'
  | 'flame'
  | 'shatter'
  | 'droplet'
  | 'swift'
  | 'star'
  | 'frost'
  | 'bolt'
  | 'totem'
  | 'minion'
  | 'curse'
  | 'rune'
  | 'eviscerate'
  | 'perforate'
  | 'dash'
  | 'engage'
  | 'diamond';

const DEEP_COLOURS: Record<Poe2GemColour, string> = {
  red: '#6e272d',
  green: '#285f39',
  blue: '#28417c',
  white: '#4a4a50',
};

function glyphFor(fact: Poe2GemFact | undefined, name: string): Poe2GemGlyph {
  const label = name.toLowerCase();
  const tags = new Set((fact?.tags ?? []).map((tag) => tag.toLowerCase()));
  if (label.includes('contagion') || label.includes('essence drain')) return 'chaos';
  if (label.includes('unleash')) return 'seal';
  if (label.includes('volcano') || tags.has('fire')) return 'flame';
  if (label.includes('frost') || tags.has('cold')) return 'frost';
  if (label.includes('spark') || label.includes('lightning') || tags.has('lightning')) return 'bolt';
  if (label.includes('totem') || tags.has('totem')) return 'totem';
  if (label.includes('skeleton') || label.includes('zombie') || tags.has('minion')) return 'minion';
  if (label.includes('curse') || tags.has('curse')) return 'curse';
  if (label.includes('eviscerate')) return 'eviscerate';
  if (label.includes('perforate')) return 'perforate';
  if (label.includes('rending dash')) return 'dash';
  if (label.includes('engage')) return 'engage';
  if (label.includes('swift') || label.includes('rapid') || tags.has('duration')) return 'swift';
  if (label.includes('zenith') || label.includes('mastery')) return 'star';
  if (label.includes('shatter') || label.includes('cascade')) return 'shatter';
  if (label.includes('blood') || label.includes('drain')) return 'droplet';
  if (fact?.kind === 'support') return 'rune';
  return 'diamond';
}

export function poe2GemGlyph(fact: Poe2GemFact | undefined, name: string): Poe2GemGlyph {
  return glyphFor(fact, name);
}

const GLYPHS: Record<Poe2GemGlyph, ReactNode> = {
  chaos: (
    <>
      <path d="M32 19c8 0 13 5 13 11s-5 10-12 10-10-3-10-8 3-7 8-7 7 2 7 6-3 5-6 5" />
      <circle cx="21" cy="43" r="2.2" fill="rgba(255,255,255,.82)" stroke="none" />
      <circle cx="45" cy="24" r="1.6" fill="rgba(255,255,255,.6)" stroke="none" />
    </>
  ),
  seal: (
    <>
      <path d="M17 42c0-8.5 6.7-15 15-15s15 6.5 15 15" />
      <path d="M23 44c0-5.2 4-9.2 9-9.2s9 4 9 9.2" />
      <path d="M32 22v8" />
      <circle cx="32" cy="47" r="2.4" fill="rgba(255,255,255,.82)" stroke="none" />
    </>
  ),
  flame: (
    <>
      <path d="M18 44l9-24 5 10 4-5 10 19z" />
      <path d="M28 39c1.5-4 5-6 8-4 3 2 1 6-2 7" />
      <path d="M46 16l-2.5 7 4-1.5-3 8" />
    </>
  ),
  shatter: (
    <>
      <path d="M22 22a14 14 0 1 1-1.2 19" />
      <path d="M22 42l20-20" />
      <circle cx="32" cy="32" r="3" fill="rgba(255,255,255,.75)" stroke="none" />
    </>
  ),
  droplet: (
    <>
      <path d="M32 15c7 9 11 15 11 21a11 11 0 0 1-22 0c0-6 4-12 11-21z" />
      <path d="M32 29v10" />
      <circle cx="32" cy="43" r="2" fill="rgba(255,255,255,.8)" stroke="none" />
    </>
  ),
  swift: (
    <>
      <path d="M18 21l9 11-9 11" />
      <path d="M28 21l9 11-9 11" />
      <path d="M38 21l9 11-9 11" />
    </>
  ),
  star: (
    <>
      <path d="M32 13l4.5 14.5L51 32l-14.5 4.5L32 51l-4.5-14.5L13 32l14.5-4.5z" />
      <circle cx="32" cy="32" r="3.2" fill="rgba(255,255,255,.8)" stroke="none" />
    </>
  ),
  frost: (
    <>
      <path d="M32 13v38" />
      <path d="M16 22l32 20" />
      <path d="M48 22L16 42" />
      <path d="M27 18l5 5 5-5" />
      <path d="M27 46l5-5 5 5" />
    </>
  ),
  bolt: <path d="M35 12L20 35h10l-2 17 16-25H34z" />,
  totem: (
    <>
      <path d="M23 48V28l9-8 9 8v20" />
      <path d="M19 48h26M27 48V34h10v14" />
      <circle cx="32" cy="27" r="2.2" fill="rgba(255,255,255,.8)" stroke="none" />
    </>
  ),
  minion: (
    <>
      <path d="M23 25c0-6 4-10 9-10s9 4 9 10v8c0 7-4 12-9 12s-9-5-9-12z" />
      <circle cx="28" cy="29" r="2" fill="rgba(255,255,255,.8)" stroke="none" />
      <circle cx="36" cy="29" r="2" fill="rgba(255,255,255,.8)" stroke="none" />
      <path d="M27 38h10" />
    </>
  ),
  curse: (
    <>
      <path d="M14 32c5-8 12-12 18-12s13 4 18 12c-5 8-12 12-18 12s-13-4-18-12z" />
      <circle cx="32" cy="32" r="4.5" />
      <circle cx="32" cy="32" r="1.4" fill="rgba(255,255,255,.85)" stroke="none" />
    </>
  ),
  rune: (
    <>
      <path d="M32 15v34M21 23l22 18M43 23L21 41" />
      <circle cx="32" cy="32" r="15" />
    </>
  ),
  eviscerate: (
    <>
      <path d="M17 16l22 32" />
      <path d="M26 13l21 30" />
      <path d="M35 16l16 24" />
      <circle cx="48" cy="16" r="1.8" fill="rgba(255,255,255,.82)" stroke="none" />
      <circle cx="51" cy="28" r="1.4" fill="rgba(255,255,255,.65)" stroke="none" />
    </>
  ),
  perforate: (
    <>
      <path d="M22 18l20 28" />
      <path d="M42 18L22 46" />
      <circle cx="22" cy="20" r="2.4" fill="rgba(255,255,255,.85)" stroke="none" />
      <circle cx="42" cy="20" r="2.4" fill="rgba(255,255,255,.85)" stroke="none" />
      <circle cx="32" cy="32" r="2" fill="rgba(255,255,255,.75)" stroke="none" />
      <circle cx="22" cy="44" r="2.4" fill="rgba(255,255,255,.85)" stroke="none" />
      <circle cx="42" cy="44" r="2.4" fill="rgba(255,255,255,.85)" stroke="none" />
    </>
  ),
  dash: (
    <>
      <path d="M15 24h27" />
      <path d="M20 32h31" />
      <path d="M15 40h27" />
      <path d="M43 24l6 8-6 8" />
    </>
  ),
  engage: (
    <>
      <circle cx="32" cy="32" r="17" />
      <circle cx="32" cy="32" r="5" />
      <path d="M32 9v8M32 47v8M9 32h8M47 32h8" />
    </>
  ),
  diamond: <path d="M32 14l17 18-17 18-17-18z" />,
};

/** Classify the resolved source variant, not the authored role or gem name. */
export function poe2GemArtRole(fact: Poe2GemFact | undefined, kind: Poe2GemKind): GemArtRole {
  if ((fact?.kind ?? kind) === 'support') return 'support';
  const type = fact?.gemType.toLowerCase();
  if (type === 'meta' || fact?.tags.some((tag) => tag.toLowerCase() === 'meta')) return 'meta';
  return type === 'spirit' ? 'spirit' : 'skill';
}

/** Exact official gem source first, then the original per-gem SVG glyph fallback. */
export default function Poe2GemArt({
  fact,
  name,
  kind,
  colour,
  size = 40,
  className = '',
}: {
  fact?: Poe2GemFact;
  name: string;
  kind?: Poe2GemKind;
  colour?: Poe2GemColour;
  size?: number;
  className?: string;
}) {
  const gemKind = fact?.kind ?? kind ?? 'skill';
  const gemColour = fact?.colour ?? colour ?? 'white';
  const hex = poe2GemColourHex(gemColour);
  const deep = DEEP_COLOURS[gemColour];
  const glyph = GLYPHS[glyphFor(fact, name)];
  const support = gemKind === 'support';
  const artRole = poe2GemArtRole(fact, gemKind);
  const lastResort = (
    <svg data-original-gem-glyph="true" viewBox="0 0 64 64" className="block h-full w-full overflow-visible" focusable="false">
      <ellipse cx="32" cy="58" rx={support ? 14 : 16} ry={support ? 3.5 : 4} fill="#000" opacity="0.45" />
      {support ? (
        <>
          <path d="M32 3l25 15v28L32 61 7 46V18z" fill={hex} opacity="0.16" />
          <path d="M32 5l23 14v26L32 59 9 45V19z" fill="#14120e" stroke="#d9b26a" strokeOpacity="0.62" strokeWidth="2" />
          <path d="M32 11l17 10v22L32 53 15 43V21z" fill={deep} stroke={hex} strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M32 11v42M15 21l17 10 17-10M15 43l17-12 17 12" fill="none" stroke={hex} strokeOpacity="0.38" strokeWidth="1" />
          <path d="M20 21l8-6 4 9z" fill="#fff" opacity="0.18" />
        </>
      ) : (
        <>
          <circle cx="32" cy="32" r="29" fill={hex} opacity="0.17" />
          <circle cx="32" cy="32" r="25" fill="#14120e" stroke="#d9b26a" strokeOpacity="0.65" strokeWidth="2" />
          <circle cx="32" cy="32" r="24" fill={deep} stroke={hex} strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M32 8c-6 8-9 16-9 24s3 16 9 24M32 8c6 8 9 16 9 24s-3 16-9 24M8 32h48" fill="none" stroke={hex} strokeOpacity="0.38" strokeWidth="1" />
          <path d="M19 20c4-5 9-8 15-8 2 0 4 .3 6 .9-7 2-13 7-16 13-2-2-4-4-5-5.9z" fill="#fff" opacity="0.2" />
        </>
      )}
      <g fill="none" stroke="rgba(255,255,255,.82)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {glyph}
      </g>
    </svg>
  );
  // Colour remains tied to pinned gem metadata independently of the artwork;
  // official images may have different geometry or monochrome details.
  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center ${support ? 'rounded-md' : 'rounded-full'} ${className}`}
      style={{ width: size, height: size, boxShadow: `inset 0 0 0 1px ${hex}55` }}
      aria-hidden="true"
      data-gem-colour={gemColour}
      data-gem-kind={gemKind}
      data-gem-art-role={artRole}
    >
      <ItemArtwork game="poe2" kind="gem" name={name}
        officialName={fact?.id ?? null}
        compactLabel
        className="absolute inset-[1px] flex items-center justify-center"
        lastResort={lastResort}
      />
    </span>
  );
}
