# Overview

ExileFoundry publishes Path of Exile 1 build guides and build-specific loot filters. Guides are committed as JSON build guides and generate matching `.filter` files from the same build data.

The site is static, account-free, and runs entirely in your browser with no runtime network calls or analytics beyond hotlinked YouTube thumbnails on build guide gameplay video cards.

## Who ExileFoundry is for

- **Players looking for a build guide** — browse the catalogue, inspect playable progression steps, trees, gear, and next actions, generate and copy a Path of Building code, and launch a build-specific loot filter.
- **Players who only want a fast loot filter** — pick a skill family, an ascendancy, or one of our builds, choose Leveling or Endgame and a strictness tier, and download or write a `.filter` in a few clicks without logging in or importing a character.
- **Reviewers and contributors** — technical evidence, guide snapshots, rating records, and build data are committed for independent inspection.

## What "validated" means

Technical validation in ExileFoundry is a reproducible check, not a gameplay endorsement:

1. **Build data** — a hand-curated JSON guide defines the build's skills, passive tree, gear budget, and ordered step plan.
2. **Technical validation** — allocations, points, requirements, skills/supports, configuration, and data bindings must be valid.
3. **Guide compilation** — the authored snapshots and prose are resolved into the committed build JSON.
4. **On-demand PoB code** — the browser generates a full progression import from the current guide, with the level-1 opening tree, skill and item sets selected by default.

Guide snapshots describe the authored configuration. They do not prove a build is strongest, fastest, or most enjoyable; editorial context is separate in build ratings.

## How editorial ratings work

ExileFoundry publishes five independent 1–10 editorial ratings: **tankiness**, **single target**, **map clear**, **cost** (10 = cheapest), and **campaign leveling** (nullable). The four endgame axes derive the `C/B/A/S/S+` medal using the Endgame bossing tier weights (45% boss damage, 25% tankiness, 20% clear, 10% cost); campaign leveling is rated separately and never moves the medal.

Each rating is backed by a `ratingEvidence` record (`VERIFIED`, `REVIEWED`, `ESTIMATED`, or `UNMEASURED`) with rationale, evidence, and limitations. Scores of 9 or 10 require dimension-specific evidence, a same-stage comparator, and a named human sign-off. See [Methodology](./methodology.html) and [Validation](./validation.html) for the full details.

## Supported games

- **Path of Exile 1** is live for both build guides and build-specific loot filters.
- **Path of Exile 2** is live for build guides and a beta filter builder. The
  guides use the official `1.0.0` passive tree, while gem and item facts stay
  on the pinned RePoE `1.0.0.2.4` export. The filter
  builder compiles on the beta capability channel, where every rule whose
  client behaviour is not verified carries a visible assumption instead of
  silent confidence.

See [Supported games](./games.html) for how game data, capabilities, and compatibility are isolated.

## Navigation and tools

ExileFoundry ships as a static multi-page site with a shared header across:

- **Build catalogue** (`builds.html?game=poe1` or `builds.html?game=poe2`, chosen from `index.html`) — browse builds, chips, and medals.
- **Build tier list** (`tier-list.html?game=poe1` or `tier-list.html?game=poe2`) — compare builds for league start, endgame bossing, and SSF with one shared scoring rule.
- **PoB character sheet** (`pob.html`) — paste a Path of Building code to inspect that character's passive tree, gems and gear as a read-only sheet, with each aligned PoB loadout available as a switchable step.
- **Build guides** (`build/<game>/<id>.html`) — inspect step plans, passive trees, inventory sheets, and gear snapshots. Each guide has its own static page so shared links preview the build title, summary and cover image; legacy `build.html#build=<id>` links forward to it.
- **Filter builder** (`filter.html`) — generate, customise, and sync `.filter` files.
- **Loot simulator** (`filter-simulator.html`) — test drops and `Ctrl+V` clipboard items against the active filter.
- **Behaviour audit** (`filter-audit.html`) — inspect recorded drop-matching outcomes across builds.
- **Changelog** (`changelog.html`) — browse versioned release history.

## What ExileFoundry does not do

- **No accounts or cloud sync** — there is no login, database, or OAuth integration. Saving filters directly to your game folder uses the browser's File System Access API.
- **No runtime network calls except video thumbnails** — economy tiers and base item registries are compiled at build time and committed; the browser never calls poe.ninja or Path of Exile APIs. Build guides may hotlink the thumbnail image of each linked creator video from YouTube (`i.ytimg.com`) as the card shows it, without embedding a player or loading YouTube scripts.
- **No general-purpose filter editor** — you can add custom rules on top of a locked preset or start from scratch, but ExileFoundry does not import and round-trip arbitrary external `.filter` files.
- **No build planning or PoB round-trip** — the PoB character sheet is read-only: it decodes and displays a pasted code in the browser, but cannot edit trees, gems or gear or export a modified build.
- **No ladder scraping or popularity claims** — builds are curated by hand rather than scraped from character ladders.
- **No monetisation or telemetry** — there are no ads, trackers, or analytics scripts.

## Next steps

- Learn how to use the catalogue, filter builder, and simulator in [Usage](./usage.html).
- Read how builds are compiled and rated in [Methodology](./methodology.html).
- Explore the technical layout in [Architecture](./architecture.html).
