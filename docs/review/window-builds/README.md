# Build guide improvements — visual evidence

Before/after evidence for the build-page pass:

- Sidebar and mobile step navigation now use level-first milestones and keep
  every phase reachable.
- The PoE 2 guide has generated key art, concise trade-offs, normal/magic
  campaign gear, and trial-based ascendancy awards.
- The PoE 2 passive tree uses the pinned official node, frame and background
  assets with PoE 1's overlay, controls, line styling, comparison and keyboard
  navigation.
- PoE 1 and PoE 2 ascendancy trees use official node art and backgrounds with
  the shared connection style.

## Revisions

| State | Commit |
|---|---|
| Before | `19d8f7f` (`chore/refactor-all-the-things`) |
| After (final tested) | `07bcc54` (`feature/builds-improvements`) |

## Tested URLs

- PoE 1: `https://dev.exilefoundry.app/build.html?game=poe1#build=arc-elementalist`
- PoE 2: `https://dev.exilefoundry.app/build.html?game=poe2#build=grim-pillars-spell-totem-oracle`

The local captures used the same routes against a production `vite preview`
build of the tested commit.

## Before / after

### PoE 1 build page

| Before | After |
|---|---|
| ![PoE 1 before](before/poe1-top.png) | ![PoE 1 after](after/poe1-top.png) |
| Steps showed level ranges (`Lv 1–12`). | Steps show the exact level and authored milestone (`Lv 12 — Rolling Magma`). |

| Before | After |
|---|---|
| ![PoE 1 ascendancy before](before/poe1-ascendancy.png) | ![PoE 1 ascendancy after](after/poe1-ascendancy.png) |
| The pinned group background was almost invisible. | The official group background is layered behind the official node frames and connections. |

### PoE 2 build header and trade-offs

| Before | After |
|---|---|
| ![PoE 2 before](before/poe2-top.png) | ![PoE 2 after](after/poe2-top.png) |
| No key art; long sentence-length pros and cons. | Generated key art, five short pros and five short cons, level-first steps. |

### PoE 2 passive tree

| Before | After (whole tree) |
|---|---|
| ![PoE 2 tree before](before/poe2-tree-default.png) | ![PoE 2 tree after](after/poe2-tree-default.png) |
| Neutral circles and lines only. | Official node icons, frames and class-start backgrounds; the PoE 1 points overlay, `−`/`+`/`fit`/`all` controls and line styling. |

![PoE 2 tree at level 68, fit](after/poe2-tree-level-68-fit.png)

The level-68 `fit` view shows the allocated path in PoE 1's casing/core colours,
new nodes in green, refunded nodes outlined in red, and the allocated-notables
list underneath.

### PoE 2 gear at the first step

| Before | After |
|---|---|
| ![PoE 2 gear before](before/poe2-gear-first-step.png) | ![PoE 2 gear after](after/poe2-gear-first-step.png) |
| Ten ilvl-99 rare items at level 1. | Seven level-1 normal/magic items; campaign steps never exceed magic. |

### PoE 2 ascendancy

| Before | After |
|---|---|
| ![PoE 2 ascendancy before](before/poe2-ascendancy.png) | ![PoE 2 ascendancy after](after/poe2-ascendancy.png) |
| Neutral graph, tiny labels, "Lab 1–4". | Official node art and Oracle class background with shared connection styling; trial awards (`Points 1–2 · Trial of the Sekhemas` … `Points 7–8 · Endgame trial`). |

### Mobile navigation

| Before | After |
|---|---|
| ![PoE 1 mobile before](before/poe1-mobile-top.png) | ![PoE 1 mobile after](after/poe1-mobile-top.png) |
| ![PoE 2 mobile before](before/poe2-mobile-top.png) | ![PoE 2 mobile after](after/poe2-mobile-top.png) |
| The step rail sat after the whole guide on mobile. | A fixed bottom step bar keeps the current step and all phases one tap away at any scroll position. |

![PoE 2 mobile steps open](after/poe2-mobile-steps-open.png)

![PoE 2 mobile bottom](after/poe2-mobile-bottom.png)

## Verification

- `npm test` — full suite green.
- `npm run typecheck` — clean.
- `npm run build` — clean (existing large-chunk advisory only).
- Browser acceptance at 1365×900 and 375×812 against the production preview:
  no page errors, no failed requests, no horizontal overflow; step and phase
  switching updates the URL; tree controls and keyboard navigation work; the
  first campaign gear step renders only normal/magic items.
- Official assets are the pinned GGG exports approved for fan-content display
  under issue #265. The guide key art is generated for this repository; no
  other third-party artwork is included in these screenshots.
