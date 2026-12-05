// @vitest-environment happy-dom
import { act, createElement, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Tooltip from './Tooltip.tsx';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function renderTooltip(child: ReactElement, content: ReactNode = 'Long tooltip details') {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  act(() => {
    root.render(createElement(Tooltip, { asChild: true, content, children: child }));
  });
  return host;
}

function pointerEvent(type: string, pointerType: string) {
  return new PointerEvent(type, { bubbles: true, cancelable: true, pointerType });
}

async function flushDismissTimer() {
  await new Promise((resolve) => setTimeout(resolve, 150));
  await act(async () => {});
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

describe('Tooltip DOM interactions', () => {
  it('keeps the portal open while the pointer transfers from trigger to tooltip', async () => {
    renderTooltip(createElement('button', { type: 'button' }, 'Gem'));
    const trigger = document.querySelector('button')!;

    act(() => trigger.dispatchEvent(pointerEvent('pointerover', 'mouse')));
    const tooltip = document.querySelector('[role="tooltip"]')!;
    expect(tooltip).not.toBeNull();

    act(() => {
      trigger.dispatchEvent(pointerEvent('pointerout', 'mouse'));
      tooltip.dispatchEvent(pointerEvent('pointerover', 'mouse'));
    });
    await flushDismissTimer();

    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('does not dismiss on tooltip-internal scroll and repositions on page scroll', () => {
    renderTooltip(
      createElement('button', { type: 'button' }, 'Item'),
      createElement('div', null, createElement('span', null, 'Scrollable details')),
    );
    const trigger = document.querySelector('button')!;
    act(() => trigger.focus());
    const tooltip = document.querySelector('[role="tooltip"]')!;
    const details = tooltip.querySelector('span')!;

    act(() => details.dispatchEvent(new Event('scroll', { bubbles: true })));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();

    act(() => window.dispatchEvent(new Event('scroll')));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('keeps a closed-state accessible description and dismisses focus-opened content with Escape', () => {
    renderTooltip(createElement('button', { type: 'button' }, 'Item'));
    const trigger = document.querySelector('button')!;
    const closedDescription = trigger.getAttribute('aria-describedby')!;
    expect(document.getElementById(closedDescription)).not.toBeNull();

    act(() => trigger.focus());
    const tooltip = document.querySelector('[role="tooltip"]')!;
    expect(trigger.getAttribute('aria-describedby')?.split(/\s+/)).toEqual([tooltip.id]);

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.getElementById(closedDescription)).not.toBeNull();
  });

  it('uses the first touch on a wiki link to show details and the second to activate it', () => {
    const onClick = vi.fn();
    renderTooltip(
      createElement('a', { href: 'https://example.invalid/wiki/Gem', onClick }, 'Gem'),
    );
    const link = document.querySelector('a')!;
    const tap = () => {
      let defaultPrevented = false;
      act(() => {
        link.dispatchEvent(pointerEvent('pointerdown', 'touch'));
        const click = pointerEvent('click', 'touch');
        link.dispatchEvent(click);
        defaultPrevented = click.defaultPrevented;
      });
      return defaultPrevented;
    };

    expect(tap()).toBe(true);
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
    expect(onClick).not.toHaveBeenCalled();

    expect(tap()).toBe(false);
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('opens on keyboard focus and dismisses on outside pointer interaction', () => {
    renderTooltip(createElement('button', { type: 'button' }, 'Item'));
    const trigger = document.querySelector('button')!;
    act(() => trigger.focus());
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();

    act(() => document.body.dispatchEvent(pointerEvent('pointerdown', 'mouse')));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('clears portal hover state on Escape so a reopened tooltip can dismiss on leave', async () => {
    renderTooltip(createElement('button', { type: 'button' }, 'Item'));
    const trigger = document.querySelector('button')!;
    act(() => trigger.dispatchEvent(pointerEvent('pointerover', 'mouse')));
    let tooltip = document.querySelector('[role="tooltip"]')!;
    act(() => tooltip.dispatchEvent(pointerEvent('pointerover', 'mouse')));

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(document.querySelector('[role="tooltip"]')).toBeNull();

    act(() => trigger.dispatchEvent(pointerEvent('pointerover', 'mouse')));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
    act(() => trigger.dispatchEvent(pointerEvent('pointerout', 'mouse')));
    await flushDismissTimer();

    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('dismisses a tap-open tooltip when focus leaves the trigger', async () => {
    renderTooltip(createElement('button', { type: 'button' }, 'Item'));
    const trigger = document.querySelector('button')!;

    // First, focus the trigger (simulating Tab to it)
    act(() => trigger.focus());
    // Then tap to open (touchOpen = true)
    act(() => trigger.dispatchEvent(pointerEvent('pointerdown', 'touch')));
    act(() => trigger.dispatchEvent(pointerEvent('click', 'touch')));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();

    // Focus moves to another element (simulating Tab away)
    const other = document.createElement('button');
    other.type = 'button';
    document.body.append(other);
    act(() => other.focus());
    await act(async () => {});

    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    other.remove();
  });

  it('preserves a tap-open tooltip when focus moves within the trigger', async () => {
    renderTooltip(
      createElement(
        'div',
        null,
        createElement('button', { type: 'button' }, 'First'),
        createElement('button', { type: 'button' }, 'Second'),
      ),
    );
    const [first, second] = document.querySelectorAll('button');

    act(() => first.focus());
    act(() => first.dispatchEvent(pointerEvent('pointerdown', 'touch')));
    act(() => first.dispatchEvent(pointerEvent('click', 'touch')));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();

    act(() => second.focus());
    await act(async () => {});

    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  });
});
