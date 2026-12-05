import { describe, expect, it } from 'vitest';
import { poe2NodeArtworkSize } from './nodeArtworkSize.ts';

describe('PoE 2 node artwork sizing', () => {
  const frame = (width: number, overlayWidth?: number) => ({
    href: '/__official-assets/poe2-passive/assets/skills.webp',
    sheetWidth: 1024,
    sheetHeight: 1024,
    x: 0,
    y: 0,
    width,
    height: width,
    ...(overlayWidth ? {
      overlay: {
        href: '/__official-assets/poe2-passive/assets/frame.webp',
        sheetWidth: 1024,
        sheetHeight: 1024,
        x: 0,
        y: 0,
        width: overlayWidth,
        height: overlayWidth,
      },
    } : {}),
  });

  it('uses the pinned icon and frame crop dimensions without a generic size multiplier', () => {
    expect(poe2NodeArtworkSize(frame(34, 51), 40)).toEqual({
      iconDiameter: 34,
      outerDiameter: 51,
      radius: 25.5,
    });
    expect(poe2NodeArtworkSize(frame(49, 76), 73)).toEqual({
      iconDiameter: 49,
      outerDiameter: 76,
      radius: 38,
    });
    expect(poe2NodeArtworkSize(frame(69, 111), 98)).toEqual({
      iconDiameter: 69,
      outerDiameter: 111,
      radius: 55.5,
    });
  });

  it('uses the existing neutral node size when no export frame is available', () => {
    expect(poe2NodeArtworkSize(undefined, 20)).toEqual({
      iconDiameter: 40,
      outerDiameter: 40,
      radius: 20,
    });
  });
});
