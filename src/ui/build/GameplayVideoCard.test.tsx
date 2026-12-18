// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameplayVideo } from '../../core/builds/types.ts';
import GameplayVideoCard from './GameplayVideoCard.tsx';

const video: GameplayVideo = {
  url: 'https://www.youtube.com/watch?v=CieokYQStAg',
  title: 'Test gameplay video',
  channel: 'Test channel',
  patch: '1.0',
  checkedAt: '2026-12-16',
};

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const cleanup: Array<() => void> = [];
afterEach(() => {
  for (const fn of cleanup.splice(0)) fn();
});

function renderCard() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  cleanup.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(<GameplayVideoCard video={video} artSrc="/builds/test.webp" />));
  return host.querySelector('img')!;
}

function loadImage(img: HTMLImageElement, naturalWidth: number, naturalHeight: number) {
  Object.defineProperty(img, 'naturalWidth', { value: naturalWidth, configurable: true });
  Object.defineProperty(img, 'naturalHeight', { value: naturalHeight, configurable: true });
  act(() => {
    img.dispatchEvent(new Event('load'));
  });
}

describe('GameplayVideoCard thumbnails', () => {
  it('falls back to hqdefault and then local art when YouTube returns its 120x90 placeholder', () => {
    const img = renderCard();
    expect(img.getAttribute('src')).toBe('https://i.ytimg.com/vi/CieokYQStAg/maxresdefault.jpg');

    loadImage(img, 120, 90);
    expect(img.getAttribute('src')).toBe('https://i.ytimg.com/vi/CieokYQStAg/hqdefault.jpg');

    loadImage(img, 120, 90);
    expect(img.getAttribute('src')).toBe('/builds/test.webp');
  });

  it('keeps maxresdefault when it loads a real thumbnail', () => {
    const img = renderCard();
    loadImage(img, 1280, 720);
    expect(img.getAttribute('src')).toBe('https://i.ytimg.com/vi/CieokYQStAg/maxresdefault.jpg');
  });
});
