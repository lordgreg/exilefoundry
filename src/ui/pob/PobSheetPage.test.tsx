// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodePobXml } from '../../core/builds/pob-code.mjs';
import PobSheetPage from './PobSheetPage.tsx';

vi.mock('./PobStepView.tsx', () => ({ default: () => null }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const FIXTURE_XML = `<PathOfBuilding>
  <Build level="12" className="Templar" ascendClassName="Guardian" mainSocketGroup="1"/>
  <Tree activeSpec="1">
    <Spec title="Lv 12 — Fireball" nodes="61525,14151"/>
    <Spec title="Lv 28 — Fireball" nodes="61525,14151,17735"/>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet title="Lv 12 — Fireball"><Skill slot="Body Armour"><Gem nameSpec="Fireball" level="4" quality="0"/></Skill></SkillSet>
    <SkillSet title="Lv 28 — Fireball"><Skill slot="Body Armour"><Gem nameSpec="Fireball" level="9" quality="0"/></Skill></SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">Rarity: NORMAL
Simple Robe</Item>
    <ItemSet title="Lv 12 — Fireball"><Slot name="Body Armour" itemId="1"/></ItemSet>
    <ItemSet title="Lv 28 — Fireball"><Slot name="Body Armour" itemId="1"/></ItemSet>
  </Items>
</PathOfBuilding>`;

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

async function mount() {
  window.history.replaceState(null, '', '/pob.html?game=poe1');
  window.localStorage.clear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  await act(async () => {
    root.render(createElement(PobSheetPage));
  });
  return { host, root };
}

async function fillAndImport(host: HTMLElement, code: string) {
  const textarea = host.querySelector('textarea')!;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    setter?.call(textarea, code);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const form = host.querySelector('form')!;
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 250));
  });
  expect(host.querySelector('h1')?.textContent).toBe('Fireball Guardian');
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('PobSheetPage', () => {
  it('explains an empty code instead of leaving the import screen', async () => {
    const { host } = await mount();
    expect(host.textContent).toContain('A compact character dossier from any PoB code.');
    await act(async () => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Paste a Path of Building code first');
    expect(host.querySelector('h1')?.textContent).toContain('compact character dossier');
  });

  it('imports a code, switches steps, updates the URL and collapses the sidebar', async () => {
    const { host } = await mount();
    const code = await encodePobXml(FIXTURE_XML);
    await fillAndImport(host, code);

    expect(host.textContent).toContain('TEMPLAR / GUARDIAN');
    const select = host.querySelector<HTMLSelectElement>('#pob-step')!;
    expect([...select.options].map((option) => option.text)).toEqual([
      'Lv 12 — Fireball',
      'Lv 28 — Fireball',
    ]);
    expect(host.querySelector('aside nav')?.textContent).toContain('Passive tree');
    expect(window.location.search).toBe('?game=poe1&step=step-1');

    await act(async () => {
      select.value = 'step-2';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(window.location.search).toBe('?game=poe1&step=step-2');
    expect(host.querySelector('aside dl')?.textContent).toContain('28');

    const collapse = host.querySelector<HTMLButtonElement>('button[aria-label="Collapse character sidebar"]')!;
    await act(async () => {
      collapse.click();
    });
    expect(window.localStorage.getItem('exilefoundry.pob.sidebar-collapsed')).toBe('1');
    expect(host.querySelector('button[aria-label="Expand character sidebar"]')).not.toBeNull();
    expect(host.querySelector('#pob-step')).toBeNull();

    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label^="Expand sidebar to change step"]')!.click();
    });
    expect(host.querySelector('#pob-step')).not.toBeNull();
    expect(window.localStorage.getItem('exilefoundry.pob.sidebar-collapsed')).toBe('0');
  });
});
