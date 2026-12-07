import { describe, expect, it } from 'vitest';
import { poe1ArtFrameColumns } from './Poe1ItemArt.tsx';

describe('Poe1ItemArt composite sheets', () => {
  it('reads the three-column gem sheet and leaves single-cell art whole', () => {
    expect(poe1ArtFrameColumns(234, 78)).toBe(3);
    expect(poe1ArtFrameColumns(78, 78)).toBe(1);
  });

  it('reads the three-column flask sheet whose cells are half as wide as tall', () => {
    expect(poe1ArtFrameColumns(234, 156)).toBe(3);
  });
});
