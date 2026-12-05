import type { TreeSpriteFrame } from '../assets/TreeSprite.tsx';

export interface Poe2NodeArtworkSize {
  /** Crop width used for the node icon itself, in pinned tree units. */
  iconDiameter: number;
  /** Full extent including the export's matching frame crop. */
  outerDiameter: number;
  /** Radius used by visible hit targets and connection clipping. */
  radius: number;
}

/**
 * Keep node artwork at the dimensions in the pinned export. In particular,
 * do not inflate the icon to match a generic UI radius: the export frame has a
 * deliberately larger crop which TreeSprite scales around the icon.
 */
export function poe2NodeArtworkSize(
  frame: TreeSpriteFrame | undefined,
  fallbackRadius: number,
): Poe2NodeArtworkSize {
  const iconDiameter = frame?.width ?? Math.max(0, fallbackRadius * 2);
  const frameScale = frame?.overlay && frame.width > 0
    ? frame.overlay.width / frame.width
    : 1;
  const outerDiameter = iconDiameter * frameScale;
  return {
    iconDiameter,
    outerDiameter,
    radius: outerDiameter / 2,
  };
}
