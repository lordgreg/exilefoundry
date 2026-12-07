# Landing page demos

Static prototypes for the `/` game-chooser entry page. They share the site's
copy, palette and artwork, but each takes a different amount of space and
confidence. They live under `public/`, so Vite copies them verbatim and they
deploy with the rest of the site.

| File | Direction | What it is |
|---|---|---|
| `index.html` | Gallery | Visual overview of the three directions. |
| `1-forge-gate.html` | Cinematic | Centred crest, embers, two wide art gates with a gold hover sweep, and a proof strip. |
| `2-twin-gates.html` | Bold | Full-height split screen with the crest on the seam; hovering a side widens it and a bottom rail keeps the site reachable. |
| `3-atlas.html` | Editorial | Serif headline, build collage, game banners, featured builds and a three-step process section. |

## Forge Gate entry-page variant

`1c-forge-gate-minimal.html` is the chosen Forge Gate header variant. It keeps
the hero and gates from demo A but reduces the header to the brand, `Docs` and
`Changelog`. Each gate links straight to that game's build catalogue; there is
no `Play` menu and no filter builder entry on this page.

It uses `../builds.html`, `../docs/` and `../changelog.html` because it is
served from `/landing-demos/`. When it becomes the root entry page, drop the
`../` prefix.

## Where to see them

- **DEV:** `https://dev.exilefoundry.app/landing-demos/` once this folder is
  merged to `develop`.
- **Local server:** `npm run dev`, then open
  `http://localhost:5173/landing-demos/`.
- **Filesystem:** open `public/landing-demos/index.html` directly. The demos and
  their artwork load, but links into the real pages (`../builds.html?...`) only
  resolve through the dev server or the deployed site.

Artwork paths are `../brand/...` and `../builds/...` because Vite mounts
`public/` at the site root.

## Intended differences

- **A** keeps the current one-screen chooser but adds atmosphere and a short
  trust strip. Lowest risk.
- **B** makes the game choice the whole page. Highest impact, smallest amount of
  copy.
- **C** turns the entry page into a small marketing page: proof, featured
  builds, process. Most content, longest scroll.

All three are responsive, keyboard focusable and respect
`prefers-reduced-motion`. They are plain HTML prototypes, not React pages and
not linked from the live navigation.

## Production note

Anything under `public/` is copied into the production build as well. If these
are only for DEV review, remove them before the `develop` → `master` promotion
unless the prototypes are meant to stay public. Every demo already carries
`<meta name="robots" content="noindex">`.
