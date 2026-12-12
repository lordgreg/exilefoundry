import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, posix, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Marked } from 'marked';
import { readDeployEnv } from '../deploy-env.mjs';

const SITE_ORIGIN = 'https://exilefoundry.app';
const REPO_URL = 'https://github.com/lordgreg/exilefoundry';
const DISCORD_URL = 'https://discord.gg/mDWsghJGBD';
const REPO_BLOB_BASE = `${REPO_URL}/blob/master`;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function decodeHtmlEntities(text) {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ''));
}

function createSlugger() {
  const counts = new Map();
  return function slugify(text) {
    const base = text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };
}

function resolveRelativeHref(rawHref, sourcePath, sourceToSlug) {
  if (
    !rawHref ||
    rawHref.startsWith('#') ||
    rawHref.startsWith('/') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawHref)
  ) {
    return rawHref;
  }

  const hashIndex = rawHref.indexOf('#');
  const pathPart = hashIndex === -1 ? rawHref : rawHref.slice(0, hashIndex);
  const hashPart = hashIndex === -1 ? '' : rawHref.slice(hashIndex);

  if (!pathPart || pathPart.endsWith('.html')) {
    return rawHref;
  }

  const sourceDir = posix.dirname(sourcePath);
  const repoPath = posix.normalize(
    sourceDir === '.' ? pathPart : posix.join(sourceDir, pathPart),
  );

  if (repoPath.startsWith('..')) {
    return rawHref;
  }

  const targetSlug = sourceToSlug.get(repoPath);
  if (targetSlug) {
    return `./${targetSlug}.html${hashPart}`;
  }

  return `${REPO_BLOB_BASE}/${repoPath}${hashPart}`;
}

function renderMarkdown(markdownText, sourcePath, sourceToSlug) {
  const slugify = createSlugger();
  const instance = new Marked({
    gfm: true,
    breaks: false,
  });

  instance.use({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const plain = stripTags(inner).trim();
        const id = slugify(plain);
        if (depth === 1) {
          return `<h1 id="${escapeHtml(id)}">${inner}</h1>\n`;
        }
        return `<h${depth} id="${escapeHtml(id)}">${inner}<a class="heading-anchor" href="#${escapeHtml(id)}" aria-label="Link to section: ${escapeHtml(plain)}">#</a></h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const resolved = resolveRelativeHref(href, sourcePath, sourceToSlug);
        const inner = this.parser.parseInline(tokens);
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        const isExternal = /^https?:\/\//i.test(resolved);
        const relAttr = isExternal ? ' target="_blank" rel="noreferrer noopener"' : '';
        return `<a href="${escapeHtml(resolved)}"${titleAttr}${relAttr}>${inner}</a>`;
      },
      table(token) {
        const headerCells = token.header
          .map((cell) => {
            const align = cell.align ? ` style="text-align:${cell.align}"` : '';
            return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
          })
          .join('');
        const bodyRows = token.rows
          .map((row) => {
            const cells = row
              .map((cell) => {
                const align = cell.align ? ` style="text-align:${cell.align}"` : '';
                return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
              })
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('\n');
        return `<div class="table-wrap">\n<table>\n<thead>\n<tr>${headerCells}</tr>\n</thead>\n<tbody>\n${bodyRows}\n</tbody>\n</table>\n</div>\n`;
      },
    },
  });

  return instance.parse(markdownText);
}

const STYLES = `
:root {
  --ink-950: #0b0d11;
  --ink-900: #0f1115;
  --ink-800: #161a21;
  --ink-700: #1e242d;
  --ink-600: #2a3240;
  --gold-400: #d9b26a;
  --gold-300: #e8c98f;
  --text-main: #e4e4e7;
  --text-muted: #a1a1aa;
  --text-dim: #a1a1aa;
  --font-sans: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  color-scheme: dark;
  scroll-padding-top: 4.5rem;
}

body {
  margin: 0;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--ink-900);
  background-image:
    radial-gradient(60rem 32rem at 50% -12rem, #1d2532 0%, transparent 70%),
    linear-gradient(var(--ink-900), var(--ink-950));
  color: var(--text-main);
  font-family: var(--font-sans);
  font-size: 1rem;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

::selection {
  background: rgba(217, 178, 106, 0.3);
  color: #ffffff;
}

a {
  color: var(--gold-300);
  text-decoration: underline;
  text-decoration-color: rgba(217, 178, 106, 0.4);
  text-underline-offset: 0.2em;
}

a:hover {
  color: #ffffff;
  text-decoration-color: var(--gold-400);
}

:focus-visible {
  outline: 2px solid var(--gold-400);
  outline-offset: 2px;
  border-radius: 3px;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0.5rem;
  z-index: 100;
  padding: 0.5rem 0.9rem;
  background: var(--ink-800);
  color: var(--gold-300);
  border: 1px solid var(--gold-400);
  border-radius: 0.375rem;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}

.skip-link:focus {
  left: 0.75rem;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid rgba(30, 36, 45, 0.9);
  background: rgba(11, 13, 17, 0.9);
  backdrop-filter: blur(10px);
}

.site-header-inner {
  max-width: 78rem;
  margin: 0 auto;
  padding: 0.75rem 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  text-decoration: none;
  color: #ffffff;
}

.brand-link:hover .brand-name {
  color: var(--gold-300);
}

.brand-icon {
  width: 28px;
  height: 28px;
  border-radius: 0.375rem;
  flex-shrink: 0;
}

.brand-name {
  font-size: 1.125rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  transition: color 150ms ease;
}

.brand-tag {
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.2em;
  color: var(--gold-400);
}

.site-nav {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8125rem;
}

.site-nav a {
  padding: 0.375rem 0.625rem;
  border-radius: 0.375rem;
  color: var(--text-muted);
  text-decoration: none;
  transition: background-color 150ms ease, color 150ms ease;
}

.site-nav a:hover {
  background: rgba(22, 26, 33, 0.9);
  color: var(--text-main);
}

.site-nav a[aria-current="page"] {
  border: 1px solid rgba(217, 178, 106, 0.45);
  background: rgba(217, 178, 106, 0.12);
  color: var(--gold-300);
  font-weight: 600;
}

.docs-shell {
  width: 100%;
  max-width: 78rem;
  margin: 0 auto;
  padding: 2rem 1.25rem 3rem;
  display: grid;
  grid-template-columns: 16.5rem minmax(0, 1fr);
  gap: 2.5rem;
  flex: 1 0 auto;
}

.docs-sidebar {
  position: sticky;
  top: 4.75rem;
  align-self: start;
  max-height: calc(100dvh - 6rem);
  overflow-y: auto;
  padding-right: 0.75rem;
}

.sidebar-section {
  margin-bottom: 1.5rem;
}

.sidebar-heading {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
}

.sidebar-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.sidebar-link {
  display: block;
  padding: 0.375rem 0.625rem;
  border-left: 2px solid transparent;
  border-radius: 0 0.375rem 0.375rem 0;
  color: var(--text-muted);
  text-decoration: none;
  font-size: 0.875rem;
  line-height: 1.4;
  transition: background-color 150ms ease, color 150ms ease;
}

.sidebar-link:hover {
  background: rgba(22, 26, 33, 0.85);
  color: var(--text-main);
}

.sidebar-link[aria-current="page"] {
  border-left-color: var(--gold-400);
  background: rgba(217, 178, 106, 0.1);
  color: var(--gold-300);
  font-weight: 600;
}

.docs-main {
  min-width: 0;
}

.docs-article {
  background: rgba(22, 26, 33, 0.6);
  border: 1px solid var(--ink-700);
  border-radius: 0.75rem;
  padding: 2rem 2.25rem;
}

.docs-article h1 {
  margin: 0 0 1.25rem;
  font-size: 2rem;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.docs-article h2 {
  margin: 2.25rem 0 0.75rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--ink-700);
  font-size: 1.375rem;
  line-height: 1.3;
  color: #ffffff;
}

.docs-article h3 {
  margin: 1.75rem 0 0.5rem;
  font-size: 1.125rem;
  line-height: 1.35;
  color: var(--gold-300);
}

.docs-article h4, .docs-article h5, .docs-article h6 {
  margin: 1.25rem 0 0.5rem;
  font-size: 1rem;
  color: var(--text-main);
}

.heading-anchor {
  margin-left: 0.45rem;
  color: var(--text-dim);
  text-decoration: none;
  font-weight: 400;
  opacity: 0.6;
}

.heading-anchor:hover, .heading-anchor:focus-visible {
  color: var(--gold-400);
  opacity: 1;
}

.docs-article p {
  margin: 0 0 1rem;
}

.docs-article ul, .docs-article ol {
  margin: 0 0 1.1rem;
  padding-left: 1.5rem;
}

.docs-article li {
  margin: 0.3rem 0;
}

.docs-article blockquote {
  margin: 1.25rem 0;
  padding: 0.75rem 1rem;
  border-left: 3px solid var(--gold-400);
  background: rgba(15, 17, 21, 0.7);
  color: var(--text-muted);
  border-radius: 0 0.375rem 0.375rem 0;
}

.docs-article blockquote p:last-child {
  margin-bottom: 0;
}

.docs-article code {
  font-family: var(--font-mono);
  font-size: 0.875em;
  background: var(--ink-950);
  border: 1px solid var(--ink-700);
  border-radius: 0.25rem;
  padding: 0.12em 0.38em;
  color: var(--gold-300);
}

.docs-article pre {
  margin: 1.25rem 0;
  padding: 1rem 1.125rem;
  background: var(--ink-950);
  border: 1px solid var(--ink-700);
  border-radius: 0.5rem;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--text-main);
}

.docs-article pre code {
  background: transparent;
  border: 0;
  padding: 0;
  color: inherit;
  font-size: inherit;
}

.table-wrap {
  margin: 1.25rem 0;
  overflow-x: auto;
  border: 1px solid var(--ink-700);
  border-radius: 0.5rem;
}

.docs-article table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

.docs-article th, .docs-article td {
  padding: 0.625rem 0.875rem;
  border-bottom: 1px solid var(--ink-700);
  text-align: left;
  vertical-align: top;
}

.docs-article th {
  background: var(--ink-950);
  color: #ffffff;
  font-weight: 600;
}

.docs-article tr:last-child td {
  border-bottom: 0;
}

.docs-article figure {
  margin: 1.5rem 0;
}

.docs-article figure img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--ink-700);
  border-radius: 0.5rem;
  background: var(--ink-950);
}

.docs-article figcaption {
  margin-top: 0.55rem;
  color: var(--text-muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.docs-article hr {
  border: 0;
  border-top: 1px solid var(--ink-700);
  margin: 2rem 0;
}

.hub-intro {
  margin-bottom: 2rem;
}

.hub-tagline {
  margin: 0.25rem 0 0;
  color: var(--gold-300);
  font-weight: 500;
}

.hub-section {
  margin-top: 2rem;
}

.hub-section h2 {
  margin-top: 0;
}

.hub-grid {
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: 0.875rem;
}

.hub-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 1rem;
  background: var(--ink-900);
  border: 1px solid var(--ink-700);
  border-radius: 0.5rem;
  text-decoration: none;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.hub-card:hover {
  border-color: var(--gold-400);
  background: var(--ink-800);
}

.hub-card-title {
  color: var(--gold-300);
  font-weight: 600;
  font-size: 1rem;
}

.hub-card-desc {
  color: var(--text-muted);
  font-size: 0.875rem;
  line-height: 1.45;
}

.docs-pager {
  margin-top: 1.5rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.pager-link {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.875rem 1rem;
  background: rgba(22, 26, 33, 0.7);
  border: 1px solid var(--ink-700);
  border-radius: 0.5rem;
  text-decoration: none;
  transition: border-color 150ms ease;
}

.pager-link:hover {
  border-color: var(--gold-400);
}

.pager-link.next {
  text-align: right;
  grid-column: 2;
}

.pager-dir {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
}

.pager-title {
  color: var(--gold-300);
  font-weight: 600;
}

.site-footer {
  border-top: 1px solid var(--ink-700);
  background: var(--ink-950);
  padding: 1.5rem 1.25rem;
  font-size: 0.8125rem;
  color: var(--text-muted);
}

.site-footer-inner {
  max-width: 78rem;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
}

.footer-tagline {
  color: var(--gold-300);
  font-weight: 500;
}

@media (max-width: 800px) {
  .docs-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
    padding: 1.25rem 1rem 2rem;
  }

  .docs-sidebar {
    position: static;
    max-height: none;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--ink-700);
    display: flex;
    gap: 1.25rem;
    white-space: nowrap;
  }

  .sidebar-section {
    margin-bottom: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sidebar-heading {
    margin: 0;
  }

  .sidebar-list {
    flex-direction: row;
    gap: 0.375rem;
  }

  .sidebar-link {
    border-left: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0.375rem;
    padding: 0.3rem 0.6rem;
  }

  .sidebar-link[aria-current="page"] {
    border-bottom-color: var(--gold-400);
  }

  .docs-article {
    padding: 1.25rem 1rem;
  }

  .docs-pager {
    grid-template-columns: minmax(0, 1fr);
  }

  .pager-link.next {
    grid-column: 1;
    text-align: left;
  }
}
`.trim();

function renderSidebar(sections, currentSlug) {
  return sections
    .map((section) => {
      const items = section.pages
        .map((page) => {
          const currentAttr = page.slug === currentSlug ? ' aria-current="page"' : '';
          return `          <li><a class="sidebar-link" href="./${escapeHtml(page.slug)}.html"${currentAttr}>${escapeHtml(page.title)}</a></li>`;
        })
        .join('\n');
      return `      <div class="sidebar-section">
        <h2 class="sidebar-heading">${escapeHtml(section.title)}</h2>
        <ul class="sidebar-list">
${items}
        </ul>
      </div>`;
    })
    .join('\n');
}

function renderPager(flatPages, currentSlug) {
  const index = flatPages.findIndex((p) => p.slug === currentSlug);
  if (index === -1) return '';
  const prev = index > 0 ? flatPages[index - 1] : null;
  const next = index < flatPages.length - 1 ? flatPages[index + 1] : null;
  if (!prev && !next) return '';

  const prevHtml = prev
    ? `      <a class="pager-link prev" href="./${escapeHtml(prev.slug)}.html">
        <span class="pager-dir">Previous</span>
        <span class="pager-title">${escapeHtml(prev.title)}</span>
      </a>`
    : '';
  const nextHtml = next
    ? `      <a class="pager-link next" href="./${escapeHtml(next.slug)}.html">
        <span class="pager-dir">Next</span>
        <span class="pager-title">${escapeHtml(next.title)}</span>
      </a>`
    : '';

  return `    <nav class="docs-pager" aria-label="Page navigation">
${[prevHtml, nextHtml].filter(Boolean).join('\n')}
    </nav>`;
}

function renderDocument({
  title,
  description,
  canonicalUrl,
  deployEnv,
  tagline,
  sections,
  currentSlug,
  mainHtml,
}) {
  const fullTitle = `ExileFoundry docs - ${title}`;
  const sidebarHtml = renderSidebar(sections, currentSlug);
  // A dev deployment must never be indexable or point search engines at the
  // production URL, so it swaps the canonical for a noindex directive.
  const robotsHtml = deployEnv === 'production'
    ? ''
    : '    <meta name="robots" content="noindex, nofollow" />\n';
  const canonicalHtml = deployEnv === 'production'
    ? `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="theme-color" content="#0f1115" />
${robotsHtml}${canonicalHtml}    <link rel="icon" href="/brand/favicon.ico" sizes="any" />
    <link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/brand/favicon-16.png" />
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
    <meta property="og:site_name" content="ExileFoundry" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(fullTitle)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:image" content="${SITE_ORIGIN}/brand/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="ExileFoundry logo" />
    <meta name="twitter:card" content="summary_large_image" />
    <title>${escapeHtml(fullTitle)}</title>
    <style>
${STYLES}
    </style>
  </head>
  <body>
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="site-header">
      <div class="site-header-inner">
        <a class="brand-link" href="/" aria-label="ExileFoundry home">
          <img class="brand-icon" src="/brand/exilefoundry-icon-192.png" alt="" width="28" height="28" aria-hidden="true" />
          <span class="brand-name">ExileFoundry</span>
          <span class="brand-tag">Docs</span>
        </a>
        <nav class="site-nav" aria-label="Site">
          <a href="/">Builds</a>
          <a href="/filter.html">Filter</a>
          <a href="/docs/" aria-current="page">Docs</a>
          <a href="${REPO_URL}" target="_blank" rel="noreferrer noopener">GitHub</a>
          <a href="${DISCORD_URL}" target="_blank" rel="noreferrer noopener">Discord</a>
        </nav>
      </div>
    </header>
    <div class="docs-shell">
      <aside class="docs-sidebar" aria-label="Documentation navigation">
${sidebarHtml}
      </aside>
      <main id="main-content" class="docs-main">
${mainHtml}
      </main>
    </div>
    <footer class="site-footer">
      <div class="site-footer-inner">
        <span class="footer-tagline">${escapeHtml(tagline)}</span>
        <span>Not affiliated with or endorsed by Grinding Gear Games. <a href="./licensing.html">MIT Licence</a></span>
      </div>
    </footer>
  </body>
</html>
`;
}

function renderHubMain(manifest) {
  const sectionsHtml = manifest.sections
    .map((section) => {
      const cards = section.pages
        .map(
          (page) => `            <li>
              <a class="hub-card" href="./${escapeHtml(page.slug)}.html">
                <span class="hub-card-title">${escapeHtml(page.title)}</span>
                <span class="hub-card-desc">${escapeHtml(page.description)}</span>
              </a>
            </li>`,
        )
        .join('\n');
      return `        <section class="hub-section">
          <h2>${escapeHtml(section.title)}</h2>
          <ul class="hub-grid">
${cards}
          </ul>
        </section>`;
    })
    .join('\n');

  return `        <div class="docs-article">
          <div class="hub-intro">
            <h1>${escapeHtml(manifest.title)}</h1>
            <p class="hub-tagline">${escapeHtml(manifest.tagline)}</p>
          </div>
${sectionsHtml}
        </div>`;
}

export async function buildDocs({
  rootDir = resolve(dirname(new URL(import.meta.url).pathname), '../..'),
  outDir,
  deployEnv = readDeployEnv(),
} = {}) {
  const targetDir = outDir ?? resolve(rootDir, 'public/docs');
  const manifestPath = resolve(rootDir, 'docs/manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

  const flatPages = manifest.sections.flatMap((s) => s.pages);
  const sourceToSlug = new Map(flatPages.map((p) => [p.source, p.slug]));

  await mkdir(targetDir, { recursive: true });
  const existing = await readdir(targetDir);
  await Promise.all(
    existing
      .filter((name) => name.endsWith('.html'))
      .map((name) => rm(resolve(targetDir, name))),
  );

  const assetsSource = resolve(rootDir, 'docs/assets');
  const assetsTarget = resolve(targetDir, 'assets');
  await rm(assetsTarget, { recursive: true, force: true });
  if (existsSync(assetsSource)) {
    await cp(assetsSource, assetsTarget, { recursive: true });
  }

  const written = [];

  for (const page of flatPages) {
    const raw = await readFile(resolve(rootDir, page.source), 'utf8');
    const bodyHtml = page.source.endsWith('.md')
      ? renderMarkdown(raw, page.source, sourceToSlug)
      : `<h1>${escapeHtml(page.title)}</h1>\n<pre><code>${escapeHtml(raw)}</code></pre>\n`;

    const pagerHtml = renderPager(flatPages, page.slug);
    const mainHtml = `        <article class="docs-article">\n${bodyHtml}        </article>${pagerHtml ? `\n${pagerHtml}` : ''}`;

    const html = renderDocument({
      title: page.title,
      description: page.description,
      canonicalUrl: `${SITE_ORIGIN}/docs/${page.slug}.html`,
      deployEnv,
      tagline: manifest.tagline,
      sections: manifest.sections,
      currentSlug: page.slug,
      mainHtml,
    }).replaceAll('\r\n', '\n');

    const outPath = resolve(targetDir, `${page.slug}.html`);
    await writeFile(outPath, html, 'utf8');
    written.push(outPath);
  }

  const hubHtml = renderDocument({
    title: 'Overview & index',
    description:
      'ExileFoundry documentation: verified Path of Exile build guides, loot filter engine, architecture, and legal information.',
    canonicalUrl: `${SITE_ORIGIN}/docs/`,
    deployEnv,
    tagline: manifest.tagline,
    sections: manifest.sections,
    currentSlug: null,
    mainHtml: renderHubMain(manifest),
  }).replaceAll('\r\n', '\n');

  const hubPath = resolve(targetDir, 'index.html');
  await writeFile(hubPath, hubHtml, 'utf8');
  written.push(hubPath);

  return { count: written.length, pages: flatPages.map((p) => p.slug) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await buildDocs();
  console.log(`Built ${result.count} docs pages (${result.pages.length} manifest pages + index).`);
}
