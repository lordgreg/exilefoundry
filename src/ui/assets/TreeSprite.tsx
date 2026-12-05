import { useId } from 'react';

/**
 * One frame in a development-served tree spritesheet.
 *
 * The href is intentionally constrained to the local development route. This
 * prevents a caller from accidentally hotlinking an export's upstream URL.
 */
export interface TreeSpriteFrame {
  href: string;
  sheetWidth: number;
  sheetHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional PoE 1 frame crop layered around the node icon. */
  overlay?: TreeSpriteFrame;
}

export default function TreeSprite({
  frame,
  centerX,
  centerY,
  displayWidth = frame.width,
  displayHeight = frame.height,
}: {
  frame: TreeSpriteFrame;
  centerX: number;
  centerY: number;
  displayWidth?: number;
  displayHeight?: number;
}) {
  const clipPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!isValidFrame(frame) || !Number.isFinite(centerX) || !Number.isFinite(centerY)
    || !Number.isFinite(displayWidth) || !Number.isFinite(displayHeight)
    || displayWidth <= 0 || displayHeight <= 0) return null;

  const overlay = frame.overlay;
  const overlayWidth = overlay ? displayWidth * (overlay.width / frame.width) : 0;
  const overlayHeight = overlay ? displayHeight * (overlay.height / frame.height) : 0;
  return (
    <g pointerEvents="none" aria-hidden="true">
      <svg
        x={centerX - displayWidth / 2}
        y={centerY - displayHeight / 2}
        width={displayWidth}
        height={displayHeight}
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        preserveAspectRatio="xMidYMid meet"
        overflow="hidden"
      >
        <defs>
          <clipPath id={`${clipPrefix}-icon`}>
            <rect
              x={0}
              y={0}
              width={frame.width}
              height={frame.height}
              rx={Math.min(frame.width, frame.height) * 0.42}
            />
          </clipPath>
        </defs>
        <image
          href={frame.href}
          x={-frame.x}
          y={-frame.y}
          width={frame.sheetWidth}
          height={frame.sheetHeight}
          preserveAspectRatio="none"
          clipPath={`url(#${clipPrefix}-icon)`}
        />
      </svg>
      {overlay && (
        <svg
          x={centerX - overlayWidth / 2}
          y={centerY - overlayHeight / 2}
          width={overlayWidth}
          height={overlayHeight}
          viewBox={`0 0 ${overlay.width} ${overlay.height}`}
          preserveAspectRatio="xMidYMid meet"
          overflow="hidden"
        >
          <defs>
            <clipPath id={`${clipPrefix}-frame`}>
              <rect x={0} y={0} width={overlay.width} height={overlay.height} />
            </clipPath>
          </defs>
          <image
            href={overlay.href}
            x={-overlay.x}
            y={-overlay.y}
            width={overlay.sheetWidth}
            height={overlay.sheetHeight}
            preserveAspectRatio="none"
            clipPath={`url(#${clipPrefix}-frame)`}
          />
        </svg>
      )}
    </g>
  );
}

function isValidFrame(frame: TreeSpriteFrame): boolean {
  return isValidCrop(frame) && (!frame.overlay || isValidCrop(frame.overlay));
}

function isValidCrop(frame: TreeSpriteFrame): boolean {
  return typeof frame.href === 'string'
    && frame.href.startsWith('/__official-assets/')
    && [frame.sheetWidth, frame.sheetHeight, frame.x, frame.y, frame.width, frame.height]
      .every(Number.isFinite)
    && frame.sheetWidth > 0 && frame.sheetHeight > 0
    && frame.x >= 0 && frame.y >= 0 && frame.width > 0 && frame.height > 0
    && frame.x + frame.width <= frame.sheetWidth
    && frame.y + frame.height <= frame.sheetHeight;
}
