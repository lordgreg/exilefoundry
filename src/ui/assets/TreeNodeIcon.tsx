import TreeSprite, { type TreeSpriteFrame } from './TreeSprite.tsx';

/**
 * HTML-safe composite icon for progression lists. The inner artwork and its
 * frame share one SVG viewport, so the frame surrounds the icon in flex rows.
 */
export default function TreeNodeIcon({
  frame,
  size = 32,
  className = '',
}: {
  frame?: TreeSpriteFrame;
  size?: number;
  className?: string;
}) {
  const iconSize = frame
    ? size * frame.width / Math.max(frame.width, frame.overlay?.width ?? frame.width)
    : size * 0.58;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
    >
      {frame ? (
        <TreeSprite
          frame={frame}
          centerX={size / 2}
          centerY={size / 2}
          displayWidth={iconSize}
          displayHeight={iconSize}
        />
      ) : (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={iconSize / 2}
          fill="#0b0d12"
          stroke="#596579"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}
