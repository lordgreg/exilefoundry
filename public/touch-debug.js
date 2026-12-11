/* Temporary iOS touch diagnostics, enabled with ?touchdebug=1.
 * Not part of the app: it only logs events and the tree viewBox. */
(() => {
  if (!location.search.includes('touchdebug')) return;

  const overlay = document.createElement('pre');
  overlay.id = 'touch-debug';
  overlay.style.cssText = [
    'position:fixed', 'left:0', 'right:0', 'top:0', 'z-index:2147483647',
    'max-height:34vh', 'margin:0', 'padding:4px 6px', 'overflow:hidden',
    'background:rgba(0,0,0,.82)', 'color:#dbe4ef', 'font:9px/1.3 ui-monospace,monospace',
    'white-space:pre-wrap', 'pointer-events:none',
  ].join(';');
  document.documentElement.append(overlay);

  let lines = [];
  let last = 0;
  let lastMove = 0;
  const paint = () => { overlay.textContent = lines.slice(-26).join('\n'); };
  const scale = () => (window.visualViewport ? window.visualViewport.scale.toFixed(2) : 'n/a');
  const tag = (node) => {
    if (!node || !node.tagName) return '?';
    const name = node.tagName.toLowerCase();
    const cls = typeof node.className === 'string' ? node.className : '';
    return `${name}${cls ? `.${cls.split(/\s+/)[0]}` : ''}`;
  };
  const view = () => {
    const svg = document.querySelector('svg[aria-label^="Path of Exile 2 passive tree"], svg[aria-label^="Passive tree at "]');
    return svg ? Math.round(Number((svg.getAttribute('viewBox') || '').split(' ')[2] || 0)) : 'no-tree';
  };
  const add = (text) => {
    lines.push(`${performance.now().toFixed(0).padStart(5)} ${text}`);
    if (lines.length > 80) lines.shift();
    paint();
  };
  const resetIfIdle = () => {
    const now = performance.now();
    if (now - last > 1500) lines = [];
    last = now;
  };

  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    document.addEventListener(type, (event) => {
      if (type === 'pointerdown') resetIfIdle();
      if (type === 'pointermove') {
        const now = performance.now();
        if (now - lastMove < 150) return;
        lastMove = now;
      }
      add(`${type} id=${event.pointerId} t=${event.pointerType} p=${event.isPrimary} ` +
        `target=${tag(event.target)} prevented=${event.defaultPrevented} view=${view()} scale=${scale()}`);
    }, true);
    // A second, bubble-phase pass shows whether the app called preventDefault.
    document.addEventListener(type, (event) => {
      if (type !== 'pointerdown' && type !== 'pointerup' && type !== 'pointercancel') return;
      add(`  ${type} bubble prevented=${event.defaultPrevented} view=${view()}`);
    });
  }

  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    document.addEventListener(type, (event) => {
      if (type === 'touchstart') resetIfIdle();
      if (type === 'touchmove') return; // pointermove already carries the coordinates
      add(`${type} touches=${event.touches.length} changed=${event.changedTouches.length} ` +
        `target=${tag(event.target)} prevented=${event.defaultPrevented}`);
    }, { capture: true, passive: false });
  }

  for (const type of ['click', 'contextmenu']) {
    document.addEventListener(type, (event) => {
      add(`${type} target=${tag(event.target)} view=${view()}`);
    }, true);
  }
})();
