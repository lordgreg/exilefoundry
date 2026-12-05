import metadata from '../../poe2/builds/config/gem-colours.json';

export type GemColour = 'red' | 'green' | 'blue' | 'white';

const COLOURS: Record<GemColour, string> = {
  red: '#ff8a8a',
  green: '#8fe08f',
  blue: '#8fb4ff',
  white: '#e6e6e6',
};

const gems = metadata.gems as Record<string, { colour: string; attribute?: string }>;

/** A verified colour for a PoB2 gemId, or the neutral colour when unknown. */
export function gemColourName(gemId: string | undefined): GemColour {
  const colour = gemId ? gems[gemId]?.colour : undefined;
  return colour === 'red' || colour === 'green' || colour === 'blue' || colour === 'white'
    ? colour
    : 'white';
}

export function gemColourHex(gemId: string | undefined): string {
  return COLOURS[gemColourName(gemId)];
}

/** The sourced attribute for a known gem; absent when the metadata has none. */
export function gemAttribute(gemId: string | undefined): string | undefined {
  return gemId ? gems[gemId]?.attribute : undefined;
}
