/**
 * Keyboard bypass for the header navigation. It is the first focusable element
 * on every page and only becomes visible when focused, so it costs no layout.
 * The target is the page's primary `<main id="main-content">`.
 */
export default function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-gold-400/60 focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus:ring-2 focus:ring-gold-400/70"
    >
      Skip to main content
    </a>
  );
}
