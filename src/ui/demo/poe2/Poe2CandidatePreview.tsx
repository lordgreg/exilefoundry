import { useMemo } from 'react';
import FilterLootPreview from '../FilterLootPreview.tsx';
import { getPoe2Registry } from '../../poe2/poe2Registry.ts';
import type { Poe2Evaluator, StyleFields } from './Poe2ClipboardView.tsx';

function color(value: readonly [number, number, number, number] | undefined) {
  return value
    ? `rgba(${value[0]}, ${value[1]}, ${value[2]}, ${value[3] / 255})`
    : undefined;
}

function toCss(style: StyleFields | undefined): React.CSSProperties {
  return {
    color: color(style?.textColor) ?? '#f0d98a',
    backgroundColor: color(style?.backgroundColor) ?? 'rgba(2, 3, 6, 0.92)',
    borderColor: color(style?.borderColor) ?? '#d6ae52',
    fontSize: `${Math.min(18, Math.max(11, style?.fontSize ?? 13))}px`,
  };
}

/** Uses only reviewed PoE 2 registry names; this is not client verification. */
export default function Poe2CandidatePreview({
  evaluator,
  href,
}: {
  evaluator: Poe2Evaluator;
  href: string;
}) {
  const items = useMemo(() => {
    const registry = getPoe2Registry();
    const samples = [
      ...registry.classes.slice(0, 5).map((className) => ({
        id: `class:${className}`,
        label: className,
        item: { className },
      })),
      ...registry.bases.slice(0, 4).map((baseType) => ({
        id: `base:${baseType}`,
        label: baseType,
        item: { baseType },
      })),
    ];
    return samples.map((sample) => {
      const result = evaluator(sample.item);
      return {
        id: sample.id,
        label: sample.label,
        shown: result.status === 'matched' && result.action === 'Show',
        style: toCss(result.status === 'matched' ? result.style : undefined),
      };
    });
  }, [evaluator]);

  return (
    <div>
      <p className="mb-2 text-[10px] text-amber-300/80">
        Candidate preview uses reviewed registry examples and offline matching;
        game-client behavior is not verified.
      </p>
      <FilterLootPreview items={items} href={href} gameName="PoE 2" />
    </div>
  );
}
