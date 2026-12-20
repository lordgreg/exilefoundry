// @vitest-environment happy-dom
import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdvancedRules from './AdvancedRules.tsx';
import type { Rule } from '../../core/filter/types.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function host(): HTMLDivElement {
  const element = document.createElement('div');
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('AdvancedRules copy action', () => {
  it('prefills the new rule form instead of adding immediately', async () => {
    const onChange = vi.fn();
    const preset: Rule = {
      action: 'Show',
      id: 'preset-divine',
      section: 'currency',
      comment: 'Currency tier 1 - Divine Orb',
      baseTypes: ['Divine Orb'],
    };
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [preset],
        customRules: [],
        onChange,
      }));
    });

    const copy = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'copy',
    );
    expect(copy).toBeDefined();
    await act(async () => {
      copy!.click();
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(element.textContent).toContain('New rule');
    const inputs = [...element.querySelectorAll('input')];
    expect(inputs.some((input) => input.value === 'Divine Orb')).toBe(true);
    expect(
      inputs.some((input) => input.value === 'Copy: Currency tier 1 - Divine Orb'),
    ).toBe(true);
    act(() => root.unmount());
  });

  it('copies without the preset style when the game cannot represent it', async () => {
    const onChange = vi.fn();
    const preset: Rule = {
      action: 'Show',
      id: 'preset-sceptres',
      section: 'gear',
      comment: 'Build gear - Sceptres',
      classNames: ['Sceptres'],
      style: {
        textColor: [255, 255, 255, 255],
        borderColor: [0, 75, 30, 255],
        backgroundColor: [0, 0, 0, 255],
      },
    };
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [preset],
        customRules: [],
        onChange,
        preserveStyleOnCopy: false,
        defaultCustomStyle: null,
      }));
    });

    const copy = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'copy',
    );
    await act(async () => {
      copy!.click();
    });

    expect(element.textContent).toContain('New rule');
    expect(onChange).not.toHaveBeenCalled();
    const add = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add rule',
    );
    await act(async () => {
      add!.click();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    const copied = onChange.mock.calls[0]![0][0];
    expect(copied.classNames).toEqual(['Sceptres']);
    // The preset style is omitted, then the active theme fills the new rule.
    expect(copied.style).toEqual({
      textColor: [255, 255, 119, 255],
      borderColor: [255, 255, 119, 255],
      backgroundColor: [0, 0, 0, 255],
      fontSize: 40,
    });
    act(() => root.unmount());
  });

  it('accepts PoE 2 base types and keeps the draft when adding is rejected', async () => {
    const vocabulary = {
      baseTypes: new Set(['Rattling Sceptre', 'Shrine Sceptre']),
      classNames: new Set(['Sceptres']),
    };
    const onChange = vi.fn();
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: { bases: 'Rattling Sceptre, Shrine Sceptre' },
        knownBases: vocabulary.baseTypes,
        ruleVocabulary: vocabulary,
        defaultCustomStyle: null,
        onChange,
      }));
    });

    const add = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add rule',
    );
    expect(add).toBeDefined();
    await act(async () => {
      add!.click();
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0][0].baseTypes).toEqual([
      'Rattling Sceptre',
      'Shrine Sceptre',
    ]);
    expect(onChange.mock.calls[0]![0][0].style).toEqual({
      textColor: [255, 255, 119, 255],
      borderColor: [255, 255, 119, 255],
      backgroundColor: [0, 0, 0, 255],
      fontSize: 40,
    });
    expect(element.textContent).toContain('Added rule to My rules.');
    act(() => root.unmount());

    const rejected = host();
    const rejectedOnChange = vi.fn().mockReturnValue('blocked by the adapter');
    const rejectedRoot = createRoot(rejected);
    await act(async () => {
      rejectedRoot.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: { bases: 'Rattling Sceptre' },
        knownBases: vocabulary.baseTypes,
        ruleVocabulary: vocabulary,
        defaultCustomStyle: null,
        onChange: rejectedOnChange,
      }));
    });
    const rejectedAdd = [...rejected.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add rule',
    );
    await act(async () => {
      rejectedAdd!.click();
    });
    expect(rejected.textContent).toContain('Rule not added: blocked by the adapter');
    expect(rejected.textContent).not.toContain('Added rule to My rules.');
    expect(rejected.textContent).toContain('New rule');
    act(() => rejectedRoot.unmount());
  });

  it('filters base type options by the selected item classes', async () => {
    const onChange = vi.fn();
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: { classes: ['Sceptres'] },
        classOptions: ['Sceptres', 'Stackable Currency'],
        basesByClass: {
          Sceptres: ['Rattling Sceptre', 'Shrine Sceptre'],
          'Stackable Currency': ['Gold'],
        },
        knownBases: new Set(['Rattling Sceptre', 'Shrine Sceptre', 'Gold']),
        ruleVocabulary: {
          baseTypes: new Set(['Rattling Sceptre', 'Shrine Sceptre', 'Gold']),
          classNames: new Set(['Sceptres', 'Stackable Currency']),
        },
        defaultCustomStyle: null,
        onChange,
      }));
    });

    const trigger = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Select base type"]',
    )!;
    await act(async () => {
      trigger.click();
    });
    const options = [...element.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    expect(options.map((option) => option.textContent?.trim())).toEqual([
      'Any base type',
      'Rattling Sceptre',
      'Shrine Sceptre',
    ]);
    await act(async () => {
      options.find((option) => option.textContent?.trim() === 'Shrine Sceptre')!.click();
    });
    expect(trigger.textContent?.trim()).toBe('Shrine Sceptre');
    expect(element.textContent).not.toContain('Clear base type');

    const add = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add rule',
    );
    await act(async () => {
      add!.click();
    });
    expect(onChange.mock.calls[0]![0][0]).toMatchObject({
      classNames: ['Sceptres'],
      baseTypes: ['Shrine Sceptre'],
      comment: 'Show Sceptres, Shrine Sceptre',
    });
    act(() => root.unmount());
  });

  it('caps condition inputs and hides Links for PoE 2', async () => {
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: {},
        game: 'poe2',
        defaultCustomStyle: null,
        onChange: () => undefined,
      }));
    });

    const byLabel = (text: string) => {
      const label = [...element.querySelectorAll('label')].find(
        (entry) => entry.firstChild?.textContent === text,
      );
      return label?.querySelector<HTMLInputElement>('input');
    };
    expect(byLabel('ilvl min')?.max).toBe('100');
    expect(byLabel('ilvl max')?.max).toBe('100');
    expect(byLabel('Sockets')?.max).toBe('4');
    expect(byLabel('Links')).toBeUndefined();
    expect(byLabel('Map tier')?.max).toBe('16');
    expect(byLabel('Quality')?.max).toBe('50');
    expect(byLabel('Stack min')?.max).toBe('10000');
    expect(byLabel('Stack max')?.max).toBe('10000');

    const sockets = byLabel('Sockets')!;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    await act(async () => {
      setter.call(sockets, '9');
      sockets.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(sockets.value).toBe('4');
    act(() => root.unmount());
  });

  it('hides irrelevant Map tier and Stack conditions for a selected target', async () => {
    const vocabulary = {
      baseTypes: new Set(['Gold', 'Rattling Sceptre']),
      classNames: new Set(['Sceptres', 'Waystones', 'Stackable Currency']),
    };
    const render = async (prefill: { classes?: string[]; bases?: string }) => {
      const element = host();
      const root = createRoot(element);
      await act(async () => {
        root.render(createElement(AdvancedRules, {
          baseRules: [],
          customRules: [],
          prefill,
          game: 'poe2',
          classOptions: ['Sceptres', 'Waystones', 'Stackable Currency'],
          basesByClass: {
            Sceptres: ['Rattling Sceptre'],
            'Stackable Currency': ['Gold'],
          },
          knownBases: vocabulary.baseTypes,
          ruleVocabulary: vocabulary,
          defaultCustomStyle: null,
          onChange: () => undefined,
        }));
      });
      const labels = () =>
        [...element.querySelectorAll('label')].map(
          (entry) => entry.firstChild?.textContent ?? '',
        );
      return { element, root, labels };
    };

    const sceptres = await render({ classes: ['Sceptres'] });
    expect(sceptres.labels()).not.toContain('Map tier');
    expect(sceptres.labels()).not.toContain('Stack min');
    expect(sceptres.labels()).not.toContain('Stack max');
    act(() => sceptres.root.unmount());

    const waystones = await render({ classes: ['Waystones'] });
    expect(waystones.labels()).toContain('Map tier');
    expect(waystones.labels()).not.toContain('Stack min');
    act(() => waystones.root.unmount());

    const gold = await render({ bases: 'Gold' });
    expect(gold.labels()).not.toContain('Map tier');
    expect(gold.labels()).toContain('Stack min');
    expect(gold.labels()).toContain('Stack max');
    act(() => gold.root.unmount());
  });

  it('uses the PoE 1 condition caps and keeps Links', async () => {
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: {},
        onChange: () => undefined,
      }));
    });

    const byLabel = (text: string) => {
      const label = [...element.querySelectorAll('label')].find(
        (entry) => entry.firstChild?.textContent === text,
      );
      return label?.querySelector<HTMLInputElement>('input');
    };
    expect(byLabel('Sockets')?.max).toBe('6');
    expect(byLabel('Links')?.max).toBe('6');
    expect(byLabel('Map tier')?.max).toBe('17');
    expect(byLabel('Quality')?.max).toBe('200');
    expect(byLabel('Stack min')?.max).toBe('50000');
    expect(byLabel('Stack max')?.max).toBe('50000');
    act(() => root.unmount());
  });

  it('defaults the style preview to theme colours instead of white', async () => {
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: {},
        game: 'poe2',
        themeId: 'catppuccin',
        defaultCustomStyle: null,
        onChange: () => undefined,
      }));
    });
    const colors = [...element.querySelectorAll<HTMLInputElement>(
      'input[type="color"]',
    )].map((input) => input.value);
    expect(colors).toHaveLength(3);
    expect(new Set(colors).size).toBeGreaterThan(1);
    expect(colors.every((color) => color === '#ffffff')).toBe(false);
    act(() => root.unmount());
  });

  it('searches item classes and base types', async () => {
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [],
        prefill: {},
        classOptions: ['Sceptres', 'Stackable Currency'],
        basesByClass: {
          Sceptres: ['Rattling Sceptre', 'Shrine Sceptre'],
          'Stackable Currency': ['Gold', 'Divine Orb'],
        },
        game: 'poe2',
        defaultCustomStyle: null,
        onChange: () => undefined,
      }));
    });
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    const type = async (input: HTMLInputElement, value: string) => {
      await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    };

    const classTrigger = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Add item class"]',
    )!;
    await act(async () => {
      classTrigger.click();
    });
    const classSearch = element.querySelector<HTMLInputElement>(
      'input[aria-label="Search item classes"]',
    )!;
    await type(classSearch, 'stack');
    const classOptions = [...element.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    expect(classOptions.map((option) => option.textContent?.trim())).toEqual([
      'Stackable Currency',
    ]);
    await act(async () => {
      classOptions[0]!.click();
    });
    expect(classTrigger.textContent?.trim()).toBe('Stackable Currency');

    const baseTrigger = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Select base type"]',
    )!;
    await act(async () => {
      baseTrigger.click();
    });
    const baseSearch = element.querySelector<HTMLInputElement>(
      'input[aria-label="Search base types"]',
    )!;
    await type(baseSearch, 'gold');
    const baseOptions = [...element.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    expect(baseOptions.map((option) => option.textContent?.trim())).toEqual([
      'Any base type',
      'Gold',
    ]);
    act(() => root.unmount());
  });

  it('buffers edits to a saved rule until Done', async () => {
    const onChange = vi.fn();
    const saved: Rule = {
      action: 'Show',
      id: 'poe2-my-0',
      section: 'custom',
      comment: 'Sceptres',
      baseTypes: ['Rattling Sceptre'],
    };
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [saved],
        defaultCustomStyle: null,
        onChange,
      }));
    });

    const open = [...element.querySelectorAll('button')].find(
      (button) => button.getAttribute('aria-expanded') === 'false',
    );
    await act(async () => {
      open!.click();
    });
    const baseInput = [...element.querySelectorAll('input')].find(
      (input) => input.value === 'Rattling Sceptre',
    )!;
    const commentInput = [...element.querySelectorAll('input')].find(
      (input) => input.value === 'Sceptres',
    )!;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    await act(async () => {
      setter.call(baseInput, 'Rattling Sceptre, Shrine Sceptre');
      baseInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(commentInput, 'Sceptres upgrade');
      commentInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Done');

    const done = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Done',
    );
    await act(async () => {
      done!.click();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0][0]).toMatchObject({
      comment: 'Sceptres upgrade',
      baseTypes: ['Rattling Sceptre', 'Shrine Sceptre'],
    });
    act(() => root.unmount());
  });

  it('saves a PoE 2 custom style on Done', async () => {
    const onChange = vi.fn();
    const saved: Rule = {
      action: 'Show',
      id: 'poe2-my-0',
      section: 'custom',
      comment: 'Sceptres',
      baseTypes: ['Rattling Sceptre'],
    };
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [saved],
        game: 'poe2',
        themeId: 'rarity',
        onChange,
      }));
    });

    const open = [...element.querySelectorAll('button')].find(
      (button) => button.getAttribute('aria-expanded') === 'false',
    );
    await act(async () => {
      open!.click();
    });
    const color = element.querySelector<HTMLInputElement>('input[type="color"]')!;
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    await act(async () => {
      setter.call(color, '#00ffff');
      color.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onChange).not.toHaveBeenCalled();

    const done = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Done',
    );
    await act(async () => {
      done!.click();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0][0]).toMatchObject({
      style: { textColor: [0, 255, 255, 255] },
    });
    expect(element.textContent).not.toContain('Done');
    act(() => root.unmount());
  });

  it('shows a rejected Done error beside the editor', async () => {
    const onChange = vi.fn().mockReturnValue('adapter rejected the rule');
    const saved: Rule = {
      action: 'Show',
      id: 'poe2-my-0',
      section: 'custom',
      baseTypes: ['Rattling Sceptre'],
    };
    const element = host();
    const root = createRoot(element);
    await act(async () => {
      root.render(createElement(AdvancedRules, {
        baseRules: [],
        customRules: [saved],
        game: 'poe2',
        defaultCustomStyle: null,
        onChange,
      }));
    });
    const open = [...element.querySelectorAll('button')].find(
      (button) => button.getAttribute('aria-expanded') === 'false',
    );
    await act(async () => {
      open!.click();
    });
    const done = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Done',
    );
    await act(async () => {
      done!.click();
    });
    expect(element.textContent).toContain('Rule not saved: adapter rejected the rule');
    expect(element.textContent).toContain('Done');
    act(() => root.unmount());
  });
});
