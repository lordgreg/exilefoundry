# Overview

ExileFoundry publishes Path of Exile 1 build guides and build-specific loot filters. **Forged by AI. Validated by data.** Guides start from reviewed build seeds, can include pinned Path of Building measurements, and generate matching `.filter` files from the same build data.

The site is static, account-free, and runs entirely in your browser with no runtime network calls or analytics.

## Who ExileFoundry is for

- **Players looking for a build guide** — browse the catalogue, inspect playable progression steps, trees, gear, measurements, and next actions, copy a Path of Building code (or open the one-click `pobb.in` link), and launch a build-specific loot filter.
- **Players who only want a fast loot filter** — pick a skill family, an ascendancy, or one of our verified builds, choose Leveling or Endgame and a strictness tier, and download or write a `.filter` in a few clicks without logging in or importing a character.
- **Reviewers and contributors** — technical evidence, measurement inputs, rating records, and compiled build data are committed for independent inspection.

## What "verified" means

Technical validation and measurement in ExileFoundry are reproducible checks, not a gameplay endorsement:

1. **Seed compilation** — a hand-curated YAML seed defines the build's skills, passive tree, gear budget, and ordered step plan.
2. **Pinned oracle measurement** — the headless Path of Building engine measures life, effective hit pool (EHP), maximum physical hit, resistances, and DPS at each measured checkpoint under an honest-config whitelist.
3. **Technical validation** — allocations, points, requirements, skills/supports, configuration, and evidence bindings must be valid. Performance is measured to inform improvements, not compared to publication floors.
4. **Reproducible PoB code** — the published Path of Building code is read back through the oracle to confirm matching passive, gear, and gem counts.

Measurements describe the pinned configuration only. They do not prove a build is strongest, fastest, or most enjoyable; editorial context is separate in build ratings.

## How editorial ratings work

ExileFoundry publishes five independent 1–10 editorial ratings: **tankiness**, **single target**, **map clear**, **cost** (10 = cheapest), and **campaign leveling** (nullable). The four endgame axes derive a `C/B/A/S/S+` medal; campaign leveling is rated separately and never moves the medal.

Each rating is backed by a `ratingEvidence` record (`VERIFIED`, `REVIEWED`, `ESTIMATED`, or `UNMEASURED`) with rationale, evidence, and limitations. Scores of 9 or 10 require dimension-specific evidence, a same-stage comparator, and a named human sign-off. See [Methodology](./methodology.html) and [Validation](./validation.html) for the full details.

## Supported games

- **Path of Exile 1** is live for both verified build guides and build-specific loot filters.
- **Path of Exile 2** filter work exists as an explicitly gated local beta candidate using marked assumed capabilities; it is not enabled on the public site. Verified PoE 2 build guides are gated on the Path of Building 2 feasibility check and a dedicated PoE 2 verification pipeline.

See [Supported games](./games.html) for how game data, capabilities, and compatibility are isolated.

## Navigation and tools

ExileFoundry ships as a static multi-page site with a shared header across:

- **Build catalogue** (`builds.html?game=poe1` or `builds.html?game=poe2`, chosen from `index.html`) — browse verified builds, chips, and medals.
- **Build guides** (`build.html`) — inspect step plans, passive trees, inventory sheets, and measurements.
- **Filter builder** (`filter.html`) — generate, customise, and sync `.filter` files.
- **Loot simulator** (`filter-simulator.html`) — test drops and `Ctrl+V` clipboard items against the active filter.
- **Behaviour audit** (`filter-audit.html`) — inspect recorded drop-matching outcomes across builds.
- **Changelog** (`changelog.html`) — browse versioned release history.

## What ExileFoundry does not do

- **No accounts or cloud sync** — there is no login, database, or OAuth integration. Saving filters directly to your game folder uses the browser's File System Access API.
- **No runtime network calls** — economy tiers and base item registries are compiled at build time and committed; the browser never calls poe.ninja or Path of Exile APIs.
- **No general-purpose filter editor** — you can add custom rules on top of a locked preset or start from scratch, but ExileFoundry does not import and round-trip arbitrary external `.filter` files.
- **No ladder scraping or popularity claims** — builds are curated by hand and verified against the oracle rather than scraped from character ladders.
- **No monetisation or telemetry** — there are no ads, trackers, or analytics scripts.

## Next steps

- Learn how to use the catalogue, filter builder, and simulator in [Usage](./usage.html).
- Read how builds are measured and rated in [Methodology](./methodology.html).
- Explore the technical layout in [Architecture](./architecture.html).
