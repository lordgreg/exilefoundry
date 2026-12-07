import type { ReactNode } from 'react';

/**
 * Original sigil line art for the pantheon gods and bandit leaders.
 *
 * These are drawn here rather than taken from the game's asset files: the guide
 * only needs a recognisable emblem, and this keeps the component inside the
 * repository's asset policy. The mapping is by id from `pantheon.yaml`.
 */
const GLYPHS: Record<string, ReactNode> = {
  brineking: (
    <>
      <path d="M13 20l3-10 4.5 6.5L24 7l3.5 9.5L32 10l3 10" />
      <path d="M14 20h20" />
      <path d="M9 30c4 3.5 8 3.5 12 0s8-3.5 12 0c2 1.7 4 2.2 6 1.2" />
      <path
        d="M9 37.5c4 3.5 8 3.5 12 0s8-3.5 12 0c2 1.7 4 2.2 6 1.2"
        opacity=".55"
      />
    </>
  ),
  arakaali: (
    <>
      <path d="M24 9v8" />
      <circle cx="24" cy="20" r="2.2" />
      <circle cx="24" cy="28.5" r="4.5" />
      <path d="M20 25.5l-8-5M20 28.5H10M20 31.5l-8 5M28 25.5l8-5M28 28.5h10M28 31.5l8 5" />
      <path d="M22 32.5l-6 6M26 32.5l6 6" />
    </>
  ),
  solaris: (
    <>
      <circle cx="24" cy="24" r="6.5" />
      <circle cx="24" cy="24" r="2" fill="currentColor" stroke="none" />
      <path d="M24 8v5M24 35v5M8 24h5M35 24h5M12.6 12.6l3.6 3.6M31.8 31.8l3.6 3.6M35.4 12.6l-3.6 3.6M16.2 31.8l-3.6 3.6" />
    </>
  ),
  lunaris: (
    <>
      <path d="M29 9a15 15 0 1 0 0 30 13 13 0 0 1 0-30z" />
      <path
        d="M35 14l1.3 3.4L40 18.7l-3.7 1.3L35 23.4l-1.3-3.4L30 18.7l3.7-1.3z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="35" cy="32" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  abberath: (
    <>
      <path d="M24 8c1 6 4.5 8.5 6.8 12.4 1.7 2.9 1.7 6.3.2 9A8.6 8.6 0 0 1 15.6 29c-.4-3.5 1.4-6 3.4-9 1.7 2.2 3.3 2.9 5 2.6-.9-4.5-.1-9.6 0-14.6z" />
      <path
        d="M24 27c1.8 2.4 2.3 3.6 1.5 5.2a3.6 3.6 0 0 1-5.6-.9c-.4-1.8 1.5-2.9 4.1-4.3z"
        opacity=".6"
      />
    </>
  ),
  gruthkul: (
    <>
      <path d="M15 21c-2.6-4.2-1.6-7.4 1.8-8.4 2.8-.8 5.2.4 7.2 3.4 2-3 4.4-4.2 7.2-3.4 3.4 1 4.4 4.2 1.8 8.4" />
      <path d="M14 27c0 7 4.4 12 10 12s10-5 10-12" />
      <circle cx="18.6" cy="26.6" r=".9" fill="currentColor" stroke="none" />
      <circle cx="29.4" cy="26.6" r=".9" fill="currentColor" stroke="none" />
      <path d="M24 28.5v2.2" />
      <path d="M20 32.5c2.4 1.6 5.6 1.6 8 0" />
    </>
  ),
  yugul: (
    <>
      <path d="M19.5 11a14 14 0 0 0 0 26" />
      <path d="M28.5 11a14 14 0 0 1 0 26" />
      <circle cx="24" cy="24" r="2.4" fill="currentColor" stroke="none" />
      <path d="M24 8v3.5M24 36.5V40" opacity=".5" />
    </>
  ),
  shakari: (
    <>
      <path d="M15 12c1.5 7 4.5 11.5 9 14.5M33 12c-1.5 7-4.5 11.5-9 14.5" />
      <path d="M24 20c3.6 4.6 5.4 7.4 5.4 10a5.4 5.4 0 0 1-10.8 0c0-2.6 1.8-5.4 5.4-10z" />
      <path d="M21.5 31c1.6 1.4 3.4 1.4 5 0" opacity=".6" />
    </>
  ),
  tukohama: (
    <>
      <path d="M16 14l8-5 8 5v7.5c0 7-4.6 11.6-8 13.5-3.4-1.9-8-6.5-8-13.5z" />
      <path d="M16 14l-3-2.2M32 14l3-2.2M20 21l2.6.8M28 21l-2.6.8" />
      <path
        d="M24 25v6M19.6 34.5c.7 2.6 0 4.4-1.6 5.6M28.4 34.5c-.7 2.6 0 4.4 1.6 5.6"
        opacity=".75"
      />
    </>
  ),
  ralakesh: (
    <>
      <path d="M24 8.5c6.6 8.4 9 12.3 9 16.4a9 9 0 0 1-18 0c0-4.1 2.4-8 9-16.4z" />
      <path d="M20 26.5c2.2-2 5.8-2 8 0" opacity=".6" />
      <path d="M8 27h5M6 33h5M10 39h4" opacity=".5" />
    </>
  ),
  garukhan: (
    <>
      <path
        d="M24 14l-3.2 9.5H24L21.5 34l7.5-11.5H25l4-8.5z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M21 21c-4-4.5-8.5-5.6-13-4 1 5.6 4.4 9 10 10" />
      <path d="M27 21c4-4.5 8.5-5.6 13-4-1 5.6-4.4 9-10 10" />
      <path d="M14 18.5c2.6 1.3 4.6 3.3 6 6M34 18.5c-2.6 1.3-4.6 3.3-6 6" opacity=".55" />
    </>
  ),
  ryslatha: (
    <>
      <circle cx="24" cy="17" r="2.2" />
      <path d="M24 19.5V36" />
      <path d="M22 16l-2-5M26 16l2-5" opacity=".7" />
      <path d="M21.5 23c-4-5-9-6-12-3 2 5 6 7 11 6M26.5 23c4-5 9-6 12-3-2 5-6 7-11 6" />
      <path d="M22 29c-3-1-6 0-8 3 3 3 6 3 9 1M26 29c3-1 6 0 8 3-3 3-6 3-9 1" opacity=".65" />
    </>
  ),
  'kill-all': (
    <>
      <path d="M13 35l18-22M35 35L17 13" />
      <path d="M13 35l-2 2M35 35l2 2" />
      <path d="M17 13l-4.5 3M31 13l4.5 3" opacity=".75" />
    </>
  ),
  oak: (
    <>
      <path d="M24 40V23" />
      <path d="M24 25c-1-5.5 1.5-9.5 6-12 1 5.5-1.5 9.5-6 12zM24 25c-1-5.5-4.5-7.5-9-8 .5 5.5 3.5 8 9 8z" />
      <path d="M24 33c-3.5-1-6-3-7.5-6M24 33c3.5-1 6-3 7.5-6" opacity=".6" />
    </>
  ),
  kraityn: (
    <>
      <path d="M12 36L36 12" />
      <path d="M36 12l-1 8.5M36 12l-8.5 1" />
      <path d="M14 36l7-7M17 30l4-1M22 25l4-1M27 20l4-1" opacity=".55" />
    </>
  ),
  alira: (
    <>
      <path d="M20 10h8v4l-1.4 1.4v3.2c3.2 1.4 5.4 4.6 5.4 8.4v6.6c0 3-2.4 5.4-5.4 5.4h-5.2c-3 0-5.4-2.4-5.4-5.4v-6.6c0-3.8 2.2-7 5.4-8.4v-3.2L20 14z" />
      <path d="M17.4 27h13.2" opacity=".6" />
      <circle cx="24" cy="8" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
};

const SIZES = {
  xs: 'h-[22px] w-[22px]',
  sm: 'h-[30px] w-[30px]',
  md: 'h-11 w-11',
  lg: 'h-[58px] w-[58px]',
  xl: 'h-[78px] w-[78px]',
} as const;

export type SigilSize = keyof typeof SIZES;

export default function PantheonSigil({
  id,
  size = 'md',
  lit = false,
  framed = true,
  className = '',
}: {
  id: string;
  size?: SigilSize;
  lit?: boolean;
  /** False for inline chips and table rows, which supply their own frame. */
  framed?: boolean;
  className?: string;
}) {
  const frame = framed
    ? `border bg-[radial-gradient(circle_at_50%_32%,rgba(217,178,106,0.14),rgba(11,13,17,0.92)_72%)] ${
        lit
          ? 'border-[#e8c98f]/60 text-gold-300 shadow-[0_0_22px_rgba(217,178,106,0.2),inset_0_1px_0_rgba(255,255,255,0.05)]'
          : 'border-[#373226] text-[#a28c58] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
      }`
    : `border-0 bg-transparent shadow-none ${lit ? 'text-gold-300' : 'text-[#a28c58]'}`;

  return (
    <span
      aria-hidden="true"
      className={`inline-grid flex-none place-items-center rounded-full ${frame} ${SIZES[size]} ${className}`}
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
        className="h-[62%] w-[62%] overflow-visible"
      >
        {GLYPHS[id] ?? null}
      </svg>
    </span>
  );
}
