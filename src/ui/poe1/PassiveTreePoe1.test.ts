import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * React error #310 ("Rendered more hooks than during the previous render") is a
 * production crash, not a warning, and it only appears once the tree geometry
 * resolves: the first render returns early, the second render reaches the
 * memoised layers. The test environment has no DOM, so this pins the invariant
 * in the source instead of rendering twice.
 */
const source = readFileSync(new URL('./PassiveTreePoe1.tsx', import.meta.url), 'utf8');

const TOP_LEVEL_HOOK =
  /^ {2}(?:const .*?=\s*)?use(?:State|Effect|Memo|Callback|Ref|Reducer|LayoutEffect)(?:<[^>]*>)?\s*\(/gm;

describe('PassiveTreePoe1 hook order', () => {
  it('runs every hook before the geometry early return', () => {
    const earlyReturn = source.indexOf('if (!geometry || !view)');
    expect(earlyReturn).toBeGreaterThan(-1);

    let lastHook = -1;
    for (const match of source.matchAll(TOP_LEVEL_HOOK)) {
      lastHook = match.index ?? -1;
    }

    expect(lastHook).toBeGreaterThan(-1);
    expect(lastHook).toBeLessThan(earlyReturn);
  });
});

describe('PassiveTreePoe1 pointer cancellation', () => {
  // This repository has no DOM test environment. Keep this as a source-level
  // guard for reset behavior and handler wiring, not a behavioral event test;
  // the missing browser-level assertion is a non-blocking test limitation.
  it('clears drag and click tracking when the browser cancels a pointer', () => {
    expect(source).toMatch(/const onPointerCancel = useCallback\(\(event[^)]*\) => \{[\s\S]*?drag\.current = null;\s*down\.current = null;/);
    expect(source).toMatch(/onPointerCancel=\{onPointerCancel\}/);
  });
});

  it('cancels the native touch gesture so iOS keeps the pointer stream', () => {
    expect(source).toMatch(/addEventListener\('touchstart', blockNativeGesture, \{ passive: false \}\)/);
    expect(source).toMatch(/addEventListener\('touchmove', blockNativeGesture, \{ passive: false \}\)/);
  });

describe('PassiveTreePoe1 keyboard access', () => {
  it('makes the SVG a single focus stop with documented arrow-key instructions', () => {
    expect(source).toMatch(/role="group"\s+tabIndex=\{0\}/);
    expect(source).toMatch(/aria-describedby=\{instructionsId\}/);
    expect(source).toMatch(/id=\{instructionsId\} className="sr-only"/);
    expect(source).toMatch(/Use the arrow keys to move to the nearest/);
    expect(source).toMatch(/Escape dismisses the node details but keeps your place/);
    expect(source).toMatch(/moving focus away from\s+the tree/);
  });

  it('moves between spatial neighbours without touching the view', () => {
    const handler = source.slice(
      source.indexOf('const onTreeKeyDown'),
      source.indexOf('return (', source.indexOf('const onTreeKeyDown')),
    );
    expect(handler).toContain("directionForKey(event.key)");
    expect(handler).toContain('nextNodeInDirection(geometry.nodes, keyboardNode, direction)');
    expect(handler).not.toContain('setView');
    expect(handler).not.toContain('setRoute');
    expect(handler).not.toContain('setHash');
  });

  it('dismisses the keyboard tooltip and resets the origin on blur', () => {
    expect(source).toMatch(
      /const hideTooltip = useCallback\(\(\) => \{\s*pinned\.current = false;\s*setKeyboardNode\(null\);\s*setTooltip\(null\);\s*setAnnouncement\(null\);/,
    );
    expect(source).toMatch(/onBlur=\{hideTooltip\}/);
  });

  it('handles Escape in the focused tree without losing the arrow origin', () => {
    const handler = source.slice(
      source.indexOf('const onTreeKeyDown'),
      source.indexOf('return (', source.indexOf('const onTreeKeyDown')),
    );
    expect(handler).toContain("event.key === 'Escape'");
    expect(handler).toContain('event.preventDefault()');
    expect(handler).toContain('event.stopPropagation()');
    expect(handler).toContain('setTooltip(null)');
    expect(handler).toContain('Keyboard position preserved');
    expect(handler).not.toContain('setKeyboardNode(null)');
  });
});

describe('PassiveTreePoe1 mobile controls', () => {
  it('moves view controls below the allocation summary at narrow viewports', () => {
    expect(source).toMatch(
      /<div className="absolute right-3 top-12 sm:top-3 flex gap-1">/,
    );
  });
});

describe('PassiveTreePoe1 geometry failure fallback', () => {
  it('reports the unavailable preview and preserves authored allocation IDs and names', () => {
    expect(source).toMatch(/\.catch\(\(\) => \{\s*if \(!cancelled\) setGeometryFailed\(true\);/);
    expect(source).toMatch(/if \(geometryFailed\)/);
    expect(source).toMatch(/role="alert"/);
    expect(source).toMatch(/Passive tree preview unavailable/);
    expect(source).toMatch(/tree\.nodes\.map\(\(node\) => \(\s*<li key=\{node\.id\}>\{node\.name \|\| `Node \$\{node\.id\}`\} \(ID \{node\.id\}\)<\/li>/);
  });
});
