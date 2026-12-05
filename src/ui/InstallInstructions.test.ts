// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InstallInstructions } from './InstallInstructions.tsx';
import { POE2_LINUX_FILTER_PATH, POE2_WINDOWS_FILTER_PATH } from '../sync/platform.ts';

describe('shared game install instructions', () => {
  it('uses shared headings and injects game-specific paths and filenames', () => {
    const poe1 = renderToStaticMarkup(createElement(InstallInstructions, {
      game: 'poe1',
      platform: 'linux',
      fileName: 'exilefoundry-minion.filter',
    }));
    const poe2Windows = renderToStaticMarkup(createElement(InstallInstructions, {
      game: 'poe2',
      platform: 'windows',
      fileName: 'exilefoundry2-crossbow.filter',
    }));
    const poe2Linux = renderToStaticMarkup(createElement(InstallInstructions, {
      game: 'poe2',
      platform: 'linux',
      fileName: 'exilefoundry2-crossbow.filter',
    }));

    expect(poe1).toContain('How to install');
    expect(poe2Windows).toContain('How to install');
    expect(poe1).toContain('exilefoundry-minion.filter');
    expect(poe2Windows).toContain('exilefoundry2-crossbow.filter');
    expect(poe2Windows).toContain(POE2_WINDOWS_FILTER_PATH);
    expect(poe2Windows).toContain('2694490');
    expect(poe2Linux).toContain(POE2_LINUX_FILTER_PATH);
  });
});
