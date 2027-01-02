# Changelog

All notable changes to ExileFoundry. The same data powers the in-site changelog.

## 1.11.0 — 2027-01-02

Strict maps, poe.ninja market tiers and saved filter sync

- **Strict maps and economy-aware drop styling.** PoE 2 Maps filters now show T9+ waystones at Strict and T15+ at Uber for every rarity, while Strict Maps quiets Uncut Skill Gems below level 18. Both games show Orb of Transmutation, Orb of Augmentation and Regal Orb quietly at Strict and hide them at Uber; Elder's Exalted Orb and Tainted Chaos Orb always show in PoE 1. Gold uses a white 22px label and border with a transparent background, and requires 1000+ stacks from area/monster level 75 onward.
- **PoE 2 market tiers from poe.ninja.** The daily economy refresh now fetches Currency, Ritual, Abyss, Breach, Delirium and Expedition exchange data. Generated filters style Omens and Sagas, Abyss Gazes, Breach catalysts and Breachstones, Delirium liquids and Expedition flux and Logbook by market tier, using 45px, 38px and 32px emphasis levels with sounds, icons and beams reserved for valuable tiers.
- **Drop size hierarchy is clearer.** Ordinary gear, gems, rares, uniques and maps use a 32px base, with 38px intermediate styling and 45px top-tier labels for high-value currency, cards, fragments and Tier 16 maps; signature currency gains distinct accents and beams.
- **Saved filter state and folder sync.** Saved filters keep their exact filename and restore the same file after a reload, refresh existing folder files from their own stored snapshots without recreating deleted files, distinguish unsaved, missing and draft states in the persistent footer, and ask before deleting the active saved filter.
- **PoE 2 guide and clipboard fixes.** The Spirit Walker build filter now shows every sceptre, and unidentified rare armour paste blocks parse with zero-default defence values so pure Energy Shield rules match correctly.

## 1.10.0 — 2026-12-22

Read-only PoB character sheet and tier list eligibility

- **PoB character sheet.** Paste a Path of Building code for either game to inspect its passive tree, gems and gear in a compact, read-only sheet with switchable PoB loadouts starting at step 1, collapsible sidebar, local-only decoding, shareable links that keep the code in the URL fragment, and back-links to the source build guide and filter when the code was exported by ExileFoundry.
- **Tier list boards only rank eligible builds.** League start leaves out builds with a required unique and SSF leaves out trade-only builds, while Endgame still ranks every published guide; each board notes how many builds were excluded.
- **Tier list board selection survives a refresh.** Switching between League start, Endgame bossing and SSF updates the URL, so reloading or sharing the page keeps the same board.

## 1.9.0 — 2026-12-20

Three new PoE 2 guides, guide custom filters and filter builder polish

- **Three new PoE 2 guides join the catalogue.** Eviscerate Master at Arms, Gas Arrow Infiltrator and Oil Grenade Gemling Legionnaire arrive with authored checkpoints, gear, gems, flasks and cover art. Existing PoE 2 guides are refreshed with life and mana flasks at every step, dual-dagger Herald of Chayula links and support gems, corrected Eviscerate gear and exports, updated Essence Drain Lich 1.0 evidence, optional unique upgrades marked SSF-compatible, and glyph and icon fallbacks for missing gem artwork.
- **Guide pages surface custom filters and delete individual saved filters.** Each guide separates its default filter from live My rules and saved builds derived from that guide, with open, download and save-to-folder actions; custom filter variants keep stable isolated filenames and saved counts, and individual saved filters can be deleted from the build page.
- **Guide gameplay video cards rotate multiple clips.** Guide cards cycle through additional hotlinked YouTube gameplay videos with controls inside the card, stable height across slides and a fallback from placeholder thumbnails to local artwork.
- **Filter Builder adds a persistent status footer and clearer saved filters.** The footer shows the active filter name, filename, saved state, phase, strictness and custom-rule count with Reset, Save and Download actions. Saved-filter rows show phase, strictness, generated filename and the current configuration after reload; matching current folder files are listed once, and Update appears only while there are unsaved edits.
- **Custom rules and drop styling are more consistent across both games.** New Show rules inherit the active theme category colours, PoE 2 My rules support arbitrary styles and a base-defence selector, and My rules survive phase and strictness changes. Campaign-soft gear, Chaos/Exalted/Divine, essences, gems, abyss drops, Vaal Orbs and league drops receive clearer colours, sizes, icons and sounds, while PoE 2 waystones mirror PoE 1 map tiers and strictness rules.
- **PoE 2 artwork refreshes cleanly.** Bundled artwork URLs include the manifest pixel digest, so browser and CDN caches fetch updated artwork after a deploy.

## 1.8.0 — 2026-12-17

Per-build link previews, tier list coverage and Endgame ratings

- **Each build guide has its own static page with link-preview metadata.** Every PoE 1 and PoE 2 guide is emitted at `/build/<game>/<id>.html` with the build's title, summary and 1200x675 social card, so shared links unfurl the build instead of the generic site; legacy `build.html#build=<id>` links forward to the new page, and Cloudflare's extensionless redirects resolve to the same guide.
- **The tier list ranks every published build on every board.** League start, Endgame bossing and SSF each score every guide with the shared category weights and thresholds; role tags such as SSF and Bosskiller are shown on cards as reader hints, and the catalogue no longer carries separate META or Dad chips.
- **Catalogue medals now use the Endgame tier grade.** The medal and ratings table derive from the same weighted score as the Endgame tier board (45% boss damage, 25% tankiness, 20% clear, 10% cost), with the weighted score and tier badge shown alongside the editorial ratings; campaign leveling never affects it.
- **Djinn Minion Disciple of Varashta is updated from 1.0 evidence.** Maps and endgame checkpoints follow the Conquerors of Wraeclast profiles, the endgame gear and links move to rare Vile Robe and Sandsworn Sandals, and the Build Planner id map and PoB2 import notes stay aligned.
- **PoE 2 guides without a required unique show an SSF chip.** Catalogue chips now mark self-found-ready guides, and PoE 2 guide contents list Gems above the Passive Tree.

## 1.7.0 — 2026-12-17

Mobile pinch-to-zoom on both passive trees

- **Mobile players can pinch to zoom either passive tree.** PoE 1 and PoE 2 passive trees now zoom around the pinch midpoint when two fingers spread or pinch together, pan with two fingers, hand back to one-finger pan when a finger lifts, and keep pinches from pinning node tooltips. Desktop wheel zoom and drag are unchanged.

## 1.6.0 — 2026-12-17

PoE 2 filter refinements, Whirling Assault refresh and Discord cover art

- **PoE 2 filters keep Exalted Orb and disputed currencies visible.** Currency hides now apply only where the two reviews agreed: Strict hides Scroll of Wisdom, Orb of Transmutation, Orb of Augmentation and Lesser Jeweller's Orb; Uber adds Arcanist's Etcher, Artificer's Orb, Greater Orb of Augmentation, Greater Orb of Transmutation, Orb of Alchemy and Regal Orb. Exalted Orb and all conflicting currencies stay visible.
- **Magic Life and Mana flasks use magic styling.** PoE 2 filters now show them with blue magic text, border and background, keeping the Blue triangle minimap icon without an alert instead of the rare yellow equipment style.
- **Whirling Assault Martial Artist campaign links are refreshed.** Corrected support-gem links and fallbacks for Lv 6–22, including Rage I on Glacial Cascade and updated Frozen Locus, Herald of Ice, Storm Wave, Wave of Frost and Frost Bomb setups.
- **Discord build-feedback cards show guide cover art.** Each `#build-feedback` forum post now embeds the guide's own cover image instead of the generic site fallback, and existing posts can be restyled without losing reactions.
- **Batch evidence imports infer SSF or trade mode from filenames.** The evidence CLI shows the import context once and confirms it with a single prompt while explicit flags still override inference.

## 1.5.0 — 2026-12-16

Hotlinked YouTube thumbnails on gameplay video cards

- **Gameplay video cards show the creator's YouTube thumbnail.** All 22 PoE 2 and all 14 PoE 1 guide Introductions now hotlink the linked video's thumbnail from YouTube (`i.ytimg.com`), falling back from `maxresdefault.jpg` to `hqdefault.jpg` and then to the local generated key art. No YouTube player, script, tracking or cookie is embedded; this is the documented exception to the site's previous no-runtime-network rule, and the legal, privacy, architecture and licensing docs are updated accordingly.

## 1.4.0 — 2026-12-16

Gameplay videos, PoE 1 guide curation and build tool refinements

- **Build guides link out to creator gameplay videos.** Each guide Introduction can show an optional gameplay video card with local key art, creator, patch, duration, variant caveat and an outbound YouTube link. All 22 PoE 2 guides and all 14 PoE 1 guides carry video metadata; cards never embed a player or load YouTube thumbnails, keeping the site's zero runtime network calls.
- **The PoE 1 catalogue now contains 14 guides.** Eleven lower-adoption guides are removed from the authored seeds, compiled builds, cover art and filters.
- **Righteous Fire Chieftain is reworked for 3.30.** The Covens guide now runs Righteous Fire from Normal Lab with capped fire resistance, maximum fire resistance passives, life recovery and Enduring Cry, while Fire Trap covers single-target boss damage.
- **Find my build adds a fun-factor picker.** Players can pick what they enjoy from ten editorial fun ratings and receive a ranked match score; playstyles with a single candidate skip the extra step.
- **Inventory items show their armour base.** Item tooltips and compact slot markers identify armour, evasion, energy shield and hybrid base attributes on guides for both games.
- **PoE 1 filter gear follows the authored Inventory.** Highlighted weapon and armour bases derive from the guide's equipped snapshots instead of a shared slot default.
- **PoE 1 gem link bars follow the socket grid.** A 3-link or 5-link item no longer shows a stray link line toward an unlinked solo gem.
- **Passive tree progression is easier to follow.** Trees fit and animate to the current allocation, preview the next step's additions in green and refunded connections in red, list cumulative notables with hover tooltips and animated focus, and add fullscreen step navigation; PoE 1 jewel sockets show jewel artwork.
- **Upstream refresh workflows recover from transient HTTP failures.** CI retries temporary upstream failures with safe diagnostics while preserving last-known-good data.

## 1.3.0 — 2026-12-15

Build tier list and evidence-reworked PoE 2 guides

- **A shared build tier list page.** `tier-list.html?game=poe1` and `tier-list.html?game=poe2` rank published builds on League start, Endgame bossing and SSF boards from S+ to C, using shared eligibility tags, editorial-rating weights and thresholds. Each entry links to its guide, and the page has its own header navigation and search result.
- **Catalogue sorting separates creation from updates.** Both build catalogues now offer Created and Last updated sorts in either direction, using authored guide dates so re-verification does not count as an edit.
- **Eleven PoE 2 1.0 guides are reworked or corrected against evidence.** Poisonburst Arrow Pathfinder, Permafrost Bolt Witchhunter, Stormblast Bolts Tactician, Entangle Oracle, Shield Wall Warbringer, Djinn Minion Disciple of Varashta, Minion Army Infernalist, Whirling Assault Martial Artist and Lightning Spear Amazon are reconciled with owner-supplied profiles or pinned 1.0 data; Sunder Titan replaces Boneshatter Titan and Cyclone Master at Arms replaces Trinity Cyclone Master at Arms. Unknown facts stay marked UNVERIFIED and inferred progression is disclosed.
- **Campaign reward directions are corrected across the PoE 2 guides.** The +40 Spirit reward now points to The Blighted in Act 5's Blighted Crypt and the Gemcrust Skull, and removed Interlude passive-point directions are replaced with guidance to spend only the points available.
- **Offline evidence comparison is richer for guide authors.** The evidence CLI reports nearby-level comparisons within a configurable window, per-character linked groups, both weapon sets and ascendancy node classifications, and enriches legacy profile records in memory without rewriting them.
- **PoE 2 guide changelog entries stay unique.** The verifier rejects duplicate date and season rows, and each guide keeps one player-facing entry per league day instead of internal correction logs.
- **Development previews cancel superseded runs.** `dev-preview` now cancels an in-progress run when a newer event rebuilds the same current state from scratch.

## 1.2.0 — 2026-12-15

Twenty-two PoE 2 1.0 guides, shared build tools and cleaner filters

- **Seven new PoE 2 guides join the catalogue, taking it to 22.** Charged Slash Master of Arms, Infiltrator Traps, Orb of Storms Stormweaver, Ravenous Swarm Infernalist, Spark Stormweaver, Assassin Shroud and Herald of Chayula Acolyte of Chayula arrive with authored checkpoints, gear and cover art. Ice Shot Deadeye is updated from new evidence, Arc Stormweaver is reconciled with 1.0 evidence, and Essence Drain Lich and Minion Army Spirit Walker are reworked for 1.0 gem tiers and Spirit budgets. Every guide is checked against the pinned official 1.0 tree, RePoE 1.0.0.2.4 and PoB2 v0.26.0; unknown facts stay marked UNVERIFIED, and the owner-confirmed in-game 0 base Spirit reservation for Herald of Chayula is recorded separately from extracted data.
- **Build guides are shorter, more practical and easier to scan.** All 25 PoE 1 and 22 PoE 2 guides have concise summaries, trade-offs and checkpoint advice; Quick Start, main-skill switch cues, compact checkpoint priorities, act-scoped campaign rewards and passive-tree focus show the next decision directly in the guide.
- **Dual weapon sets are first-class in guides and exports.** Authored main/off-hand sets, skill activation sets and shared equipment are visible in the compact Roman-numeral inventory controls and exported to PoB2; PoE 1 alternate slots and socketed links are preserved.
- **PoB share codes and Build Planner files are generated on demand.** PoE 1 and PoE 2 guides no longer ship stored `.pob` blocks; exports carry legal per-step gem levels, quality, base implicits, attribute choices and weapon-set restrictions, with pinned PoB1/PoB2 importer validation.
- **Find My Build comes to both games.** The shared wizard recommends a catalogue build from playstyle preferences, explains the trade-off and links to the first checkpoint; recommendations stay catalogue-driven.
- **Filter Builder improvements.** The Wizard is now FilterBuilder, saved filters show clear selection badges, the simulator offers a sample filter on first visit, and build guides can write both a build-specific and recommended loot filter file.
- **PoE 2 1.0 filter rules follow the reviewed data.** Duelist and Shadow ascendancies, build families and trap families are authored for 1.0; minion presets hide talismans, skill-granting wands and non-minion sceptre rares; rare Omen Sceptres and sceptre clipboard captures are handled; gold and abyss desecration currency styling is refined.
- **Unified official artwork for both games.** PoE 1 and PoE 2 item bases, uniques, skill gems and support gems use the shared verified official-art pipeline with category-matched AI fallbacks for upstream omissions; the header uses official game logos.
- **One upstream synchronization pipeline.** The daily refresh now checks RePoE, GGG exports, PoB1, PoB2 and both poe.ninja economies in isolated source transactions, proves candidate upgrades where safe, labels review-gated movements and reports outcomes; a repository-scoped GitHub App publishes automation PRs. PoE 2 economy league resolution is automatic.
- **Cumulative development previews.** `dev-preview` now merges all eligible labelled PRs in ascending order with conflict reporting and validation before publication; legacy `/poe2-builds.html` and `/tests.html` URLs redirect to their current pages.

## 1.1.0 — 2026-12-12

Feedback moves to Discord, and a new tagline

- **Guide feedback moves to the community Discord.** Every verified PoE 1 guide
  and every published PoE 2 guide has one post in the `#build-feedback` forum
  channel, and the 👍/👎 reactions on that post are the counts the guide page
  shows. The daily `refresh-feedback` Action creates a missing post, seeds both
  reactions so members can click instead of hunting the emoji picker, and bakes
  the counts into `src/generated/<game>/feedback.json`. Voting needs a Discord
  account; the site still makes no network call, and no username or message text
  is published.
- **One bot token replaces the issue API.** The Action authenticates as a bot
  with `View Channels`, `Read Message History`, `Create Posts` and
  `Add Reactions`, reads one message per build, and subtracts its own seeded
  reaction. A missing token fails the run instead of freezing the counts behind
  a green check, and a partial thread listing aborts it before any post is
  created. The 26 old `guide-feedback` issues are deleted, not closed, so no
  zero-vote issue can be mistaken for a live vote booth.
- **Posts carry their game and can be restyled.** Titles read `[PoE 1]` or
  `[PoE 2]`, and a post takes the matching forum tag when the channel defines
  one. The manual run accepts `restyle`, which rewrites an existing post's title
  and body in place — reactions survive the edit — using `Manage Threads` and
  `Send Messages in Threads` on top of the four reading permissions.
- **The `#feedback` channel is now `#site-feedback`.** The rename separates site
  and filter reports from the per-guide posts in `#build-feedback`.
- **The community invite is new.** `DISCORD_URL`, the rendered docs header and
  the Community page carry `https://discord.gg/mDWsghJGBD`.
- **Votes are still feedback, not a ranking.** Catalogue order and editorial
  ratings are untouched, and each game reads only its own baked report.
- **One grammar for commands, filenames and generated data.** `npm run` names end
  in their game (`presets:build:poe1`, `gems:extract:poe2`) and shared commands
  stay neutral; every generator takes `--check`, and `npm test` runs
  `compile:check` so a stale committed preset, build or filter-build list fails
  CI instead of being quietly rewritten. Source modules are kebab-case,
  components PascalCase, and two tests keep the command list and the filenames
  honest.
- **The site carries a new tagline.** `SITE_TAGLINE` (header, footer, landing
  page), the documentation header, the README and the package description read
  "Verified guides. Data-driven filters."
- **No behaviour change.** Filter output, guide data, ratings and gates are
  untouched.

## 1.0.0 — 2026-12-11

The PoE 2 tree moves to the official 1.0.0 export

- **The PoE 2 passive tree is compiled from GGG's official export.**
  `tree:poe2:extract` reads the pinned `poe2-skilltree-export` `1.0.0`
  `data.json`, verifies its SHA-256 and emits the same geometry contract as
  before. The PoB2 tree pin is gone; PoB2 remains for the share codes and the
  gem-id fallback only.
- **All thirteen guides use the 1.0.0 tree.** Checkpoints, ascendancy awards and
  routes are re-authored against the 1.0 topology; gem and item facts stay on
  RePoE `0.5.5.10` until RePoE publishes 1.0 data.
- **PoB2 v0.25.0 share codes.** The committed `.build` codes are regenerated on
  the `1_0` tree with the tagged PoB2 release `v0.25.0` (`9a094f80`), and the
  pinned `Gems.lua` moves to the same tag.

## 0.96.0 — 2026-12-10

Points and ascendancy are a checked ledger

- **Points and ascendancy become a checked ledger.** `npm test` now runs
  `npm run verify:poe2`, which enforces the passive budget, the two-point
  ascendancy awards, the trial gates, node existence and connectivity from the
  ascendancy start. The PoE 1 compiler applies the same budget and lab checks to
  every seed, so a guide that overspends or lists one node per lab fails the
  build instead of shipping. It still proves nothing about damage, life or
  Spirit.
- **The PoE 2 campaign fits the legal budget.** Step checkpoints are now capped
  at `level - 1` plus the normal quest points, with weapon-set points in their
  own pool. The Djinn minion guide's level-24 campaign step sits inside its
  27-point budget (23 from levels, 4 from Act 1), and every other authored step
  passes the same check.
- **PoE 1 guides show two ascendancy points per lab.** `ascendancyOrder` lists
  the notable and its partner for each of the four labs, eight points at level
  100, with the level 33/55/68/75 gates. Two PoE 1 follow-ups stay open: the
  `flicker-strike-slayer` PoB code no longer matches its authored steps, and
  `righteous-fire-chieftain` still needs its bossing section re-signed.
- **The quest-point sources are committed data.** PoE 1 reads Book of Skill
  rewards from `src/presets/poe1/quest-rewards.yaml` — most one point,
  `An End to Hunger` two, `Web of Secrets` none, the `kill-all` bandit the 24th.
  PoE 2 reads `src/presets/poe2/quest-rewards.yaml`, where each
  `+2 Weapon Set Passive Skill Points` row is a Book of Specialisation: two
  normal points in the normal budget and two weapon-set points for weapon-set
  nodes, 24 of each across the campaign.
- **The entry page names the newest release.** A card under the two game gates
  reads the same compiled changelog data and shows the newest release's version,
  date and title, with an `All releases` link. It stacks below 620px with the
  title clamped to two lines, and keeps the gates as the only entries into the
  catalogues.
- **PoE 2 builds still wait on 1.0 tooling.** The guides keep their pinned 0.5.5
  data until Path of Building and GGG's `poe2-skilltree-export`
  (`https://github.com/grindinggear/poe2-skilltree-export`, pinned in
  `src/core/assets/official-tree/sources.ts`) are updated for 1.0. Moving the
  builds to 1.0 needs both refreshed first, so no PoE 2 numbers move in this
  release.

## 0.95.0 — 2026-12-08

Thirteen PoE 2 guides, socket-grid gems and the Forge Gate

- **PoE 2 reaches thirteen guides.** Twelve authored guides join the Oracle:
  Gemling Legionnaire Twister and Spark + Comet, Martial Artist Whirling
  Assault, Spirit Walker Twister, Deadeye Ice Shot, Pathfinder Poisonburst
  Arrow, Disciple of Varashta Djinn minions, Infernalist and Lich minion
  armies, Stormweaver Arc, Amazon Lightning Spear and Titan Boneshatter. Each
  carries leveling, maps and endgame roots with an authored tree, gear, charms,
  ratings and its own key art, and the Grim Pillars Oracle endgame moves to the
  0.5.5 mana-stacking crit variant. The guides stay authored and structurally
  checked by `npm run verify:poe2`; damage, life and Spirit are still
  unmeasured.
- **PoE 1 gems read as socket grids.** The flat gem table becomes one panel per
  worn item with the game's socket order, attribute-coloured rings and a gold
  bar only between gems in the same link, so a shield's solo gems no longer
  look linked to the gloves' trigger pair. Supports stay with the skill they
  follow, trigger pairs stay together, socket caps come from the base type, and
  at 390px the panels stack instead of squeezing into a table.
- **Guide sections get smaller and clearer.** Pantheon and Bandits merge into
  one decision block with major god, minor god and bandit cards, the other
  options as chips, the full catalogue behind a disclosure and one section nav
  entry instead of two. The ascendancy panel draws class art, marks the chosen
  notables and fits without a nested scrollbar; the graph always lights its
  start node, and the ascendancy state follows the selected checkpoint,
  including none before the first lab. PoE 1 tree controls no longer overlap on
  mobile.
- **PoE 1 guides wear GGG's item art.** Item, gem, flask, unique and gear icons
  resolve against the pinned RePoE export and are fetched from
  `web.poecdn.com` at build time, pinned by decoded-pixel SHA-256 and bundled
  into the deployment, with the existing neutral placeholder when a file is
  missing. PoE 2 art is out of scope, no live trade or third-party mirror is
  called, and `docs/licensing.md` records the source and the removal-on-request
  policy.
- **The entry page is the Forge Gate.** The root page is a cinematic hero with
  two art gates into the PoE 1 and PoE 2 catalogues, a three-point proof strip
  and a compact legal footer; the header keeps only the brand, Docs and
  Changelog.
- **Crawlable metadata and an accessibility baseline.** Every page has a
  keyword-bearing title and description, Open Graph tags, a canonical URL and
  JSON-LD; the sitemap grows from 6 to 17 URLs. 480px WebP catalogue thumbnails
  cut the `/builds.html` transfer from 4.05 MB to 0.82 MB with no visible
  change, and every page gains a skip link and landmark while guide tooltips
  become keyboard-focusable.
- **Both audit pages share one layout.** PoE 1's rotated heatmap becomes
  labelled responsive item cards with theme-matched text, background and border
  and lazy expansion; PoE 2 keeps its offline candidate outcomes and theme
  controls.
- **The simulator only sounds on a match.** A preview cue plays only when a
  `Show` rule matches the item, with a persisted 0–100% volume control; hidden
  and unmatched items stay inspectable without sound.
- **The builder asks less and explains more.** PoE 1 rule panels start compact:
  Add rule is explicit, Cancel discards an incomplete draft, and validation
  errors appear before a rule is added. PoE 2 filter controls now say that phase
  and strictness change visual emphasis only, that Gold thresholds are not
  active, and that unlisted drops stay visible.
- **Advice no longer unfreezes a build.** An independent read-only review of all
  25 PoE 1 guides produced 157 findings, and every fix that needs no new
  measurement is in. Step advice — goals, notes, crafting and watch text — is
  editorial now and no longer moves `seedHash`, so a prose edit keeps the frozen
  snapshots; the 25 seeds were re-stamped once with byte-identical mechanics,
  the Lv-38 checkpoints lost their `until-28` band, and all 25 still compile
  verified with their measurements carried.
- **Uncertainty stays explicit.** Unknown PoE 2 point legality, reward
  availability and trial timing remain recorded uncertainties instead of blanket
  rejections, and compiled progression evidence is persisted and required for
  production compilation. Pinned PoB PoE 2 gem metadata gives the new socket
  boards attribute colours, tags and tiers, with neutral fallbacks for unknown
  gems.
- **Preview delivery is derived, not staged.** `dev-preview` rebuilds the
  `preview` branch from `develop` plus at most one labelled PR for
  `preview.exilefoundry.app`, a second trigger cancels the first, and the
  preview header names the environment. The daily economy refresh now
  regenerates the PoE 2 pinned filters too.
- 1588 tests.

## 0.94.0 — 2026-12-02

The site is ExileFoundry at exilefoundry.app.

- **The project is ExileFoundry.** The site, package, documentation and every
  newly generated filter carry the new name and the project tagline, with a new
  icon, favicon set and Open Graph image in `public/brand/`. No build, rating or
  gate changed.
- **Production serves the root of its own domain.** The site is built at base
  `/` for `https://exilefoundry.app`, so pages request `/assets/...` instead of
  the `/buildpath/assets/...` paths that 404ed on the custom domain. Requests
  to the old `lordgreg.github.io/buildpath/` project URLs redirect to the new
  origin, and the inline forward from `index.html#<state>` to
  `filter.html#<state>` is unchanged.
- **Documentation is a site of its own.** `docs/site/manifest.json` compiles 20
  pages into `/docs/` with a sidebar, a previous/next pager, canonical URLs and
  link tests, and the README is reduced to a landing page whose workflow badges
  are GitHub's own.
- **One header, one footer, one set of metadata.** Every page shares the
  rebranded header and footer plus page titles, descriptions and Open Graph
  tags; production adds a canonical link per page, `sitemap.xml` and
  `robots.txt`.
- **Old names still read.** New filters are written as `exilefoundry-*` and
  `exilefoundry2-*` with an `ExileFoundry` header, while
  `buildpath-*`/`filterpath-*` files, their headers, the old storage keys and
  folder write locks are still recognised and migrated. PoE 1 URL hashes, both
  share-code types and emitted rule bytes for fixed inputs are unchanged apart
  from the brand line.
- **A development build cannot pass for production.** `DEPLOY_ENV` selects the
  artifact: GitHub Pages builds production with canonical links and a sitemap,
  and the documented Cloudflare Pages development build carries
  `noindex, nofollow` on every page, a `Disallow: /` robots file and a banner
  naming the short commit.
- **No new game support.** PoE 1 guides and filters are unchanged, and PoE 2
  filter work remains an explicitly gated local beta candidate that the public
  site does not enable; verified PoE 2 guides stay gated on the PoB2
  feasibility check.
- 1253 tests.

## 0.93.3 — 2026-12-01

Caster filters stop offering minion wands.

- **A minion wand is no longer a caster drop.** The caster family targeted every
  wand, so a rare Calling Wand with a minion implicit and minion mods was
  highlighted for the Repulsion Hierophant, and for every other caster build.
  The filter cannot read the rolled mods, so the three minion wand bases —
  Calling, Convening and Convoking Wand — are now excluded from the caster
  family. The minion family still targets them by tag.
- **The rest of the filter is unchanged.** Other caster wands still show, the
  Repulsion Hierophant's measured numbers, tree and PoB code do not move, and
  the calibration and no-flask reports stay green.
- **The goldens moved with the preset version.** The family exclusion changes
  the preset hash, so the pinned golden filters carry the new header, and the
  audit report now hides the minion wand for caster families and ascendancies.
- 983 tests.

## 0.93.2 — 2026-12-01

The Repulsion Hierophant gets legal gems and its wand-and-Heavy-Belt filter.

- **The Repulsion Hierophant is legal at every checkpoint.** The build reported
  unmet gem attributes on seven of the eight checkpoints, 21 in total; it now
  reports none. Pinnacle chaos resistance stays at 75% with all flasks off, and
  the tree trades the mace and Storm Weaver branches for Dynamo and Arcane
  Potency. The PoB gate is described as the selected Max Duration Explode skill
  part, so sustained damage is explicitly unmeasured.
- **The guide wears the bases the filter highlights.** The `spell-crit-totem`
  profile used Opal and Void Sceptres from level 38 and inherited the budget's
  Chain Belt, so the derived filter targeted the whole Sceptre/Wand and Belt
  classes. The build now measures an Imbued Wand at the self-found tiers and a
  Prophecy Wand on trade, and a Heavy Belt at every budget. The plan swap is
  retargeted to the wand path so the final 112-node tree is unchanged.
- **Junk bases no longer appear.** The weapon slot carries `Wand` only and the
  belt slot carries the `Heavy Belt` base only. A rare Grinning Fetish sceptre
  and a rare Studded Belt at level 37-39, the two drops that prompted the fix,
  are hidden at every leveling strictness; a rare Heavy Belt and a rare wand
  still show.
- **The whole route measures higher.** Red maps are 136,040 DPS (was 119,758)
  and pinnacle 369,703 (was 324,651); pinnacle life, effective life and
  physical max hit are 5,493 / 42,506 / 11,513. The gear-base swap itself does
  not move a measured number. All eight gates still pass and no gate threshold
  moved.
- **Repulsion is the first benchmarked build.** The offline PoB benchmark
  fixtures, progression matrix and the meta-build review contract are committed,
  so the next routing change can be compared against a reproducible baseline.
- **Nothing was lowered to pass.** Calibration is green at 150 must-pass, 10
  must-fail and 1 ablation probe; the no-flask report lists 11 steps below their
  floors, down from 13 because the Repulsion pinnacle chaos is now capped
  without flasks. One paste changed: Repulsion Hierophant.
- 983 tests.

## 0.93.1 — 2026-11-30

The Repulsion Hierophant wears Templar armour.

- **The Repulsion Hierophant was measured in the wrong armour.** The
  `spell-crit-totem` profile named the wand and spirit shield but left the
  helmet, body, gloves and boots to the shared caster template: Vaal Regalia,
  Hubris Circlet, Sorcerer Gloves and Sorcerer Boots. The profile now names
  strength/intelligence hybrid bases tiered to each checkpoint: Soldier Helmet,
  Chainmail Tunic, Chain Gloves and Chain Boots at level 12; Great Helmet, Full
  Ringmail, Ringmail Gloves and Mesh Boots by 28; Prophet Crown, Saint's
  Hauberk, Crusader Gloves and Crusader Boots at 68; Divine Crown, Sacred
  Chainmail, Paladin Gloves and Paladin Boots on trade. The wand and spirit
  shield are unchanged.
- **The filter follows the measured gear.** Build filters are derived from what
  the gates measured, so all four armour slots now carry `str_int_armour`
  instead of `int_armour`: the download highlights armour and energy-shield
  bases and no longer hides them behind ES-only ones. The maps-red advice now
  asks for armour and energy shield rather than energy shield alone.
- **Numbers moved only where the armour did.** Damage is unchanged apart from
  two small steps: leveling-38-68 6,092 to 6,063 and white maps 22,590 to
  22,279. Red maps measure 10,242 physical max hit at 36,586 effective life
  (was 9,909 at 33,980) and pinnacle 11,078 at 40,718 (was 10,616 at 37,088),
  which adds the Hardcore chip. The early acts lose the larger ES pool: level
  12 effective life 638 to 332 and the level-28 checkpoint 1,434 to 1,055. All
  eight checkpoints still pass.
- **One unrelated code refresh.** The full verification also rewrote the
  Righteous Fire code, whose embedded leveling notes still described dexterity
  suffixes on the trade belt that the guide dropped in 0.93.0; gear, tree, gems
  and measured numbers are identical and the paste is refreshed.
- **Nothing was lowered to pass.** No gate threshold, profile or checkpoint
  moved. Calibration is green at 150 must-pass, 10 must-fail and 1 ablation
  probe, the no-flask report lists the same 13 steps below their floors, 25 of
  25 published codes load, and two pastes changed: Repulsion Hierophant and
  Righteous Fire.
- 981 tests.

## 0.93.0 — 2026-11-30

Seven guides now equip every gem they list.

- **Seven guides are legal at every checkpoint.** Righteous Fire, Meta Cyclone
  of Tumult, Lightning Arrow, Ice Shot, Ice Nova, Winter Orb and Smite of Divine
  Judgement now report zero unmet gem attributes. Attribute suffixes on the
  trade and self-found tiers pay for the gems the builds run, campaign utility
  gems are capped at the level the character can hold, and none of these seven
  seeds tolerates an entry any more.
- **A legal Immortal Call keeps physical max hit above 4,000.** The gem returns
  at white maps as level 2 on the bow builds and level 3 on the cold casters,
  and it holds the physical burst floor: Lightning Arrow 5,299 max hit, Ice Shot
  4,842, Ice Nova 8,371 at 23,524 effective life, and Winter Orb 8,052 at
  23,279. The gem is one the character can equip, so the layer is real rather
  than a tolerated link.
- **Campaign damage fell where gems are now capped.** Capping a link at the
  level the attributes allow costs damage at white maps: Lightning Arrow 31,056
  to 24,988, Ice Shot 39,320 to 35,714, Ice Nova 40,525 to 37,099 and Winter Orb
  29,350 to 26,174. Red maps and pinnacle are preserved on Lightning Arrow and
  Ice Shot, where the full links are affordable.
- **Smite gained accuracy, not legality.** Smite of Divine Judgement measures
  18,931 to 22,026 at red maps, and no support becoming legal paid for it: PoB
  was already calculating the unmet gem. The red-map body carries 25 dexterity,
  the only XML difference, and that suffix lifts accuracy against the configured
  enemy evasion.
- **The attribute register shrank from 22 builds and 109 entries to 15 and
  60.** Ten of the 25 published builds now report zero shortfalls: the three
  that already did, plus the seven cleared here. A listed gem that stops being
  short still fails the run, so the register can only shrink. Righteous Fire was
  re-signed at its unchanged 212,000 pinnacle and 122,106 red-map damage, and
  the Lightning Arrow summary stands.
- **Repulsion single target is authored now, not inherited.** The legacy 9 is
  removed and the build publishes an estimated 8: the gate's proven 324,651 per
  totem models 1,298,604 across four totems, priced against the 294,645
  per-totem Arc Totem comparator, with totem uptime left unmeasured.
- **Guides level with a skill the character has.** Lightning Arrow opens with
  Split Arrow for levels 1 to 11, Essence Drain gets the Freezing Pulse bridge,
  and the Winter Orb trigger starts at 28, matching the gem's own requirement.
- **Catalogue chips follow the published ratings.** Tanky appears only at
  tankiness 8 or higher and Fast clear only at clear 9 or higher, so Ice Shot
  and Lightning Arrow, both rated 8 for clear, no longer carry a Fast clear
  chip. The family or mechanic still chooses the wording.
- **Rating evidence cites a measured fact.** 100 of the 125 rating axes bind to
  scalar gate facts; the 25 cost axes stay unbound because the only cost
  reference is a uniques array, which the compiler rejects. The guide signer
  also stops appending a blank line to a seed on every re-sign.
- **Nothing was lowered to pass.** No gate threshold, gate profile or checkpoint
  moved. 176 of 176 checkpoint payloads pass, calibration is green at 150
  must-pass, 10 must-fail and 1 probe, the no-flask report still lists the same
  13 steps below their floors, and 25 of 25 published codes load from eleven new
  pastes across two passes, with nine links changed from `v0.92.0`.
- 25 campaign scores remain estimates, mostly 5 to 7, and no 9 or 10 is signed.
  The 94/94 artifact check predates the final re-measure, so the browser check
  of the final artifact is still pending.
- 981 tests.

## 0.92.0 — 2026-11-30

Every rating now shows what it is based on.

- **Campaign leveling is a published rating.** A fifth 1–10 axis rates the whole
  Acts 1–10 route a guide recommends, not the endgame build viewed at low level.
  All 25 builds publish it. Ice Nova, Ice Shot, Lightning Arrow and Winter Orb
  were withheld in the first pass and now publish an explicit 5 after the legal
  mana and attribute correction. It never enters the medal.
- **Every score says how it was reached.** Each axis publishes a record with its
  status, confidence, rationale, evidence, limitations and sign-off, and the
  build page labels a score an estimate where no gameplay evidence exists. That
  is every score today: 124 records are `ESTIMATED`, 1 is `UNMEASURED`, and none
  is `REVIEWED`, `VERIFIED` or signed. No 9 or 10 is claimed as reviewed;
  Repulsion single target keeps its legacy 9 visible as `UNMEASURED` and carries
  no Boss killer chip.
- **Twenty-five builds were re-scored against one revision.** 41 of the 100
  endgame values moved and 12 medals followed, and the catalogue moved from
  `7d7236f9ce0c` to `40c675dfd7dd87cc`. The old scores were argued from gate
  margins and other builds' DPS, which the policy forbids: five seeds said so in
  their rating comments, and each comment now states its own dimension's
  evidence instead. The catalogue no longer carries an `S+`.
- **The legal mana and attribute pass is integrated.** Every published
  checkpoint now has a positive unreserved mana pool, and 11 builds were
  re-measured. The fixes have visible costs: Ice Nova and Winter Orb lost
  Determination (pinnacle EHP -9%), Ice Shot caps Precision (white-map DPS
  47,974 to 39,320), and Lightning Arrow drops Grace at red maps and pinnacle
  (EHP 28,251 to 24,815 and 41,636 to 36,803). No gate threshold moved.
- **Post-review corrections.** Poison Animate Weapon single target is 7, Smite
  of Divine Judgement 6 and Winter Orb tankiness 5, each argued from the
  measurement behind it and its limitations. Tolerated gem entries stay
  documented rather than waived: Righteous Fire's Swift Affliction and
  Malevolence, Meta Cyclone's seven intelligence gems, and 40, 30, 26 and 30
  entries on Lightning Arrow, Ice Shot, Ice Nova and Winter Orb, plus Smite's
  Multistrike. The burn-down is tracked as a separate fix, not part of this
  release.
- **Boneshatter Juggernaut: map clear 6, estimated.** Short melee range,
  repeated pack engagement and a single-target pulse with a shockwave cap
  ordinary mapping, and the Pulverise/Melee Splash swap the old note credited
  was never measured. It publishes 8/8/6/8 with campaign 6, so its medal falls
  from `S+` to `A`.
- **Gates and the medal formula are unchanged.** No gate threshold, gate profile
  or checkpoint moved, and the medal still derives from the four endgame axes
  alone. Validation agrees: 176 of 176 checkpoint payloads pass and 25 of 25
  published codes load, with no PoB code or paste regenerated, so existing links
  stay valid.
- The rules live in `docs/RATINGS.md`, with the first-pass audit in
  `docs/RATINGS-AUDIT.md`; `docs/BUILD-REVIEW.md` and the reviewer reference
  restate them for review work.
- 974 tests.

## 0.91.5 — 2026-11-30

Every summoner is measured on jewels that exist.

- **The shared budget handed jewels a weapon roll.** `minion-damage` (70% at
  trade) and `minion-attack-speed` (18%) were applied to jewel affixes, but a
  Ghastly Eye Jewel caps at 16% and 5%. Seven summoner guides were measured on
  items no player can own, and the error was large: ranged animate weapons
  565,061 to 207,878 pinnacle damage, skeletons 419,191 to 226,699, raging
  spirits 207,643 to 164,125, animate weapon 48,354 to 23,305, absolution
  59,216 to 42,741, stone golems 40,244 to 14,145, spectres 30,129 to 12,969.
  The budget now uses jewel-scoped affixes, and every guide was re-measured.
- **Four guides were repaired, not waived.** Spectres and golems get a third
  self-found jewel socket and a rare wand carrying +1 to minion gems and minion
  damage; ranged animate weapons keep fire, cold, lightning and chaos capped on
  legal rings and shield; raging spirits trade Minion Life for Added Fire
  Damage, because the spirits expire on a timer anyway. No gate threshold moved,
  and calibration is green at 150 must-pass and ten must-fail observations.
- **Feeding Frenzy was measuring as nothing.** Its damage is gated behind PoB's
  "Is Feeding Frenzy active?" condition, which the gate never set, so a link
  that carried the support measured exactly the same as one without it. The gate
  now enables the condition whenever the support is linked, which is what
  sustained combat means.
- **New guide: Skeletons of Mages Necromancer.** Ranged mage skeletons with a
  Bone Offering block shell: 131,937 pinnacle damage, 6,405 life, 57,522
  effective life pool, chaos capped at 75%, and all seven checkpoints clear the
  Standard profile. It also passes every step with all flasks disabled.
- This release re-baselines numbers on seven published guides and adds one. If
  you were comparing your build against a summoner guide from before today, the
  old figure included jewel rolls the game does not allow.
- 867 tests.

## 0.91.4 — 2026-11-29

The index matches the committed seeds.

- **The catalogue index is the compiler output for the committed seeds.** Two
  parallel runs in one checkout had written index entries for a guide that is
  not in the repository, and 0.91.3 shipped an index that also missed this
  build's re-measured damage figures, so the deploy check found src/generated
  dirty after a compile and refused to publish.
- The index is rebuilt in a clean worktree from the twenty-four committed seeds
  and proves the deploy condition: builds:build leaves src/generated unchanged
  and all 864 tests pass. No guide content changed.
- 864 tests.

## 0.91.3 — 2026-11-29

The Gladiator publishes as verified again.

- **A moved fact invalidates the sign-off.** Re-measuring the Crushing Fist
  Gladiator after the implicit fix changed the numbers its signed summary
  declares, so the compiler dropped the sign-off and published the guide as a
  draft. The summary is re-signed and the build is verified again.
- No number changed in this release: red maps still measure 122,834 damage and
  pinnacle 194,043. The release notes now say that re-signing is part of the
  recipe whenever a measured value moves, because a stale sign-off is silent -
  the verify line still prints "verified" while the published status becomes
  draft.
- 864 tests.

## 0.91.2 — 2026-11-29

The Gladiator wears its own eldritch implicits.

- **A new gear profile must name its implicits.** The eldritch lookup falls back
  to the caster set when a profile has no entry, so the Crushing Fist Gladiator
  wore "Minions have (23-25)% increased maximum Life" on its helmet and "Minions
  deal (23-25)% increased Damage" on its gloves - two wasted implicit slots on a
  one-handed physical slam. It now wears the physical melee set: global physical
  damage, Determination aura effect, attack damage, attack speed, physical life
  leech and elemental ailment avoidance.
- **The measured numbers move with it.** Red maps measure 122,834 damage and
  13,129 physical max hit, pinnacle 194,043 damage with 75,106 effective life and
  15,713 max hit. No gate changed and the guide text is regenerated from the new
  numbers.
- 864 tests.

## 0.91.1 — 2026-11-29

A green release check.

- **The skill's acceptance tests no longer pin the build corpus.** Three tests
  asserted twenty-three builds, so adding the Crushing Fist Gladiator turned the
  Validate skill workflow red on the 0.91.0 release commit. The count now comes
  from the compiled build directory, the calibration defaults are rewritten
  against the 24-build corpus with unchanged thresholds, and the skill's run
  directory is ignored rather than tracked.
- No guide changed: the build data, the gate reports, the pastes and the page
  output are identical to 0.91.0. This release exists so the latest tag carries
  a green check.
- 864 tests.

## 0.91.0 — 2026-11-29

Retaliation: the Crushing Fist Gladiator.

- **A tank that hits back.** Crushing Fist Gladiator is the first guide built on
  the 3.30 retaliation skills, which cannot be used until you block a hit.
  Determined Survivor turns any shield into fifty percent block, More Than Skill
  makes the roll lucky, and Crushing Fist - 2193% damage effectiveness at gem
  level twenty - is the payoff. Every checkpoint clears the Standard floors with
  no required unique: 108,291 damage at red maps, 169,788 at pinnacle, 6,418 life
  and 14,573 physical max hit.
- **Flat reflect was rejected, with the numbers.** The reflect uniques cap at 15
  to 300 damage per hit, and Reckoning, Vengeance and Riposte are gone from the
  3.30 gem data. The guide records both findings instead of building around a
  mechanic that no longer scales.
- **Every step says which way to spend its points.** A step rarely adds one
  connected path - measured on the committed checkpoints, each transition grows
  two to twelve limbs - so the compile derives each limb, its notable and the
  order to take them, and the page draws one badge on the entry node plus a
  ranked list under the tree. The order is derived, not authored: a keystone
  first, then the seed's tree targets, then the fewest points, then the smallest
  limb. Loose points that reach nothing are named in one muted line rather than
  given a rank.
- **The Gladiator ascendancy graph is on the site.** Its four labs, three block
  passives and eight notables are read from the 3.30 tree, so the circle matches
  the class the guide plays.
- **The melee Tanky chip no longer claims Juggernaut.** The note said "Armour,
  endurance charges and Juggernaut defences" on every melee guide; it now
  describes the tank the build actually has.
- 864 tests.

## 0.90.0 — 2026-11-29

One tree per step.

- **The step page draws one tree.** A checkpoint that bounded repair touched no
  longer shows a second thumbnail next to the measured tree, so the guide draws
  only the tree the gate measured. The record is unchanged: `repair.nodeDelta`,
  `repair.evals`, `repair.status` and the seed tree stay in the build JSON, and
  this changelog is where the removal is explained.
- The repair bound still rejects a build that moves too far, so R12 now covers
  the record in the data rather than a second tree on the page.
- **The Crit Totems minmax step measures more than the step before it.** Its
  utility link carried Empower, which lifted Clarity a level and so its
  reservation; Arcane Cloak turns mana spent into lightning damage, so the old
  minmax measured 314,075 against pinnacle's 324,651. With the link back to
  Decoy Totem, Multiple Totems and Clarity the step measures 326,644 damage and
  37,932 effective life. The helmet carries More Duration instead of the dead
  Efficacy socket at every step, and Soul Mantle is described as the seventh
  link it is.
- 850 tests.

## 0.89.1 — 2026-11-29

High-value unique bases stay in the filter.

- **One unprintable name no longer costs a rule.** The base registry carries Maelström Staff, which the game spells that way; when the economy snapshot rated it a top-tier base, the high-value unique rule could not be written as ASCII and the whole block was left out. Only that base is left out now, and every other high-value base keeps its rule.
- The same guard covers the currency, divination and map fragment tiers.
- 850 tests.

## 0.89.0 — 2026-11-29

High-contrast Divine and Mirror labels.

- **Mirror of Kalandra is white on deep pink.** The hot-pink border keeps the pink identity without the dark text; the pink star and beam stay.
- **Divine Orb is near-black on bright gold.** It gets its own style kind, dark text and border, a yellow beam and the Divine voice line, so it reads as the second most important drop.
- **Tier 1 is readable again.** The shared tier-1 fill drops from mid gold to dark gold, raising contrast from 2.54:1 to 7.22:1 in the Rarity theme; the other themes get a darker mix of their own gold.
- 842 tests.

## 0.88.0 — 2026-11-29

Eldritch currency and louder tier 16 maps.

- **Eldritch Embers and Ichors always show.** Every grade, at every strictness, with an orange diamond for embers and a cyan diamond for ichors. No alert; the economy tier no longer hides them.
- **Tier 16 maps stand out.** The label was already at the game's 45 maximum, so the map now uses a red star instead of a red moon, and rare tier 16 maps get a red beam. Tier 11-15 keep the red moon and the smaller label.
- **Nightmare Maps show at Strict and Uber.** They have no MapTier, so the graded bands could not match them and the cutoff hid them; an explicit base rule now gives them the tier 16 treatment.
- 838 tests.

## 0.87.1 — 2026-11-29

Every rare jewel base shows.

- **Off-attribute rare jewels no longer disappear.** A rare Viridian Jewel was hidden in a caster build because the jewel slot only targeted Cobalt Jewels. Every rare jewel base now shows at every strictness, since the universal mods are not tied to one base colour.
- **Label size follows item level.** Rare jewels at ilvl 86+ keep the larger label, 75-85 use the normal size, and lower item levels use the quiet size. Magic and normal jewels keep their existing floors and the build's attribute base.
- 832 tests.

## 0.87.0 — 2026-11-29

Storm Burst of Repulsion follows the source progression.

- **The Crit Totems guide levels like the source.** Rolling Magma and Holy Flame Totem start the campaign, Firestorm bridges 28 to 31, base Storm Burst goes on Spell Totem at 31, and the transfigured gem takes over after the campaign.
- **A league-start gate profile.** The campaign damage floors follow the source's own loadout (225 at 28, 5,500 at 68); the defensive gates are unchanged and the page labels the profile.
- **The 28–38 step is measured against its own loadout.** The source's four-link base Storm Burst measures 236 DPS, so the floor moved from 350 to 225 rather than the step being pushed onto a skill the source does not use.
- **Guide text matches the measured loadout.** "Both totems" claims are gone, damage is labelled per totem, the Shaper shield lists a rare fallback, and the endgame minmax step is described from the ladder loadouts.
- **The Dad variant is retired.** The low-APM Storm Burst of Repulsion seed is removed; the META crit build is the only Storm Burst guide.
- 830 tests.

## 0.86.0 — 2026-11-29

Two more META ladder guides.

- **Ranged Animate Weapons Necromancer.** Absolution leveling, Bone Offering, spectres and the transfigured bow swap; The Covenant and Darkness Enthroned are the trade shell, with Ashes of the Stars at pinnacle.
- **Cyclone of Tumult Slayer.** Staff crit Cyclone with Unwavering Stance, Versatile Combatant and The Stampede; Mageblood and Headhunter stay optional min-max items.
- **META tooling grows.** Trade budget overrides, pinnacle-only uniques, modeled spectres and explicit transfigured-gem variants are now shared by all three META seeds.
- 833 tests.

## 0.85.0 — 2026-11-29

META Storm Burst of Repulsion totems.

- **First META trade guide.** Storm Burst of Repulsion Crit Totems mirrors the Covens ladder: trade budget at red maps and pinnacle, a META chip and no SSF claim.
- **Pinnacle uniques.** Ashes of the Stars and Anathema are measured only at pinnacle; red maps use rares.
- **Canonical Shaper shield.** The Titanium Spirit Shield carries the fourth totem, block and spell block.
- **Transfigured gems measure correctly.** The PoB oracle now takes an explicit variant and skill part, so Storm Burst of Repulsion is measured as the transfigured skill.
- 827 tests.

## 0.84.1 — 2026-11-28

Spoken alert labels that actually play.

- **The legend's say button now plays a clip.** BuildPath's own synthetic labels ship with the site instead of relying on browser speech, which is silent on Linux Chrome without speech-dispatcher and has no guaranteed voice.
- **Loot clicks can speak.** A new voice toggle speaks the alert label after the cue; the cue stays the primary sound.
- **The labels are original.** Generated with Piper and the public-domain John voice, not game audio or GGG voice work.
- 823 tests.

## 0.84.0 — 2026-11-28

Original alert previews in the loot simulator.

- **The simulator plays BuildPath's own cues.** Every numeric alert and every named alert has a short oscillator motif; no game audio is copied, stored or redistributed, and clicking a label stops the previous cue.
- **The legend explains the sound scheme.** It shows each category's minimap glyph, condition and alert, plays the cue on click and can speak the alert name with the browser's voice.
- **Exalted and Chaos use numeric alerts.** Only Mirror and Divine keep a voice line; Exalted plays alert 7 and Chaos alert 8, so neither reuses the id FilterBlade uses for Divine.
- 820 tests.

## 0.83.0 — 2026-11-28

Drop styles across the filter.

- **Every drop category has a marker, sound and background.** Weapons, armour, jewellery, flasks, gems, currency, maps, uniques, quests, veiled items and league drops use the approved category icons, colours and alert sounds.
- **Exceptional drops get a larger tooltip.** 6-links, top currency, T16+ maps, high-tier cluster jewels, high-quality flasks and gems, high-ilvl build drops and pinnacle-tier uniques stand out.
- **Map tiers follow the map colour.** White maps use a white border, yellow maps yellow, red maps red, and T16+ adds a dark red background.
- **Every theme gets the same contrast.** The new backgrounds are computed from each theme's palette; Muted still strips icons and sounds.
- 813 tests.

## 0.82.5 — 2026-11-28

Soft jewel coverage.

- **Soft filters show every abyss family eye.** The soft filter now shows all four family eyes; strict and uber keep only the build's own eye. Cluster jewels are unchanged.
- 813 tests.

## 0.82.4 — 2026-11-28

Contents active state.

- **The active Contents entry is white, not bold.** The scrollspy still marks the section you are reading, but the highlight is a plain colour change instead of a heavier gold label.
- 812 tests.

## 0.82.3 — 2026-11-28

Guide navigation and Boneshatter mana.

- **Selecting a step no longer scrolls the guide.** The step picker updates the page in place; it does not jump back to the picker block.
- **Contents follows the page.** The section you are reading is highlighted in the sticky menu, from Introduction through Changelog.
- **Boneshatter drops the leveling mana flask.** The 28-38 Sunder step runs Mana Leech instead of Faster Attacks, and the 39-68 step relies on the Karui Chopper's mana leech. The stale “mana flask until the axe” text is gone.
- 812 tests.

## 0.82.2 — 2026-11-28

Boneshatter leveling and gate gear.

- **Boneshatter opens on Ground Slam.** Ground Slam and Ruthless carry acts 1-2, Sunder follows at 12, and Boneshatter stays at 39.
- **Herald of Ash covers the pre-Brutality stretch.** The 28-38 Sunder step runs Ash with Determination; Herald of Purity returns at 39 when Brutality replaces Added Fire.
- **CWDT carries Immortal Call only.** The 38 mana pool is 67 and the old Immortal Call plus Vulnerability trigger cost 109, so Vulnerability is self-cast.
- **Gate gear is now equippable.** The 28 and 38 checkpoints use level-28 bases, the 68 step uses a level-58 Karui Chopper, and the axe carries the Dexterity roll it needs.
- 812 tests.

## 0.82.1 — 2026-11-28

Guide menu polish.

- **The step picker no longer shows pass/fail.** The gate report carries the measurement status; the menu is navigation only.
- **The sticky menu clears the site header.** It now starts below the header and scrolls internally on short screens, so the first steps are not cut off.
- **Only the active sub-step is highlighted.** A root row is a group label, not a second selected item, so the root and child no longer overlap visually.
- **The catalogue no longer repeats the guide link.** Clicking the build title opens the guide; the card keeps only the filter action.
- 810 tests.

## 0.82.0 — 2026-11-28

Guide restructure, site search and one full-journey PoB code.

- **The guide page has an Introduction and a Guide.** Summary, pros and cons, ratings and the prose overview sit under Introduction; the root-first step picker, gate report and per-step sections sit under Guide. Contents lists only Introduction, Guide, the per-step anchors, Path of Building, Filter and Changelog.
- **One full PoB code per build.** Every measured step is its own tree, item set and skill set, and the notes carry the introduction and each step's changes. PoB opens on the red-map step; the gate report remains the source of per-step numbers. One pobb.in paste per build replaces the per-step pastes.
- **Step grades are gone.** The S-D play-feel badge was an error and is removed from the data, the seeds, the page and the docs.
- **Root-first step picker.** Pick Leveling, Maps or Endgame, then a sub-step. The same compact picker sits in the sticky menu above Contents.
- **Gate report and changelog collapse.** The gate summary shows damage, life, ascendancy and any failure count; the full table opens on demand. Changelog entries are one line per big change.
- **The guide header shows the catalogue tags and measured damage.** SSF, season, playstyle, Hardcore and the other chips sit under the title, with red-map and pinnacle DPS. The verified badge and the checkpoint count are internal and no longer rendered.
- **Pinnacle DPS now appears.** The catalogue card looked up the step id `pinnacle`, but migrated seeds use `endgame-pinnacle` with band `pinnacle`; the band-aware lookup fixes the missing number.
- **Site search.** Ctrl/Cmd+K opens search over build titles, classes, ascendancies, main skills, tags and site pages such as Changelog and Filter.
- **Shorter pros and cons.** Every build now uses four or five short phrases instead of sentence-length entries, and the changelog notes are capped at one line.
- **No URL fallbacks.** Old section anchors and step-id aliases are removed; `step=` must name a real step. Unknown ids fall back to the first measured step.
- 810 tests.

## 0.81.0 — 2026-11-27

Boneshatter review fixes and a no-flask validation.

- **The 28-38 step is the Sunder measurement.** Brutality is already usable at 38, but the guide swaps to Boneshatter at 39 because the 38 checkpoint is what the gate measures. A better two-handed axe is an upgrade, not a gate. The level-38 setup keeps Herald of Purity and the mana flask pays for it; the old "wait for mana leech" instruction is gone.
- **Labs are named correctly.** Unflinching is the normal lab, Unbreakable the cruel lab, then Undeniable and Unrelenting. The guide, the step plan and the ascendancy comment agree.
- **A step can have its own plan.** When two steps share a checkpoint band, a step-id key in `step-plans.yaml` wins over the band. The Lv 13-28 and Lv 29-38 Sunder steps no longer inherit each other's advice, and the Lv 29-38 plan stops recommending a self-cast curse that is on CWDT by then.
- **No-flask validation.** `npm run builds:no-flasks` replays the committed trees with all flasks disabled and writes a separate report. The standard gate report still uses the listed flasks active, and the page now says so. Boneshatter Juggernaut clears all seven no-flask steps. The report also records 8 steps in other builds below floor without flasks (mostly pinnacle chaos resistance); it is a validation, not a second gate.
- **Review brief.** `docs/BUILD-REVIEW.md` collects the review protocol, the artifact map and the measurement config, and the contributor guide points at it.
- The stale pinnacle comment is gone; the page keeps reading the committed gate values.
- 807 tests.

## 0.80.0 — 2026-11-27

A level-38 step, step grades and GitHub feedback.

- **Every build has its own level-38 step.** The 28→68 jump is split at 38: a measured four-link with the supports that unlock by 38, a reviewed 42-point budget (41 allocated nodes), the fifth link at 68 and the sixth at red maps. Where a step listed six gems on a five-link budget, the list now matches the gear it can socket. All 21 builds were re-verified.
- **Boneshatter stays on Sunder until Brutality.** The 28-38 step is now the Sunder four-link, measured at 3,801 DPS; Boneshatter starts at 39 with Brutality in the link, and Pulverise is the fifth link at 68. The guide prose, watch lines and tests follow the new plan.
- **Penance Brand waits for its supports.** The four-link brand set measured only 53 DPS at 38, below its floor. The 28-38 step keeps Rolling Magma with Controlled Destruction (522 DPS) and proper level-38 flasks; Penance Brand takes over at 39.
- **Step grades.** Every sub-step carries an authored S–D play-feel grade, shown on the step picker and in "What changes here": S is a power spike or a smooth stretch, D is the slog. The 28-38 stretch is C/D, Boneshatter's is D and its 39-68 payoff is A. Grades are editorial and excluded from the mechanics hash and the guide facts, so changing one never invalidates a gate report or a signed section.
- **Visitor feedback without a backend.** Each verified build has a GitHub issue; visitors vote with 👍/👎, and a weekly Action bakes the counts into `feedback.json`. The build page shows the counts and links to the issue, makes no runtime network call, and says plainly that votes are feedback, not a ranking. 21 threads are live.
- **Filter page.** The drop preview is randomised per filter state — roughly 80% items the filter shows and 20% it hides — the verified-build list sorts by tier, red-map DPS or newest, and the selected verified build's key art backs the result card.
- **Inventory and passive tree.** Gear tooltips are back for every slot, not just flasks: the slot cell no longer clips them, they open away from the sheet edge, and a focused cell opens the same card. The tree shows its passive-point, notable and jewel counts, and its node tooltip now disappears on scroll, pointer-leave, Escape or a click outside instead of floating over the page.
- **Header.** Nav is Builds and Filter; the version badge links to the changelog, GitHub is an icon, and Loot simulator and Behaviour audit live in a Filter tools sub-nav instead of the top level.
- 805 tests.

## 0.79.0 — 2026-11-27

Leveling, Maps and Endgame are roots with sub-steps.

- **Guide steps are three roots, not six checkpoints.** Leveling, Maps and Endgame each hold an ordered list of sub-steps. A sub-step exists where something actually changes — a skill, a support, a link count, a jewel, a slot or a gear budget — instead of at a fixed level. Each step is read and measured at its own level, so the gap between "until 68" and "maps at 80" cannot exist.
- **Boneshatter's hardest stretch is now measured.** A playtest found Sunder fine and the switch to Boneshatter painful. Sunder is the level-28 measurement; Boneshatter has its own 28-38 step, four links with Brutality and Cast when Damage Taken, measured at 2,325 DPS. The guide says the four links and the missing axe are the problem, and that currency will not fix it.
- **Old links still work.** Every retired checkpoint id is an alias (`until-68` → `leveling-38-68`), so a shared guide or a `step=` link lands on the step that replaced it.
- **A step with no gate says so.** An editorial step renders "not measured" and shows the nearest measured step's numbers under a badge naming that step, instead of borrowing them silently.
- **`leveling.brackets` is retired.** All 21 seeds declare steps with their own gems and flasks; the step plan is read from the checkpoint band the step sits in, and the compiler rejects a skill or gem the level cannot hold — the check that used to let a level-13 reader be shown Boneshatter.
- **Calibration is band-based.** 127 measured steps against 126 calibration observations: a second step in the same band cannot silently grow the report. Verify and calibrate are green on the pinned oracle, and every number at every old checkpoint is unchanged.
- **All PoB pastes were republished** for the new step ids.
- 799 tests.

## 0.78.2 — 2026-11-27

Arc Totem withdraws S+ after legal gem caps.

- **Arc Totem Hierophant withdraws S+.** The final council found the gate had measured Awakened supports at level 16 and Empower at 6/10, above the game caps. With Awakened supports capped at 5, Empower at 3 and Awakened Empower at 4, pinnacle measures 295k DPS per totem (590k with both) and red maps 187k. Ratings are now 10/8/8/9 → S. The S+ claim in 0.78.0 was wrong.
- **Gem caps are enforced.** A test requires an explicit `maxLevel` on every Awakened and exceptional support and rejects anything above 5 (4 for exceptional), so the pipeline cannot measure an illegal gem level again.
- **Arc Elementalist keeps S+ after council corrections.** The measured 676k DPS, 53.4k EHP and 14.0k max hit are unchanged; ratings stay 10/10/9/9. The Convergence-off figure is now shown as the derived 520k (676k / 1.30), the exposure and second-unique wording is fixed, and the Primal Aegis caveat is stated.
- **Righteous Fire Chieftain keeps an honest S.** Council confirmed 9/7/7/9. The sustain note now shows net +105/s at red maps and +140/s at pinnacle with three Enduring Cry charges, and net negative without them. No Awakened gem is used or claimed.
- **The SSF chip stops saying "no required unique"** on builds that do require uniques; it now says the required uniques are cheap drops instead.
- **The Arc step plan matches the measured build.** Red maps no longer claim capped chaos, and pinnacle no longer promises Awakened supports.
- 763 tests.

## 0.78.1 — 2026-11-27

Boneshatter leveling shows the 4-link support progression.

- **Boneshatter's 29-68 step now names the link progression.** The step shows a 4-link until level 38, then swap Added Fire Damage for Brutality, and add Pulverise as the fifth link when you have one. Brutality is a replacement, not an addition: it deals no elemental damage, so Added Fire must come out.
- **Support swaps render as upgrade cards.** A leveling swap can be marked `kind: support`, so it appears in the step's instructions without becoming the step's main skill.
- **Step headings name the level, not the checkpoint id.** Gems, gear and the passive tree now read "at level 68" instead of "at until-68", so the end-of-bracket snapshot is not mistaken for the current level.
- **Mana advice is explicit.** The step plan tells you to keep a mana flask and hold Herald of Purity until the axe carries leech; two reservation auras plus a 4-link attack is not playable without it.
- 762 tests.

## 0.78.0 — 2026-11-27

Legal jewels, two S+ builds and an honest RF.

- **Jewels now roll legal affixes.** The shared gear profiles had reused weapon and armour keys on jewels, so every build wore six jewels with 80% spell damage, 15% cast speed, 35% critical strike multiplier and 100 life. They now use jewel-scoped rolls from the pinned PoB data — 12% spell damage, 4% cast speed, 12% critical strike multiplier, 7% increased life and the rest — with legal two-prefix/two-suffix layouts. This is a correctness fix, not a balance pass.
- **The damage floors were recalibrated to legal gear.** Red maps 120k → 80k (a 4-link still measures 44.7k), pinnacle 150k → 125k (starting gear still 19k) and the Dad level-68 floor 4k → 3.5k. Calibration: 126 must-pass, 10 must-fail, green.
- **Arc Totem Hierophant is S+ again, this time on legal jewels.** Lightning Tendrils of Eccentricity on Spell Totems is the default link; Arc stays as the four-link clear swap. Pinnacle measures 917k DPS, 8.1k life, 46.0k EHP and 14.1k physical max hit; red maps measure 293k. Ratings 10/10/9/9.
- **Arc Elementalist is S+.** Cerberus Limb and Saffell's Frame are the cheap uniques, with Elemental Overload and Wave of Conviction exposure. Pinnacle measures 676k DPS, 6.8k life, 53.4k EHP and 14.0k max hit; red maps measure 541k. Ratings 10/10/9/9.
- **Righteous Fire Chieftain is retuned to an honest S.** Fire Trap carries the campaign and white maps; RF switches on at red maps with Purity of Fire and level-14 Vitality. Pinnacle measures 212k DPS, 9.0k life, 42.0k EHP and 13.4k max hit. Ratings 9/7/7/9. S+ is not claimed because the legal single-target and clear numbers do not support it.
- **The step plans and gem panel match the new paths.** Arc runs Rolling Magma → Arc; Arc Totem runs self-cast Lightning Tendrils → the transfigured totem; RF runs Fire Trap → RF. Lightning Tendrils of Eccentricity is marked as a Divine Font / trade gem, and Empower has its game description.
- **All 21 builds were re-verified** against the pinned PoB oracle and the changed codes were republished to pobb.in.
- 760 tests.

## 0.77.2 — 2026-11-27

Caster-only rings stay off attack builds.

- **Moonstone Ring is hidden on attack builds.** Its implicit is 7-10% increased Cast Speed, a dead stat for melee, bow and claw characters, so normal and magic Moonstone Rings are now excluded for the melee, bow and hybrid profiles and the six legacy attack builds. Rare Moonstone Rings stay visible because explicit life and resists can still make one worth identifying; caster and minion builds keep the base, and uniques are unaffected.
- 759 tests.

## 0.77.1 — 2026-11-27

Guide tabs name the build, and minion-only rings stay off other builds.

- **Arc Totem Hierophant reaches S+.** The guide now measures Lightning Tendrils of Eccentricity on two Spell Totems, with Arc kept as the four-link open-layout swap. All six checkpoints pass on the standard floors.
- **Build guide tabs name the build.** The browser title now reads e.g. `Boneshatter Juggernaut · BuildPath build guide`, so several open guides are distinguishable.
- **Bone Ring is hidden on non-minion builds.** Its implicit only helps minions, so normal, magic and rare Bone Rings are now excluded for the caster, bow, melee and hybrid profiles, including legacy links. Minion builds keep the base and uniques are unaffected.
- 752 tests.

## 0.77.0 — 2026-11-27

Leveling levels the gem you can actually have.

- **The transfigured guides level with the base skill.** Smite of Divine Judgement, Storm Burst of Repulsion and Animate Weapon of Ranged Arms are no longer in the early brackets: a transfigured gem only comes from the Divine Font or another player. Static Strike, Rolling Magma and the melee Animate Weapon carry the campaign, and the swap is a card at the level it becomes possible, naming the Merciless Labyrinth or trade.
- **Animate Weapon of Ranged Arms waits for level 80**, as the guide recommends. White maps keep the melee version, and a new `until: 80` bracket measures it, so no checkpoint describes a gem the character cannot own.
- **Penance Brand gains the level-12 bracket** its gate already measured, so the level-12 step stops borrowing the level-28 bracket.
- **A leveling step that introduces nothing new is hidden**, and a swap that already happened is not repeated in the next step.
- The four changed guides were re-verified against the pinned PoB oracle, calibration was regenerated, and the changed PoB codes were republished to pobb.in.
- 746 tests.

## 0.76.0 — 2026-11-27

Catalogue controls stick, and leveling says when to switch.

- **The catalogue remembers every control.** Card/list view, order, direction and the class and tag filters now survive a trip to the filter builder. They were stored under the same `localStorage` key the builder deletes as a legacy saved-build entry, so the view reset to cards every time you came back.
- **Leveling this step is an instruction list.** A step now says what to use, where each gem comes from, and when the next gem takes over — instead of listing the bracket's end state as if you already had it. At Boneshatter's level-12 step it reads **use Cleave — vendor, Act 1 after Enemy at the Gate**, then **at level 12 swap to Sunder — quest reward, The Siren's Cadence**.
- **Hand-offs are derived, not hand-written.** Only one build in the catalogue carried a `leveling.swaps` entry, so the change from Rolling Magma to Arc, Cleave to Cyclone, Double Strike to Flicker Strike, Rolling Magma to Righteous Fire, Freezing Pulse to Winter Orb and the rest was never explained. The panel now works every change out from the gem level table, including the next bracket's main skill when it becomes usable early.
- **Gem sources are right for the class.** A reviewed `gem-sources.yaml` fills the gaps in RePoE's single-quest export: the Marauder gets **Boneshatter** from **Sever the Right Hand**, **Cleave** is on the Act 1 vendor after **Enemy at the Gate**, and transfigured gems are marked as **Divine Font** instead of being sold as quest rewards.
- **The panel is leveling-only.** Map and pinnacle steps no longer say "play these until level 100"; the gems table already lists what the checkpoint measured. A guide with no level-12 bracket is clamped to the checkpoint instead of showing its level-28 bracket.
- The seed-level leveling fixes that need a full PoB re-verify are recorded in `PLAN-BUILDS.md`.
- 742 tests.

## 0.75.2 — 2026-11-27

Catalogue tags say what each build does.

- The catalogue vocabulary is now **SSF**, **Hardcore**, **Dad**, **Tanky**, **Fast clear**, **Boss killer**, **Minion**, **Caster**, **Melee**, **Ranged** and **Totems**. The season chip is unchanged.
- **HC-ready is now Hardcore.** It still appears only when the build clears the published defensive thresholds at red maps and pinnacle.
- **Minion army is gone**, because the **Minion** playstyle chip already says it. Minion guides now carry one chip instead of two.
- **Boss killer** is new: it marks the four guides whose measured single-target rating is 9 or 10 — Animate Weapon, Boneshatter, Cyclone and Summon Skeletons.
- **Totems** is new and additive: Arc Totem Hierophant and Storm Burst of Repulsion Totems keep **Caster** and gain **Totems**.
- **Dad** now reads as easy to play, matching how the guides use it.
- 734 tests.

## 0.75.1 — 2026-11-27

Build filters follow the gear the builds wear.

- **Every build filter now derives its equipment slots from the gear the PoB gates measured**, instead of the ascendancy default. A sceptre build no longer highlights only wands, a bow build no longer keeps a shield slot, and a two-hander never leaves an offhand behind. A seed can still override any slot.
- **Gear profiles stop borrowing the wrong items.** The `spell`, `chaos`, `cold-spell`, `fire-dot`, `melee-lightning` and `rf` profiles now carry their own Cobalt or Crimson jewels instead of the shared Ghastly Eye summoner jewels; caster, bow, melee and RF profiles use a Leather Belt; and Smite's lightning melee profile wears strength armour rather than the caster set.
- **All 21 builds were re-verified** against the pinned PoB oracle. Calibration was regenerated (126 must-pass, 10 must-fail, green), every published PoB code was reloaded in PoB, and the changed codes were republished to pobb.in.
- A new invariant test fails if a build's filter hides any base the build actually wears at any checkpoint, or if a two-handed build keeps an offhand slot.
- 734 tests.

## 0.75.0 — 2026-11-27

Five more builds, and the breadth pass starts.

- **Five new guides** from the 3.30 Covens backlog: **Storm Burst of Repulsion Totems** (Hierophant), **Poison Ranged Animate Weapons** (Necromancer), **Penance Brand Ignite** (Elementalist), **Ice Nova** (Elementalist) and **Smite of Divine Judgement** (Inquisitor). Each passes all six published gates against the pinned PoB oracle.
- Pinnacle measurements run from 16.4k DPS on the totem build to 108k on the poison minion army, after the weapon-aware tree planner; all five clear the calibrated defensive floors at every checkpoint. Each uses the `dad` damage floor and the gate report shows the badge, because the modelled DPS sits below the standard floor for a budget-geared version of these archetypes.
- **New gear profiles** for the archetypes the shared budget did not cover: `cold-spell` (cold damage and crit multi on a sceptre), `fire-dot` (fire damage and DoT multiplier) and `melee-lightning` (a two-hand mace for Shockwave). A reviewed `cold-damage` affix backs the cold profile.
- **Inquisitor** joins the ascendancy graph with its full node set, so the Smite guide renders the same constellation as the other builds.
- Five reviewed step plans give every checkpoint goals, gear targets and crafting for the new guides.
- The skill registry gains the three transfigured gems the filter catalogue was missing: `Ethereal Knives of the Massacre`, `Incinerate of Venting` and `Smite of Divine Judgement`.
- `npm run builds:verify -- --build=<id>` proves one seed while iterating, instead of the whole catalogue.
- Calibration grows to **126 must-pass observations** (21 builds × 6 checkpoints); the ten must-fail mutations and the ablation probe stay green.
- 713 tests.

## 0.74.4 — 2026-11-27

Guide navigation and swap hints read as one page.

- The sticky **Step** picker on a build page now uses the same row styling as the **On this page** links: no second bordered box around a set of bordered chips, and the active step is marked with the same gold treatment as the site nav.
- The **Step plan** panel no longer repeats its own heading and checkpoint chip directly under the section that already names both. **Goals this step**, **Attributes to look for** and **Crafting this step** are unchanged.
- Mid-leveling gem swaps are now a highlighted **Swap** card instead of a line of body text. Both gems are linked to the wiki and coloured by their socket colour, so **Cleave → Sunder** reads as a red-to-red swap.
- Swap gems now carry their gem data. **Sunder** had no colour, description or quest source because only gems in a leveling bracket's skill groups were described; the compiler now includes every gem a swap names.
- 703 tests.

## 0.74.3 — 2026-11-27

Two-handed melee filters drop shields.

- **Cyclone Juggernaut** and **Flicker Strike Slayer** now carry a build-specific filter: only two-hand axes are highlighted and shields are hidden, matching the axe they actually wear.
- The build pages stopped showing the illegal offhand in 0.74.2; this closes the same gap in the downloadable filter.
- 702 tests.

## 0.74.2 — 2026-11-27

Two-handed builds stop carrying a shield.

- The `melee` gear profile now sets `offhand: null` at `ssf-start`, `ssf-week1` and `trade`, matching its own two-handed comment. **Cyclone Juggernaut** and **Flicker Strike Slayer** no longer display a **Chiming Spirit Shield** next to an **Apex Cleaver**.
- PoB already ignored the shield when the weapon was two-handed, so DPS, life and EHP are unchanged. The published item list and one-click PoB codes now describe a legal character.
- A new invariant test fails if a two-handed melee build carries an offhand, or if a bow carries anything other than a quiver.
- 702 tests.

## 0.74.1 — 2026-11-27

Weapon-aware passive tree planning.

- The passive tree planner now checks every notable's stat line against the build's equipped weapon. A one-hand notable cannot be chosen for a two-hander, a mace notable cannot be chosen for an axe, and a bow or wand notable is skipped when the build does not wield one.
- **Boneshatter Juggernaut** no longer spends points on **Strong Arm** (one-handed) or **Spinecruncher** (maces). The level-28 tree drops the one-hand branch, and the pinnacle tree keeps only axe and two-handed notables.
- Resolute Technique now makes accuracy and critical-strike lines ineligible, so Feller of Foes is no longer picked for a dead accuracy roll.
- The points that bought those dead notables now buy axe, two-handed and life nodes: **Flicker Strike Slayer**'s pinnacle measures **869k DPS** (was 477k), **Cyclone Juggernaut** **555k** (was 519k), and **Boneshatter Juggernaut** **916k** with 7,556 life (was 830k and 7,245).
- The same check removes off-weapon notables from **Cyclone Juggernaut**, **Flicker Strike Slayer**, **Ice Shot Deadeye**, **Lightning Arrow Deadeye** and the caster trees; a non-minion build can no longer satisfy `increased maximum life` with a `Minions have increased maximum life` line.
- 701 tests.

## 0.74.0 — 2026-11-26

Sunder until Boneshatter unlocks.

- **Boneshatter Juggernaut** now tells you to use **Sunder** from level 12 until Boneshatter unlocks at 28. Cleave covers the first levels; Sunder is a free Marauder quest reward and hits far harder.
- A new `leveling.swaps` field in the build seed lists mid-bracket gem changes. Each swap is validated against the gem requirement tables, rendered on the guide step, and kept out of the seed hash so advice changes never discard measured gates.
- 666 tests.

## 0.73.0 — 2026-11-26

Melee leveling filters drop caster bases.

- **Boneshatter Juggernaut's leveling filter** now hides Chain Belts and normal/magic Paua Rings. Chain Belt's energy-shield implicit is dead on a strength armour build; Paua Ring is a caster base, but a rare can still roll life and resists, so **rare Paua Rings stay visible**.
- A new `excludedMagicBases` preset field hides normal and magic drops of a base while keeping rare ones. `excludedBases` still hides every rarity.
- The legacy Boneshatter archetype and the melee family both carry the rule, and the coverage audit now checks deliberate exclusions instead of treating them as holes.
- 659 tests.

## 0.72.0 — 2026-11-26

Boneshatter Juggernaut reaches S+.

- **Boneshatter Juggernaut is now S+** (10/10/9/9). All six checkpoints were re-measured: pinnacle 525k → 830k DPS, 5.4k → 7.2k life, 32.4k → 41.5k EHP and 12.7k → 15.8k physical max hit. The level-12 and level-28 steps also rise.
- A dedicated `melee-boneshatter` gear profile gives the two-hander no offhand, adds armour rolls on the small slots, a chaos belt and weapon mana leech. Axe-scoped tree targets stop points going to one-hand and mace-crit notables under Resolute Technique.
- Herald of Purity and Determination fit in 75% reservation, the level-28 bracket keeps a mana flask until the rare axe can leech, and CWDT stays level 5 with Immortal Call 7 / Vulnerability 8 so the triggers are legal.
- The gate report now publishes `manaUnreserved` and `manaCost` at every checkpoint, so a future 100%-reservation build is visible instead of silently passing on DPS. `synthesizeGear` also supports a null slot override for two-handed profiles.
- Step plans no longer recommend crit multi on a Resolute Technique build, the 5-link/6-link split matches the measured budgets, and the Melee Splash swap is part of the maps-red plan.
- 655 tests.

## 0.71.0 — 2026-11-26

Goals, gear targets and crafting, step by step.

- Every build guide now has a **Step plan** under the step picker. It answers three questions for the selected checkpoint: what to prioritise now, which modifiers are worth paying for on each slot, and which crafting recipes are actually available.
- Sixteen reviewed profiles in [`step-plans.yaml`](./src/builds/config/step-plans.yaml) cover all six checkpoints. The compiler rejects a missing checkpoint, an empty goal list, or a slot without a modifier.
- The advice is build-specific, not generic. Boneshatter at level 12 says to upgrade the physical axe whenever a higher-DPS base drops. The Necromancer plans call out `+1 to Level of all Minion Skill Gems`, Minion Damage and Minion Life, with the wand trigger recipe only where it matters.
- The panel follows the same step as the tree, gems and gear, so the page never shows endgame gear advice while you are reading the leveling step.
- 655 tests.

## 0.70.0 — 2026-11-26

The Wickerman, and quality earns its place at red maps.

- Every build guide now has a **Wickerman** section for the Covens league mechanic. It shows the four Viscera slots — head, torso, upper limb and lower limb — and follows the selected guide step, so leveling, mapping and bossing each have their own set.
- A reviewed [`viscera.yaml`](./src/presets/poe1/viscera.yaml) carries 36 best-in-slot Viscera with tier effects, source and area. Eleven archetype profiles cover all sixteen builds; the compiler rejects an item that does not exist, does not fit the slot, or does not have the named tier.
- The picks are tailored: Spectre Necromancer takes **Nightmarish Wings of Catarina** for +1 maximum Spectres, Flicker Slayer takes **Eater of Worlds' Head** for frenzy charges on crit, and Righteous Fire takes **Goatman's Horn** with **Searing Exarch's Descry**.
- **Gem quality and Vaal levels are now endgame investments.** They are measured and shown only at `maps-red` and `pinnacle`; `until-68` and `maps-early` use 0% quality and uncorrupted gems. A guide built around a Vaal gem can opt in earlier with `gemQualityFrom: leveling`.
- The checkpoint config is part of the calibration hash, so moving quality, gem caps, levels or budgets invalidates the report. Calibration is green at 96 must-pass observations, ten must-fail mutations and one ablation probe; the Dad maps-early damage floor moves to 4,500 because the minion builds without quality gems honestly measure 4,770 and 4,793.
- 32 pobb.in pastes were refreshed for the changed early-map and level-68 codes.
- 653 tests.

## 0.69.0 — 2026-11-26

Season tags and a changelog on every guide.

- Every build now carries the league it was **created for, or last updated for**. All sixteen current guides are tagged **Covens**, which appears as a catalogue chip and a badge on the build page.
- The tag is tied to the newest changelog entry: the compiler rejects a guide whose season does not match its latest update, so updating for the next league cannot leave a stale tag behind.
- Each build page ends with its own **Build changelog**. An update lists the league, the date and short notes on what changed, newest first.
- Season tags and build changelogs are editorial metadata: they are excluded from the seed hash, so moving a tag or adding a note never discards the measured gates.
- 650 tests.

## 0.68.0 — 2026-11-26

The catalogue gets controls, the guide keeps your place.

- The build catalogue has a **card/list view toggle**. The list view is a dense row per build with the medal, damage, chips and the same links.
- Sort by **tier grade**, **red-map DPS** or **newest verification**, with a direction toggle. The newest order uses the last Path of Building verification, so a re-proven build moves to the front.
- Filter by **class** and **tag** with chips. Selections OR within a facet and AND across facets; an empty facet means every build.
- Every catalogue control — view, order, direction and filters — is remembered in `localStorage`, and **Reset** returns the whole set to its defaults.
- Each card and list row now carries its generated header art as a low-opacity backdrop, so builds are easier to tell apart at a glance without the key art competing with the text.
- The build guide's sticky menu now includes a **step switcher** with each checkpoint's level. Change from leveling to pinnacle while reading gems or gear, without scrolling back to the top of the page.
- 649 tests.

## 0.67.0 — 2026-11-26

Sentinels, channeling and animated weapons.

- Three new builds: **Absolution Guardian** (a lightning sentinel army with Guardian relics), **Winter Orb Elementalist** (channel-and-move cold projectiles) and **Animate Weapon Necromancer** (dropped weapons become a temporary melee swarm). The catalogue is now sixteen builds across nine ascendancies, with Guardian joining the roster.
- All three publish on the reviewed **Dad** gate profile: the damage floor is lower, the defensive gates are unchanged, and the page labels the profile so the exception is never silent.
- Each build carries its own original 16:9 header illustration and a per-step pobb.in paste, so the pasted tree, gear and gems follow the step picker.
- `builds:publish-pobs` now reuses the existing paste for any step whose PoB code has not moved, so a release creates pastes only for new or changed steps instead of churning the whole catalogue.
- `PLAN-BUILDS.md` is reconciled with the shipped 0.66.0 state: the six checkpoint ids everywhere, `gates.yaml` as the only threshold source, calibration stated as a formula, the scripts that actually shipped, and status blocks for P6 and P7.
- 637 tests, 96 must-pass calibration observations, ten must-fail cases and one ablation probe.

## 0.66.0 — 2026-11-26

Thirteen builds, ratings and a Dad profile.

- Seven new builds: **Arc Elementalist**, **Arc Totem Hierophant**, **Spectre Necromancer** (with four Slave Driver spectres), **Essence Drain Occultist**, **Righteous Fire Chieftain**, **Stone Golem Elementalist** and **Flicker Strike Slayer**. The catalogue now has thirteen builds across eight ascendancies.
- Each build has four **ratings out of ten** — tankiness, single target, map clear and cost — and a derived **C/B/A/S/S+ medal**. S+ is reserved for near-perfection on every axis. The catalogue shows the medal; the guide shows the bars and the numbers.
- **Dad** is now a real tag and a reviewed gate profile. Low-APM, DoT and totem builds keep the defensive gates but may use a lower damage floor; the page labels the profile so the exception is never silent.
- The oracle now measures **DoT** through `TotalDot`/`TotalDPS`, not only the hit in `CombinedDPS`. Essence Drain and Righteous Fire were previously judged on a hit-only number and looked broken.
- Signing is a command: `npm run builds:sign -- --build <id> --section summary --by "name"`, then `npm run builds:build`. Signed sections publish; unsigned breadth summaries use `auto-breadth`; flagships need a signed summary.
- The economy refresh workflow now commits the regenerated `presets.json` with the new tiers instead of failing on the expected diff.
- 634 tests, 78 must-pass calibration observations, ten must-fail cases and one ablation probe.

## 0.65.0 — 2026-11-26

Builds first.

- The site now lands on the **build catalogue**. The filter builder moved to `filter.html`, the shared header puts Builds before Filter, and old `index.html#<state>` links are forwarded to the builder so existing share links keep working. `builds.html` remains as a catalogue alias.
- Breadth links now use build names, so two Juggernaut builds read as `Boneshatter Juggernaut` and `Cyclone Juggernaut` instead of two identical labels.
- The landing page is the six-build catalogue with gate proof, chips and the breadth section. The filter builder, loot simulator, audit and changelog are one nav click away.
- 624 tests, including entrypoint tests that pin the landing redirect and the two page entries.

## 0.64.0 — 2026-11-26

The paste follows the step.

- The breadth list now names each build instead of showing `Juggernaut` twice with no context: each link keeps the build name and the ascendancy as a muted suffix.
- `auto-retry` is explained where it appears: signed means reviewed, auto-retry means generated from declared facts and passing checks but not signed, stale means the facts moved after sign-off and the section is not published.
- The pobb.in link now follows the step picker. Verification writes a code for every checkpoint, the release publisher creates one paste per step, and the page links the selected step. Gear, gems and the passive tree therefore match the level you are reading, not always the maps-red build. The canonical maps-red `.pob` asset remains for the published evidence.
- The publisher retries pobb.in rate limits; this release creates 36 step pastes across six builds.
- 622 tests.

## 0.63.0 — 2026-11-26

Patch facts, delisting and the league window.

- The catalogue now records the patch it was verified against. `patch-facts.json` hashes the pinned PoB tree and gem data; every build stores that hash, and a bump marks every unre-verified build **stale** and removes it from the catalogue. The build's own page says why it was delisted.
- The league workflow reads a reviewed start from `config/league.yaml`. The first 72 hours publish nothing; after that, builds only return once they have been re-verified against the current fact set.
- Per-phase filters stay one object: `mode=build` generates leveling and endgame filters at every strictness, the build page links the four guide-mapped combinations, and the tests generate all of them.
- `builds:patch-facts` is part of the validate workflow and the release checklist. The nightly job now checks that the committed fact set and every build hash agree; a moved tree or gem file cannot silently leave old builds published.
- 622 tests.

## 0.62.0 — 2026-11-26

Six builds, prose that cites its sources.

- The catalogue now has **six verified builds**: Cyclone Juggernaut, Ice Shot Deadeye and Summon Raging Spirit Necromancer join the original three. Every one passes all six checkpoints; the calibration must-pass set is now 36 observations plus the ten must-fail cases.
- Every build carries four prose sections. Numbers exist only as `{{path|format}}` placeholders from a closed format set; a raw digit outside the allowed tokens fails the build. The page renders the resolved text, the declared facts hash and the sign-off.
- A signed summary is required to publish. The remaining sections may be unsigned `auto-retry` drafts, which the page labels. If a declared fact moves after sign-off, the section becomes `stale` instead of rendering new numbers over old prose.
- R4 is enforced with the reviewed league window: the first 72 hours publish nothing. R1–R3 are covered by the guide, gate-report and PoB-code tests.
- Each new build has generated 16:9 header art and a working pobb.in paste with Gear, Gems and Tree.
- 619 tests.

## 0.61.0 — 2026-11-26

Chips, trees and ascendancy details.

- The catalogue cards now describe the build instead of repeating the same six checkpoint dots: **SSF**, **Melee / Ranged / Minion**, **HC-ready** only where the measured defensive thresholds are met, and a defining trait (Tanky, Fast clear, Minion army). The full checkpoint pass count stays as a small line.
- The pobb.in paste now shows the passive tree. The published XML carries the standard pathofexile.com tree URL that importers use to render it, so Gear, Gems and Tree all appear. New pastes were published; the link map and code hashes are committed.
- The boxes under the ascendancy circle now show the point order and the notable's actual effect lines, so the circle tooltip is optional rather than required.
- The release publisher is documented as a release step (`builds:publish-pobs`), not part of nightly verification.
- 606 tests. Gates, trees and measured numbers are unchanged; calibration is still green.

## 0.60.0 — 2026-11-26

The full ascendancy and a build link that opens.

- Inventory geometry is fixed: gloves and boots sit beside the belt, weapon and offhand boxes are 80% of their old width, and rings/amulet are compact. The five flasks stay narrow and tall.
- Ascendancy is now the **full graph**: every notable and every path passive is visible, with the chosen notables lit and their lab badges. The data lives in `ascendancies-full.yaml`. Lab timing stays under the graph; the separate labyrinth section is gone.
- The gate report is a compact **Metric / Measured / Gate** table instead of a large spread-out card. It shows the actual thresholds each checkpoint was evaluated against.
- Gem rows now carry a quality recommendation: `20q` when capping quality is worth it, `20q?` when it is optional, `no 20q` when quality does nothing. The tooltip explains the quality effect.
- There is a dedicated **Filter** section on every build, linking the build-specific filter builder at leveling, early-map, endgame and bossing settings.
- The broken pob.cool prefill is gone. pob.cool only accepts pobb.in URLs, and its current importer does not resolve the metadata pobb.in returns. The release publisher now creates a real pobb.in paste per build (`builds:publish-pobs`), the page links that paste directly, and the code copy remains for desktop PoB.
- 603 tests. Gates, trees and measured numbers are unchanged; calibration is still green.

## 0.59.0 — 2026-11-26

The build page reads like a character sheet.

- The inventory tooltip works again, and the sheet is readable without hovering: each slot shows its mods inline, with a faint code-drawn glyph behind the empty space. Helmet and body share one width, gloves/boots match the rings, and the five flasks are narrower and taller.
- Jewels are now a control, not just a caption. Clicking a jewel under the tree zooms and centres on its socket and pulses the marker; the view maths is tested alongside pan and zoom.
- Ascendancy is a path of circles, one per point, with the normal/cruel/merciless/eternal timing written under each notable. The separate labyrinth section is gone.
- Pantheon is a wheel with the selected major and minor gods lit and the full effect table below it. Bandit is its own section below Pantheon.
- Every build has a weighted pros/cons table directly under its summary — at least five of each, with weight 1–3 shown as stronger or quieter colour.
- Gem tooltips now explain the gem: RePoE's description where it exists, the level-20 effect line for supports, and the mechanical tags.
- The PoB link opens prefilled. The publisher writes the same code as a plain `.pob` asset, and the page sends `pob.cool/poe1/#build=<raw GitHub URL>` so the measured build opens in one click; copying the code still works offline.
- Each build has generated 16:9 header art — original key art, no game assets — under the title.
- 601 tests. Gates, trees and measured numbers are unchanged from 0.58.0; calibration is still green (18 must-pass, 10 must-fail, 1 ablation probe).

## 0.58.0 — 2026-11-26

The gear sheet and the endgame craft.

- The summoner's shield is back. It had two causes: the caster profile never named an offhand for the early budgets, so the `Clarity`/`Convocation` slots referenced gear that was never synthesised, and the page looked for a slot called `Shield` while PoB stores a shield or quiver in `Weapon 2`. The early Witch now wears a `Twig Spirit Shield` at level 12 and a `Yew Spirit Shield` at 28, and a test checks that every gem group has the gear slot it names.
- The gear panel is drawn as an inventory sheet: weapon and offhand tall on the sides, helmet and amulet on top, body in the middle, rings beside it, gloves/belt/boots below, and five flasks underneath. It is a CSS panel with dark texture and gold-edged slots — similar in feel to the game, not a copy of its art. Jewels are listed separately with their `Jewel 1…n` labels, and endgame armour shows its Eldritch implicits in the tooltip.
- Required jewels are pinned to the passive tree. The oracle returns the socket each jewel was placed in, the tree draws a blue diamond there, and the tooltip and legend name the jewel. A test keeps the pin count equal to the socketed jewels.
- Endgame armour now carries measured **Eldritch Ember and Ichor implicits**: one of each per armour slot, tier 4 at red maps and tier 6 at pinnacle. The oracle counts parsed implicits, so a typo fails the build. With the new implicits a 4-link was clearing the old red-map floor, so the calibration test did its job: the floor moved from 80k to 120k and all three must-pass seeds still clear it.
- Labs are guide milestones, not extra checkpoints. The normal lab unlocks around level 33, so `until-28` now assumes **zero** labs instead of two ascendancy points the game cannot have granted. The page shows normal/cruel/merciless/eternal timing and the notables each lab grants. The six-checkpoint ladder is unchanged.
- One header now spans the filter builder, builds catalogue, build page, simulator, audit and changelog: product name, active nav and version, sticky and responsive.
- The endgame numbers moved with the craft: red-map DPS is now 141.5k for the Deadeye, 276.1k for the Juggernaut and 214.3k for the Summoner; pinnacle is 261.1k, 524.5k and 413.1k. All 18 checkpoint observations still pass.
- 594 tests.

## 0.57.0 — 2026-11-26

The gates prove themselves.

- The passive tree is now one build, not six searches. The pipeline plans the **endgame tree once**, then derives every guide step by pruning the deepest leaves. A test proves each step is a subset of the endgame tree, connected from the class start and in a valid allocation order. Required jewel sockets are protected while any other leaf can be dropped, so the jewellery the budget names is still socketed.
- **Bounded repair** exists. A failing checkpoint can swap one leaf for one adjacent node the endgame plan already bought, with a seeded candidate order, at most 200 Path of Building evaluations, and a hard `nodeDelta` bound of ten nodes and eight percent. The record on every gate says how many evaluations ran and which nodes moved; the page shows the seed tree next to the repaired one. The three seeds pass without repair, so their record is an honest zero rather than a missing field.
- The gates are **calibrated in both directions**. Eighteen must-pass observations (three seeds at six checkpoints, re-geared by the same synthesiser) and ten must-fail mutations — uncapped resistances, no life, a 4-link, an act-10 tree at T16, a start-only tree, no main skill, no supports, no defensive layer, uncapped chaos at pinnacle, starting gear at pinnacle — now run as `npm run builds:calibrate`. The report is committed and hashed over the thresholds; changing a floor without re-running calibration drops every build back to uncalibrated.
- **Ablation** resolves a core unique from Path of Building's own data, then removes it and measures the rare equivalent. The calibration probe is Ryslatha's Coil on the Juggernaut: the unique is worth 10.7% of red-map damage. No P2 seed declares a core unique, so this is evidence for the machinery, not a page claim.
- The catalogue lists only **verified** builds, groups them by family and ascendancy, and shows how many were calibrated. A failed or stale build is still reachable by its own link, where its named failures are shown, but it does not appear in the list.
- The build pipeline is one implementation again: gear synthesis, gem levels, the oracle call, item parsing and code encoding live in `scripts/builds/pipeline.mjs`, shared by the verifier and the calibration runner. A fixture cannot be measured by a different pipeline from a published seed.
- The derived trees moved the measured numbers — the Deadeye now has a 104-node red-map tree at 120.3k DPS — and all 18 checkpoint observations still pass. No gate was weakened to get there.
- 588 tests.

## 0.56.0 — 2026-11-26

The first bow build, and the numbers it corrected.

- The catalogue has a second build: **Lightning Arrow Deadeye**, a bow/ranger build with no required uniques. It passes every step, from a level-12 bow to pinnacle bosses (110.9k single-target at red maps, 204k at pinnacle), and it is the first build the pipeline proves that is not a minion one.
- Gear is now split into a condition and a costume. `budgets.yaml` stays the shared test — tier, item level, links, jewels — so "ssf-week1" means one thing for every build. The new `profiles.yaml` supplies the bases and affixes an archetype actually wears: evasion armour, a bow, a quiver, attack speed and added damage. A second class is possible now without letting a build quietly pick an easier test.
- **Ascendancy points were counted but never applied.** The pipeline recorded which notables the labs allow and gated on that count, but never wrote them into the Path of Building XML, so every gate report measured a build with no ascendancy at all. They are now emitted with the small passives that connect them. The summoner's red-map damage rose from 183k to 239k and account-wide numbers moved everywhere.
- The tree planner walked into cluster-jewel-only nodes — `Position Proxy`, `Medium Jewel Socket` — which PoB drops without saying so. A gate could therefore report points the character never had. They are excluded, and PoB's parsed node count is now asserted against the planner's, so a future mismatch fails the build instead of shrinking the tree.
- Flasks were listed in the guide but never equipped, so a gate measured a build without them. They are now in the XML and active, which is what declared uptime means here. For the Deadeye that is worth about 20% of its damage.
- The act damage floors were minion-shaped: 60 DPS at level 12 and 600 at 28 only admitted builds with several bodies. A three-link bow does 37 and 471, so the floors are now 25 and 350, with both measurements recorded next to them.
- The summoner's ascendancy order changes: PoB resolves a minion with Unholy Might to an empty skill list and reports 0 DPS, so **Bone Barrier** replaces Unnatural Strength. A gate must measure the build, not a tool bug.
- 576 tests.

## 0.55.0 — 2026-11-26

The filter knows where you are.

- Leveling filters now tighten by **area level** instead of making you re-download at every act. One file shows every build-relevant drop in areas 1-9, keeps magic and four-socket whites through 19, and from area 20 shows magic only when it is a 4-link or a linked R-G-B group — plus accessories, which stay worth an identify. From area 68 the white floor becomes the crafting band, so an ilvl 70 two-socket white body armour no longer shows at level 76.
- Endgame whites are the crafting band alone: ilvl 84 on Soft, 86 on Strict and Uber, plus anything with a 4-link or 6 sockets. Below that band, a white item needs links to appear.
- The Strict and Uber map cutoffs now wait for their own area. T11 maps are area 78 and T15 are 82 (area is 67 + tier), so a level 76 character running T1-T3 keeps every map they can actually use instead of losing T1-T10 to Strict. Soft still shows every tier.
- Leveling Strict and Uber hide single Scrolls of Wisdom and Portal Scrolls but show stacks of three or more; Soft is unchanged.
- White flasks show through area 29, because early characters have nothing else. The item tester gained an **Area level** field: a pasted item carries no area, and the leveling stages match on it.
- The rule model learned `SocketGroup`, so the chromatic-recipe rule is a real condition, and the audit catalog gained stage fixtures (white 2-link at area 68, 4-socket white, RGB magic, early map drop, scroll stacks).
- 576 tests.

## 0.54.0 — 2026-11-26

The build page hands you its proof.

- The build page now publishes the Path of Building code for the `maps-red` gear set, with a copy button and a link to pob.cool. It is the same XML the oracle measured, generated by the same writer, so importing it shows the numbers the gate report claims. One code, one named checkpoint; no `.xml` download.
- `npm run builds:check` decodes every published code and loads it in the pinned PoB, then compares the node, item and gem counts with that checkpoint's gate report. The new `validate-builds.yml` workflow runs the whole chain — compile, verify, load — against a cached PoB checkout on PRs that touch the pipeline, and weekly on a schedule.
- The cheap half of that check runs in `npm test`: every published code must inflate to XML whose class, level, allocated nodes, items and gems match the gate report. It costs milliseconds and catches a stale code without Lua.
- The synthesised shield was written to a slot named `Shield`, which PoB does not have. It silently ignored the item, so four checkpoints were measured without an offhand, and PoB's numbers were lower than the build a reader would import. It now goes to `Weapon 2`, the slot shields and quivers actually use; life and EHP rose at four checkpoints.
- Build-mode filters have goldens now: `leveling/soft` and `endgame/strict` for the reference build, pinned for a fixed preset hash, so a change in how a build's slots resolve shows up as a diff.
- Re-verification no longer rewrites `checkedAt` when no measured value moved (D22). A nightly run that proves the same numbers produces no diff and no PR.
- Gate thresholds that have not been calibrated say so twice: the gate report line names it, and an **uncalibrated thresholds** badge sits next to the numbers. They stay uncalibrated until P3's must-pass and must-fail sets prove them in both directions.
- 566 tests.

## 0.53.1 — 2026-11-25

The tree you can actually see.

- 0.53.0 shipped a passive tree with invisible nodes and panning that threw the whole constellation off-screen. The SVG was measured through a ref whose effect ran once while the element was still null, so the measured size stayed zero. Node radius and hit targets were zero, and only the edges drew.
- Measurement now hangs off the element itself and runs before paint, so the first painted frame already has the right node radius. Nodes are rings at a fixed screen size that grows slowly with zoom, allocated nodes are larger, and the taken path is a heavier gold line.
- Pan and zoom arithmetic moved into a pure module. The viewBox is clamped inside the constellation, so no drag or zoom-out can lose the tree; a drag before the SVG is measured is ignored instead of divided by a placeholder; and wheel zoom accounts for the letterboxing of a wide panel, so it stays under the cursor.
- The whole-tree view is still the default. Drag pans once you are zoomed in, **fit** frames the taken points and **all** returns to the constellation.
- 562 tests, including the pan and zoom invariants that let 0.53.0 ship broken.

## 0.53.0 — 2026-11-25

The tree opens whole, and gems tell the truth.

- The passive tree now opens on the whole constellation, the way the game does. Node radius is a fixed number of screen pixels at every zoom, so the nodes never turn into blobs when the view covers a handful of points; **fit** frames the points you took and **all** returns to the whole tree.
- Hovering a node shows its name, type and stats, and clicking pins the tooltip for touch. Hit targets are delegated to the SVG, so 2,500 nodes do not each need a listener. Mastery nodes say they are a choice instead of claiming no stats exist.
- The allocated tree was drawn with gaps. The oracle recorded an edge only when `id < other`, but PoB's `out` is directional, so six of the ten act-1 links were dropped; the geometry had them all along. Every gate tree is now one connected constellation, and a test walks the graph to keep it that way.
- Gem names are coloured by their poewiki colour: red for strength, green for dexterity, blue for intelligence, white for universal. A level-21 gem carries a **Vaaled** badge, because 21 needs a Vaal Orb.
- Gems that must not be levelled past a cap now say so. Cast when Damage Taken carries **max 5**, in the seed, the compiled build and the tooltip, so the guide stops recommending a level that would break the trigger.
- 545 tests.

## 0.52.1 — 2026-11-25

The tree no longer crashes the page.

- The build page crashed with React error #310 as soon as the passive tree finished loading. The tree component returned early while the geometry was still fetching, then reached three memoised layers on the next render, so the second render had more hooks than the first.
- Every hook now runs before the early return. A source-level test pins the invariant, so a future refactor cannot put a hook behind a conditional again.
- This was a regression in 0.51.0, introduced when the memoised layers were added to make panning smooth.
- 542 tests.

## 0.52.0 — 2026-11-25

The first verified build.

- The build is now published as **verified**, not draft: every checkpoint passes its gates. Maps-red damage went from 65k to 184k and pinnacle from 92k to 304k.
- The reason was a real bug. Jewel sockets were allocated after the notable loop had already spent the whole budget, so the six Ghastly Eyes in the gear list were never socketed and contributed nothing. The gate was measuring a character wearing no jewels.
- Sockets are now allocated first, then notables fill the rest. That changes the tree, which cost cold resistance, so the amulet carries a cold roll to keep all three elements capped.
- The gate report now publishes chaos resistance and the socket count, so the page shows what was actually measured.
- Gates are still labelled uncalibrated: they pass for this build, but the threshold set has not yet been proved against known-good and known-bad reference builds.
- 541 tests.

## 0.51.0 — 2026-11-25

A tree you can actually read, and flasks that fit the step.

- The passive tree opens fitted to the nodes the build took, so a 10-node act-1 plan fills the panel instead of being two-pixel dots in a 20,000-unit constellation. `fit` and `all` switch between the two views.
- Clicking works. Hit targets were wider than the gap between nodes, so a click often opened the neighbour's tooltip; they are now capped below the median node spacing.
- Every node has stats, not just notables: 2,100 of 2,501 nodes answer a click instead of saying "no stats recorded".
- Panning no longer rebuilds 2,500 nodes and 2,879 links on every mouse move, so dragging stays smooth.
- Flasks are sized to each step: medium life at level 12, giant life and greater mana at 28, divine life and hallowed mana at 68, eternal mana at maps. Mana gets its own slot instead of being folded into utility.
- Four new tests hold every bracket to the game's own data: no gem before its required level, no flask before its drop level, a life flask at every step, and a named source for every gem.
- 541 tests.

## 0.50.0 — 2026-11-25

A tree you can read, and gems you can actually hold.

- The passive tree is interactive: wheel zooms, drag pans, and clicking a node shows its stats. The tree is drawn over the full constellation, so a 10-node act-1 plan is visible in context instead of floating in a black box.
- Gem levels are now derived from each gem's own required-level table rather than hand-written. A level-12 step holds level-1 Summon Skeletons because that is what the game allows; the pipeline refuses a step whose gems could not be held yet.
- Every gear slot carries gems at every step, including the non-damage ones: mobility on the boots, offering on the wand, guard skills on the gloves.
- Hovering a gem shows where it comes from: a quest reward for the class, or a quest unlock, with a link to its wiki page.
- Flasks are validated against the base-type drop levels. Early steps use a medium life flask, a small mana flask and the act-2 quicksilver, not endgame flasks.
- Boots always carry movement speed, and chaos resistance joins them at maps. Pinnacle gates on capped chaos resistance.
- 537 tests.

## 0.49.0 — 2026-11-25

The tree looks like a tree, and the gear like an inventory.

- The passive tree is drawn on top of the whole tree, the way the game does it: the constellation faint in the background, taken nodes lit, links between them bright gold, jewel sockets ringed in blue. Node positions come from PoB, exported once to a 250 KB file the page loads on demand.
- The gear section is an inventory sheet instead of a table: weapon and shield on the left, helmet, body, gloves and boots down the middle, rings, amulet and belt beside them, jewels below. Hovering a cell still shows the item.
- Item names use the game colours: magic blue, rare yellow, with a matching border on the slot.
- Boots always carry movement speed, and chaos resistance joins them once the budget reaches maps.
- Gems now cover every armour slot, including the ones that are not damage: Convocation on the shield, Cast when Damage Taken with Immortal Call on the gloves, Flame Dash with Faster Casting and Arcane Surge on the boots, Flesh Offering with Generosity on the wand.
- Pinnacle adds a chaos resistance floor of 75%, because those bosses hit with it.

## 0.48.0 — 2026-11-25

Jewels: sockets on the tree, Ghastly Eyes in the gate.

- Jewels are part of the gate now. The oracle allocates jewel sockets on the tree — each costs a point, so they compete with notables — and sockets them with the jewels the budget allows.
- Budget jewels are Ghastly Eye jewels with one minion damage prefix and one minion attack speed suffix, because those are different affix groups. Two damage lines on one jewel is not an item that exists.
- The guide lists the jewels with the rest of the gear, so you can see what the gate was measured with.
- Early maps improve to 45k damage from 38k, red maps to 55k and pinnacle to 75k. Red maps and pinnacle still miss their floors, so the build stays a draft.

## 0.47.0 — 2026-11-25

A tree planner that counts points, and early maps pass.

- The tree planner picks by value per point instead of walking candidates in file order: one breadth-first pass per iteration gives every reachable notable its distance, and the score is the pattern weight divided by that cost. Minion damage weighs more than life, and life weighs less than travel is worth avoiding.
- The wand carries minion damage at every budget from act 5 on, and the glove slot carries it from the first week — the two places a summoner actually gets it.
- Brutality replaces Minion Speed in the links: the same six links, more damage, which is what the map steps were short of.
- Four of six steps now pass: until 12, until 28, until 68 and early maps. Red maps are at 40k against an 80k floor and pinnacle at 51k against 150k, so the build stays a draft.

## 0.46.0 — 2026-11-25

A guide you can read in order, with honest early gear.

- The guide opens on the first step instead of the last, so you read it in the order you play it.
- The passive tree thumbnail uses the real node positions — PoB derives each node from its group, orbit and angle — instead of one dot per cluster, and it sits on a lighter panel so the shape and links are visible.
- A table of contents sits beside the article on wide screens and above it on phones: step, gate report, tree, gear, gems, flasks, ascendancy, pantheon. The links scroll without touching the build or step in the URL.
- Ascendancy points are shown as four cards in the order you take them, each naming the lab and linking to its wiki page.
- Pantheon is shown as the major and minor god you pick, with the bandit choice beside them.
- Early gear is realistic now: acts 1-4 use magic items with one weak mod (25 life, 12% resistance) instead of budget rares with 60 life and 30% resistance, which nothing drops at level 12. Acts 5-10 get one or two mods.
- Flasks while leveling are a small life flask, a small mana flask and the quicksilver you get from act 2 — not five utility flasks you cannot have.
- Resistances are only judged from act 10 onwards; before that they are negative for everyone, and the gate said nothing useful by measuring it.

## 0.45.0 — 2026-11-25

Steps are leveling brackets, and the step sticks.

- A step is now a leveling bracket: until level 12, until 28, until 68, then early maps, red maps and pinnacle. The separate leveling block is gone — each step shows the gems you level with, the gear, the tree, the flasks and the measured numbers together.
- The step you pick is written to the URL and restored on refresh, so a rewarded link opens on the same step.
- Tooltips open above their anchor. Hanging below the last row made the page grow and produced scrollbars, which hid the tooltip entirely.
- Resistances are judged per step. Path of Building applies the full -60% penalty at every level, so a level 12 character cannot cap resistances and the early steps no longer fail for something nobody does.
- The build now passes until level 12, until 28 and until 68. It still misses damage in maps, so it stays a draft with the failures named.

## 0.44.0 — 2026-11-25

A step-driven guide: tree, gear, gems and flasks that change together.

- Fixed a bug that hid the tree and the gate report: compiling the seeds rewrote the generated build JSON and dropped the verification results. Compiling now keeps the gate report when the seed has not changed, so a rebuild can no longer erase a measurement.
- Fixed the damage figure: PoB calculated whatever skill group came first, so adding a utility group (Desecrate, Flesh Offering) made the build look like it did 705 damage. The oracle now points PoB at the group that holds the main skill.
- The guide is driven by a step picker. Choosing act 5, act 10, early maps, red maps or pinnacle changes the tree, the gems with their levels, the gear and the measured numbers together, because they all come from that checkpoint.
- Gear is shown as a slot grid where the items belong, with a tooltip on hover: base type, item level, budget and every mod. It is the same synthesised gear the gate was measured on, not a different list.
- Gems are grouped per gear slot with levels, a tooltip naming the main skill or support, and a link to the wiki page for each gem.
- Flasks follow the step: leveling flasks while leveling, map flasks in maps, endgame flasks at pinnacle, each with the note that matters.

## 0.43.0 — 2026-11-25

The guide gets a tree, per-slot gems and flasks.

- The guide now shows the passive tree: one plan per checkpoint, drawn from the tree data itself (allocated nodes, their links and the notables), pruned from the endgame tree. Switch checkpoints to see what you have at that point in the game.
- Gems are listed per gear slot — body armour, weapon, shield — instead of one flat list, so you know what goes where.
- Flasks are listed per step: leveling, maps and endgame, with the suffix or craft that matters at each step.
- The checkpoint table stays the gate report: level, budget, damage, life, EHP, max hit and resistances, with every failure named.
- Build data now carries per-slot gems, flasks and tree views, all compiled from the seed YAML and checked by tests: a group per slot, a life flask at every step, a tree view for every measured checkpoint.

## 0.42.0 — 2026-11-25

Build guides, with a gate report behind every number.

- A build guide page exists: `build.html#build=<id>` shows the gate report, leveling brackets, ascendancy order with labs, bandit, pantheon and the build-specific filter link. Every number on it comes from the committed build JSON.
- The gate report is real. Path of Building runs headless in CI: for each checkpoint it plans a tree from the seed, assembles the build with synthesised budget gear, measures damage, life, EHP, max hit and resistances, and compares them against thresholds in `gates.yaml`. Failures are named, never summarised as "failed".
- Gear is synthesised from budget constraints rather than hand-written items, and every item line is checked: PoB drops an unparseable line without saying so, so the pipeline asserts how many mods it parsed per item.
- The Summon Skeletons Necromancer seed is published as a **draft**: it passes act 10 and misses damage at the map checkpoints. That is the honest state until gates are calibrated and repair exists.
- PoB is a development and CI dependency only. Nothing from it ships to the browser.

## 0.41.0 — 2026-11-25

BuildPath, and the first verified build seed.

- Renamed to BuildPath. The site now builds for `/buildpath/`, the repo, the package and every user-facing string follow, and generated filters are named `buildpath-*.filter` with a `# BuildPath` header. Filters written before the rename are still recognised, reported as outdated and offered for cleanup, never treated as foreign files.
- Selecting a filter is required once more, because the in-game dropdown entry changed. With no users yet that is the cheapest it will ever be.
- A new fourth mode, **By verified build**, picks a build seed instead of a gear family. A seed names the class, ascendancy, main skill, leveling gems, ascendancy order, bandit and pantheon, and the filter it generates is named after the build.
- Seeds are hand-written YAML under `src/builds/`, validated against a JSON Schema at build time and compiled to committed JSON, so the browser never parses YAML. A drift test fails if the committed JSON and the YAML disagree, and a second seed for the same skill and ascendancy is rejected.
- The first seed is a Summon Skeletons Necromancer, chosen because it needs no uniques and gets its damage from gem levels. It compiles as a draft until the Path of Building gate report exists.

## 0.40.0 — 2026-11-24

Mana flasks while leveling.

- A fresh character drinks mana flasks as much as life flasks, so while leveling
  they now get the same slot treatment: the same rarity floors, the same
  styling and the same hide below the floor. Endgame profiles still hide them.
- Open product decisions are recorded as settled in the plan: the Standard
  fallback snapshot stays, the ascendancy default families are accepted, and the
  three-entry Scion ladder is confirmed.

## 0.39.0 — 2026-11-24

Polish: a lighter background, labelled inputs and honest docs.

- The loot-simulator background is 574 KB instead of 2 MB, with the same look,
  and the builder preview loads the lighter file too.
- The build-code, build-name and audit-filter inputs now have labels for screen
  readers, and the behaviour audit page is kept out of search results.
- A test fails if anything in src/core imports React, so the framework-free
  boundary is enforced rather than assumed.
- The README describes the builder as it is: current status, the four Vite
  entries, the verified-snapshot folder rule and the release steps.

## 0.38.0 — 2026-11-24

A quieter, safer economy pipeline.

- The daily economy refresh now sends a real User-Agent, times out, retries
  twice, and reuses the previous response when poe.ninja reports nothing
  changed. A malformed response leaves the last good snapshot in place.
- A day without a tier change no longer produces a commit or a pull request:
  tier keys are sorted and the file is only written when something moved.
  Changes land in one rolling PR instead of a new one each day.
- This release carries a fresh economy snapshot with the current league prices,
  so connected filters are reported as preset-stale once.
- The behaviour-audit artifact now contains the whole build, so the downloaded
  page loads its scripts instead of showing an empty shell.
- A test keeps CHANGELOG.md and the in-site changelog in step from 0.20.0
  onwards.

## 0.37.0 — 2026-11-24

Builder fixes across the rule editor and the folder.

- Typing a comma in the class or base-type field no longer deletes it, so a
  second entry can be started. Explicit-mod rules now count as conditions in the
  catch-all, duplicate and summary checks.
- The item test decides in the order the filter writes: the always-on quest and
  veiled blocks first, then My rules, then the preset.
- A custom rule no longer loses its own text and border colours when you switch
  theme, and generator warnings show a count while the generated filter is
  collapsed.
- The build name is applied on blur or Enter instead of rebuilding the whole
  filter on every keystroke. From Scratch reads its own starting action instead
  of always claiming everything is visible.
- Overlap warnings stop listing the quest and veiled safety rules, and two
  explicit-mod rules only overlap when the mod names actually match.
- The folder listing reads only the first 4 KB of each filter, and a blocked
  local storage or a render crash now says so instead of failing silently.
- Loot-simulator parsing handles magic items with a base line and numbers with
  thousands separators, and behaviour-audit deep links decode again.

## 0.36.0 — 2026-11-24

Cluster jewels, unique maps and link safety.

- Large, Medium and Small Cluster Jewels are shown at every rarity. They were
  hidden by every preset, because the jewel slot only targets the build's own
  jewel bases.
- Abyss jewels are shown too, one eye per build family: Hypnotic for casters,
  Ghastly for minions, Murderous for melee, Searching for bows and hybrids.
- Unique maps are always shown with unique styling, whatever the map tier
  cutoff, and Empower, Enlighten and Enhance are shown before any gem quality or
  level gate.
- A 4-link is now kept for normal, magic and rare items while leveling,
  including below the item level floors, and a six-linked unique is never
  hidden by the low-tier unique cutoff.
- Per-unit stacks are priced fairly: the Simulacrum and Timeless splinters and
  Stacked Deck stay visible in strict. Economy overrides are now merged when the
  presets are compiled, so a typo in an override fails the build.

## 0.35.0 — 2026-11-24

Current game data and economy names that actually emit.

- Base item data now comes from the maintained RePoE export (game data
  3.30.0.4.3) instead of a repository that has not been updated since 2022,
  pinned to one export commit so the generated files stay reproducible.
- Bases added since the old data are recognised, including the current league
  gear. The golden filters gain 64 bases; nothing was removed.
- Every economy name is now a valid base type. The Reliquary Keys, Valdo's
  Puzzle Box and the Zorath's Eyes were missing from the registry, so their
  fragment rules could not be written; they emit now. A test keeps every
  economy tier name mapped to a known base type.
- The base-type registry admits only item classes the filter language knows, so
  internal placeholders cannot slip in and a typed base name still has to be
  real.

## 0.34.1 — 2026-11-24

Install help collapses like the other panels.

- The "How to install" section now uses the same chevron as Advanced rules and
  Generated filter, and remembers whether you left it open.

## 0.34.0 — 2026-11-24

Exact matching and safe folder updates.

- Class and BaseType conditions now use exact matching. The game used to match
  them as substrings, so a rule aimed at "Gold" also caught Golden Mask and Gold
  Ring, "Hope" caught Mortal Hope, and "Ring" gave every unique ring the
  top-tier alert. Filters carry filter format 2; existing filters are flagged as
  outdated and one Save brings them to the new format.
- A connected folder can update its outdated filter automatically again, but
  only from a verified snapshot: the builder must still hold the same build and
  My rules the file was written with, the file must still be the exact one
  FilterPath wrote, and the new header must read back as expected. Anything else
  is reported for you to check and save.
- Older custom rules that used partial class names (such as "Swords") are
  expanded to the real classes, and a class that now matches less than before is
  flagged. A rule whose class names are all unknown is disabled instead of
  silently widened.
- Stored and imported rules are repaired rather than discarded: a single name
  becomes a one-item list, numeric text becomes numbers, and a condition that
  cannot be repaired disables just that rule. Share codes are size-limited on
  both ends, so a hostile code cannot expand without bound. Existing build codes
  keep working.
- Importing a code over a build that already has My rules asks before replacing
  them.
- The item preview treats currency, gems and divination cards as normal-rarity
  items and reports missing sockets, links, quality and stack size the way the
  game does.

## 0.33.2 — 2026-11-24

Loot simulator links open the right rule.

- "Shown by rule #N" and "Create custom rule" in the loot simulator now work when
  Advanced rules is collapsed: the section opens first, then the builder
  scrolls to the rule or to the prefilled editor.
- "Shown by rule #N" now opens the rule that actually decided the item. It
  used to land one or two rules off once My rules were present, and counted
  disabled or skipped My rules that the filter leaves out.

## 0.33.1 — 2026-11-24

Safer folder sync and custom rules.

- "Remove N outdated" no longer deletes filters FilterPath did not write. A file
  counts as FilterPath's only when its name starts with filterpath- and its
  header says FilterPath wrote it. Newer files, the current file and .bak copies
  FilterPath did not write are never touched, and the confirmation lists every
  file it will remove.
- Outdated filters in the connected folder are no longer rewritten
  automatically. The builder tells you the current file is outdated; check the
  build and press Save to update it (the old file is kept as .bak).
- A custom rule whose base types are all unknown, or whose list is empty, is no
  longer written as a block that hides everything. It is left out of the filter,
  and the rule editor says why and names the unknown base types.
- Custom rules from build codes or saved data are checked before they reach the
  filter. A rule the game cannot read is left out with a warning instead of
  breaking the whole filter or crashing the builder; comments lose characters a
  filter cannot hold.
- Minimap icon and beam colours follow GGG's list (Grey, plus Brown, Orange and
  Pink).
- If an earlier version already turned one of your rules into a bare Show or
  Hide, check My rules: such a rule now matches every item, as it did before.

## 0.33.0 — 2026-11-23

Automatic folder checks and meta grouping.

- A connected filters folder is now checked for read/write access automatically
  when it is restored after a refresh, so the access badge and read-only hint are
  accurate without pressing Test access.
- By meta build can now group skills by family or by seed weight. The seed-weight
  view puts the most popular skills first and shows each skill's family.

## 0.32.0 — 2026-11-22

Always show veiled items.

- Veiled items are now always shown, in leveling and endgame, whatever the build
  or strictness. They get their own magenta text, border and background in every
  theme, with no alert sound or minimap icon.
- The rule matches the game's explicit mod names containing "Veil", so it catches
  "Veiled" and the legacy "of the Veil" variants without false positives.
- The behaviour audit gains a veiled rare bow case, and the golden filters and
  summary are regenerated (one more visible drop everywhere).

## 0.31.0 — 2026-11-22

Silent leveling gems, and a stricter leveling gate.

- Gems no longer play an alert sound while leveling, in soft, strict and uber.
  Endgame gems keep their alert.
- In leveling strict, gems now show only if they have 5% quality or more, or an
  item level of 10 or more. Plain gems from the earliest areas are hidden.
  Leveling soft still shows every gem, and leveling uber keeps its quality-5
  gate.

## 0.30.0 — 2026-11-22

Hide Iron Rings on minion builds.

- Iron Rings are now excluded on minion builds, in every phase and strictness.
  Iron Ring's physical attack implicit is useless to a summoner, so rare and
  lower rings are hidden for the minion family, the Necromancer and minion meta
  builds.
- Unique Iron Rings (such as Andvarius) and attack builds that want the base are
  unaffected.

## 0.29.0 — 2026-11-22

Always show Labyrinth Treasure Keys.

- Labyrinth Treasure Keys (Item Class: Labyrinth Items) are now built-in quest
  items in every filter. They are shown with the quest styling, an alert sound
  and a green minimap dot, even in From Scratch hide-all.
- RePoE does not ship the Treasure Key base, so it is a reviewed entry in the
  base-type registry, checked against the game's own item text.

## 0.28.0 — 2026-11-22

Collapsible panels and resuming saved filters.

- The Generated filter window is now collapsible, exactly like Advanced rules.
  Both sections start collapsed and remember whether you opened them, so the
  layout stays the way you left it.
- A chevron in each collapsed section shows that it can be opened, and it turns
  to point down while the section is open.
- The Generated filter copy button is now a copy icon on the right of the
  header, next to the Rules, Bases and Lines counts and separated by a thin
  divider. It shows a check mark while the filter text is on the clipboard.
- Opening an empty builder now offers to resume what you already have: builds
  saved in this browser, and filters in a folder you connected earlier (grant
  access to list them).
- Each FilterPath filter in the connected folder has a Delete button next to
  Load, with a confirmation prompt, that removes the file and its .bak copy.

## 0.27.0 — 2026-11-22

Your last good filter, and one build code.

- Clicking the FilterPath title now starts a new, empty filter instead of
  jumping to a preset. Nothing is selected until you pick a way to build.
- A Reset button appears next to the "unsaved changes" badge and returns to the
  last saved state. Reloading the page, or leaving and coming back, does the
  same: unsaved edits are discarded and your last saved build is restored.
- Your last saved build is remembered on the device, so reopening the site
  brings it back. It is only updated when you download, write, save, update,
  import or load a build.
- Every FilterPath file now carries its build selection in the header, and each
  filter in the connected folder has a Load button, so you can switch to another
  saved filter exactly as it was generated.
- The builder keeps a single build code: Copy code and Import code both carry
  the whole build, including My rules. The separate share link and rules-only
  code are gone, and the Generated filter window has its own Copy button.
- Advanced rules is collapsed by default and shows how many locked preset rules
  and how many My rules the build has.

## 0.26.1 — 2026-11-22

One name for the loot simulator.

- The loot simulator is now called the same thing everywhere. The builder and
  audit nav links read "loot simulator" instead of "demo", and the builder
  preview caption reads "Open loot simulator". The redundant "Open loot
  simulator" button in the preset card is gone, since the preview card below it
  already links to the same place.

## 0.26.0 — 2026-11-22

Live loot preview in the builder.

- The builder now shows a small loot preview under the preset card. It uses the
  same rules and label styling as the loot simulator, so switching the theme,
  phase or strictness updates it in place. Click the preview to open the full
  simulator, where items can be pasted and inspected.

## 0.25.1 — 2026-11-22

Remove the sound-pack option.

- Removed the sound-pack selector. Filters always use the game's built-in alert
  sounds and the loot simulator keeps its chime preview, so nothing has to be
  downloaded or placed next to the filter.

## 0.25.0 — 2026-11-22

Themes and sound packs.

- Filter themes now share one structure: Rarity is the base and every other
  theme only swaps the colours. Added High contrast, Muted, Catppuccin, Dracula,
  Nord, Solarized Dark and Tokyo Night; old `classic` links open as Rarity.
- Quest items get a dark amber background, and Mirror of Kalandra and Divine Orb
  get a vivid chase box with dark text and a `PlayEffect` beam so they stand out
  immediately.
- Sound packs change the alert sounds. Default keeps the game's built-in sounds,
  while Super Mario, Street Fighter, Loom and Commodore 64 emit
  `CustomAlertSoundOptional`. Drop the matching `fp-*.mp3` files next to your
  filter and the loot simulator reads the same files for 1:1 playback.
- The minion family and the Necromancer now show only Leather Belt. The other
  belt bases are hidden and unique belts stay visible.

## 0.24.3 — 2026-11-22

Fix filters failing to load on stale custom rules.

- A custom rule that still listed a base the game has dropped (for example a
  preset rule copied before the last fix) made the whole filter fail to load.
  The generator now drops unknown base types and the stored rules are cleaned
  when loaded, so the editor shows the same rule the filter uses.

## 0.24.2 — 2026-11-22

Fix filters failing to load on removed base types.

- Generated filters no longer list seven base types the game has dropped or
  renamed, which made the client refuse the whole filter with "no base types
  found matching": Gauche, Sinistral and Southswing Gloves, Taxing, Gruelling
  and Debilitation Gauntlets, and Serpent Wand. The registry now strips them via
  a reviewed removal list, checked against the game's own item data.

## 0.24.1 — 2026-11-22

Hide the regen amulets in minion presets.

- The minion family and the Necromancer now hide normal, magic and rare Coral,
  Marble and Blue Pearl Amulets, whose life and mana regen implicits a summoner
  cannot use. Unique amulets stay visible.

## 0.24.0 — 2026-11-22

Custom-rule overrides and loot-simulator deep links.

- Two identical My rules are now named by number in the warning.
- Each custom rule shows which preset rule it overrides, with a click to jump
  to and highlight it.
- Writing the `.filter` counts as saved, so the "unsaved changes" badge clears
  on Download, Write file now, Save build or Update.
- Overwriting a FilterPath filter no longer asks; the previous version is still
  kept as `.bak`.
- The loot simulator can jump to the rule that decided a drop, and open the rule
  editor pre-filled from the item.

## 0.23.0 — 2026-11-22

Hide small gold piles.

- Gold piles below a per-strictness threshold are hidden, so only the larger
  piles keep a label; the floor rises from Soft to Uber (leveling 10/20/50,
  endgame 50/100/200). Gold is auto-collected, so a hidden pile only loses the
  ground label.

## 0.22.0 — 2026-11-22

League first, stale-filter cleanup and more chips.

- The league is now the first choice, at the top of the builder; the current
  league stays preselected and Standard is the fallback.
- A connected filters folder can remove its outdated FilterPath filters, along
  with their `.bak` copies, in one click.
- The rule editor chips now cover every equipment slot plus one-hand weapons.
- A behaviour audit page runs a labelled drop catalog through the real matcher
  for every build, with the outcomes pinned in tests and a golden summary.

## 0.21.0 — 2026-11-22

Soft / Strict / Uber, graded maps and the new ascendancies.

- The three strictness tiers are now Soft, Strict and Uber. Old share links and
  saved builds keep working.
- Maps are graded by tier — T15 over T14 over T11 — and divination cards and
  fragments now hide their low tiers as strictness rises.
- Warden (Ranger), Luminary and Reliquarian (Scion) replace Raider, and the
  Covens seed gains the ten missing skills.

## 0.20.0 — 2026-11-22

Preset tiers, currency tiers and folder help.

- The three strictness tiers now step clearly: Normal, Strict and Very Strict
  raise the white and blue item-level floors, and only the build's own bases are
  shown. Normal is the loosest (a beginner default); Very Strict keeps only
  high-ilvl bases.
- Magic flasks are visible again in endgame, where the all-Magic hide used to
  remove them, and 4-links show in every leveling preset and in Endgame Normal.
- Very Strict keeps tier-2 currency — Chaos, Alchemy, Vaal, Regal, Fusing and the
  rest — and hides low-tier uniques instead of over-hiding orbs.
- The economy tier lists now actually apply, so Strict no longer drops good
  currency: only the vendor tier (scrolls, transmutes, catalysts) is hidden.
- The builder drops the unusable "Folder path (reference)" field; the Windows
  and Linux filter paths now sit inside the How to install section.

## 0.19.1 — 2026-11-22

Hide Cloth Belt in the Minion family preset.

- The Minion family preset now hides normal, magic and rare Cloth Belts, matching
  the Necromancer ascendancy. Unique Cloth Belts remain visible.
- The exclusion moved from the Necromancer ascendancy to the Minion family, which
  is the default preset and the one the Necromancer actually uses.

## 0.19.0 — 2026-11-22

Category backgrounds and build-specific base exclusions.

- The Rarity theme now uses category backgrounds: S-tier orbs get deep magenta,
  best jewels violet, divination cards navy, quality flasks emerald, fragments
  amber, gems teal, jewels indigo and league viscera burnt orange.
- Divine Orb and Mirror of Kalandra are S-tier; high-value unique bases share the
  S-tier backdrop, while best jewels keep their own violet.
- Category colours only restyle items the preset already shows; visibility is
  unchanged. High contrast and Muted stay uniform.
- Necromancer builds now exclude Cloth Belt, whose stun-threshold implicit a
  summoner cannot use. Unique Cloth Belts remain visible.
- Caster builds, including Elementalist, now exclude Iron Ring, whose physical
  attack implicit is useless for spells. Unique Iron Rings remain visible.
- The demo pool and item parser accept league Viscera drops, which have no
  Rarity line.

## 0.18.2 — 2026-11-22

Hide Gold Rings while leveling.

- Gold Ring, the Item Rarity base, is hidden in Leveling Normal, Strict and Very
  Strict.
- Normal, Magic and Rare Gold Rings are hidden; unique Gold Rings such as
  Andvarius remain visible.
- Endgame is unchanged: an ilvl 80+ Gold Ring can still show if the rare floor
  allows it.

## 0.18.1 — 2026-11-22

Paste currency items into the demo.

- The item parser now accepts `Rarity: Currency`, `Gem` and `Divination Card`,
  so orbs no longer fail with “No item blocks found”.
- `Stack Size` lines such as `1/20` now parse as the current stack (`1`) instead
  of an invalid number.
- Divine, Exalted, Chaos and Regal orbs can be pasted into the demo and item
  tester; their matching rule and alert are used.
- The demo pool now includes Divine, Mirror, Exalted, Chaos and Regal orbs.

## 0.18.0 — 2026-11-22

Demo click sounds.

- Clicking an item in the loot simulator now plays the alert from its matching
  filter rule.
- Quest items, named orbs, uniques, currency and other rules with an alert are
  audible; rules without an alert stay silent.
- The demo synthesises short chimes approximating the game’s built-in sounds
  rather than shipping GGG audio files.
- Added a Sound toggle next to Show hidden; the preference is remembered.

## 0.17.0 — 2026-11-22

Quest alerts and named orb sounds.

- Quest items always show and play the default alert (sound 1, volume 300),
  even in a From Scratch hide-all filter.
- Chaos, Exalted, Divine and Mirror of Kalandra use the game’s built-in Sh voice
  lines: `ShChaos`, `ShExalted`, `ShDivine` and `ShMirror`.
- The named orb rules still respect the currency tier cutoff, so Chaos stays
  hidden on Very Strict.
- Quest items are parsed by the item tester and demo, with a green Quest label
  colour.

## 0.16.0 — 2026-11-22

Stable filter filenames and preset auto-sync.

- Filter filenames no longer include the version:
  `filterpath-<name>-<phase>-<strictness>.filter`. From Scratch uses
  `hide-all` / `show-all`.
- The filter header now records the preset hash, so the site can tell whether a
  filter file was built from older presets.
- When the connected filter file is stale, the site updates it automatically
  (keeping a `.bak`) and shows “Your filter was updated with the latest
  presets.”
- Saved builds and imported codes with an older preset hash show a refresh
  notice; the preview always regenerates with the latest presets.
- Existing versioned files need one download to create the stable filename;
  after that, preset updates sync automatically.

## 0.15.3 — 2026-11-22

Browser-specific folder guidance.

- Only Brave gets the `brave://flags/#file-system-access-api` instructions.
- Chrome, Chromium and Edge get a “should be supported” message with
  policy/extension checks and no flag.
- Firefox and Safari get a “use a Chromium browser or download” message,
  because neither implements the API.
- Unknown browsers get the Brave flag plus the general support summary.

## 0.15.2 — 2026-11-22

Brave flag guidance everywhere.

- The `brave://flags/#file-system-access-api` instructions now appear for every
  unsupported browser, even if Brave detection fails.
- Copy and Reload actions sit together in the amber browser-support callout.
- README now has a Folder writing browser support section for Chrome, Chromium,
  Edge, Brave, Firefox and Safari.

## 0.15.1 — 2026-11-22

Brave folder-writing guidance.

- Brave disables the File System Access API by default; the folder panel now says
  so instead of a generic “download only”.
- Added the exact flag, a Copy `brave://` flag button and a Reload after
  enabling button.
- Other unsupported browsers now point to Chrome, Chromium or Edge and keep the
  download fallback.

## 0.15.0 — 2026-11-21

Rarity-first default colors.

- Replaced the slot-colored Classic theme with a Rarity theme: gear text and
  borders follow Normal, Magic, Rare and Unique instead of
  weapon/armour/accessory.
- All gear uses a black background; Magic is blue, Rare is yellow and Unique is
  orange.
- Currency is default gold, divination cards pale blue, gems teal, maps tan and
  map fragments gold.
- Six-socket rules are split by rarity so a six-socket item also gets its
  rarity color.
- High contrast and Muted remain; Muted now uses a black background.

## 0.14.5 — 2026-11-21

Leveling Strict hides everyday Magic gear.

- Leveling Strict now hides Magic gear below item level 80.
- Magic items on a base the build allows still show at ilvl 80+, as a crafting
  or upgrade outlier.
- Wrong-base Magic items stay hidden even at ilvl 80+.
- This hides the reported ilvl 43 Magic Topaz Ring while keeping the 80+
  exception.

## 0.14.4 — 2026-11-21

Seed data is labelled honestly.

- Meta snapshots now declare `provenance: seed` or `provenance: captured`.
- Seed snapshots show “Curated seed updated <date>”, call the numbers seed
  weights, and no longer claim measured percentages.
- Captured snapshots keep “Captured <date>” and measured percentages.
- PLAN records that a real poe.ninja builds capture is blocked and that My rules
  are the resolved overlay mode.

## 0.14.3 — 2026-11-21

Hide wrong-base gear inside used classes.

- Items in a used class but the wrong base type are now hidden, e.g. strength
  helmets and strength/dexterity body armours in the minion preset.
- Leveling 4+ link highlights are limited to the build’s usable slots and bases;
  a 4-link two-hand sword no longer appears in a minion filter.
- Unmatched items still default to visible, so the junk rules now include a
  base-level remainder hide for restricted classes.
- Added regression items: rare sceptre, one-hand sword, thrusting sword, magic
  strength helmet, magic strength/dexterity body armour and a 4-link two-hand
  sword.

## 0.14.2 — 2026-11-21

Hide rares in unused slots.

- Rare items in slots the build does not use are now hidden at every phase and
  strictness, not only Endgame Very Strict.
- This removes noise such as rare sceptres and one-hand swords from the minion
  preset while keeping rare wands, shields and other used slots visible.
- Unmatched items still default to visible; the added hide rule closes that gap
  for unused equipment classes.

## 0.14.1 — 2026-11-21

Composed section presets.

- Filter presets are now composed from named section presets: gear, gems,
  currency, maps, uniques and junk.
- Section values and generated filters are unchanged; the UI still exposes one
  global strictness.
- Each section preset has a stable id such as `preset-gems-endgame-strict` for
  tests, debugging and future section-specific tuning.

## 0.14.0 — 2026-11-21

Template coverage badges.

- Templates show an “In preset” badge when the current preset already guarantees
  the same outcome.
- Coverage respects phase and strictness: T15 maps are not covered while
  leveling, and quality-gem and top-currency cutoffs change with strictness.
- Six sockets count as covering six links, because a six-link always has six
  sockets.
- Clicking an “In preset” template still adds a copy so you can override its
  styling, with a notice explaining it is redundant.

## 0.13.1 — 2026-11-21

Reference folder path field.

- Added a Folder path field for pasting the filters folder location, with Copy
  and Use suggested path buttons.
- The field is reference-only: browsers cannot grant access to a typed path, so
  Choose folder still connects the folder.
- The picker tip explains Ctrl+L on Linux, the address bar on Windows and
  Cmd+Shift+G on macOS.
- Pasting a path that stops at Documents now warns that the game folder is
  My Games/Path of Exile inside it.

## 0.13.0 — 2026-11-21

Filter names, folder writing and save updates.

- Filter files now use
  `filterpath-<name>-<phase>-<strictness>-<version>.filter`. From Scratch uses
  `hide-all` or `show-all` instead of phase and strictness.
- The build name is optional: empty names fall back to a readable slug from the
  selection, e.g. `minion` or `lightning-arrow-deadeye`.
- A typed name changes the filename and demo label immediately, before saving.
- The builder and demo both show the exact filter being edited.
- Download writes into the connected filters folder first, asks before
  overwriting, and falls back to a browser download.
- The folder panel detects Windows, Linux/Proton or macOS and shows the matching
  path first; the other platform stays behind a disclosure.
- Choosing another folder runs a read/write probe and reports permission
  problems, with a copyable `chmod` hint on Linux and folder-permission steps on
  Windows.
- Saved builds show an Update button next to Load/Delete for the loaded build;
  Save creates a copy.

## 0.12.0 — 2026-11-21

Advanced rules rework and From Scratch mode.

- The preset is locked and never cloned. My rules are evaluated first; copy
  individual preset rules or whole groups to override them.
- Rebuilt My rules editor: item classes, base types, quick attribute/slot
  chips, rarity, ilvl range, sockets, links, quality, stack, map tier,
  Continue, style, search and drag reordering.
- Added predefined templates: uniques, 6-links, T15 maps, quality gems, top
  currency, top divination cards, ilvl 80 rares and hide normal/magic gear.
- Added From Scratch mode with Hide everything or Show everything; phase and
  strictness are hidden there.
- Added conflict warnings, an item test box, rules-only share codes, and
  full-build code import/export.
- My rules follow the selected build, so changing phase, strictness or theme
  keeps them.
- Saved builds store selection + My rules only; presets always regenerate. Old
  whole-set clones and saved builds are discarded with a notice.
- Share links that carry a build code now restore the build instead of dropping
  the code.
- Clicking the FilterPath title resets the filter, with a confirmation when
  there are unsaved changes.

## 0.11.2 — 2026-11-21

Steam library-aware filter paths.

- Folder guidance now explains that `steamapps` lives inside each Steam
  library, not the home folder.
- Shows the default Proton path, an extra-library example, and a `find` command
  to locate the prefix.
- Clarifies that `.filter` files go directly into
  `Documents/My Games/Path of Exile`, with no `filters` subfolder.
- Updates the builder install steps with the same wording.

## 0.11.1 — 2026-11-21

Demo capture, build codes and merged saving.

- Ctrl+V on the demo immediately imports a valid item block; Clear pasted was
  removed.
- Demo labels use independent random X and Y with overlap avoidance, and
  Randomize draws a new subset.
- The demo follows the latest builder selection through BroadcastChannel and
  session fallback.
- Copy code carries the selection and rules; Import code restores the whole
  build. The JSON file picker and duplicate share-code panel are gone.
- Saved builds store custom rule deltas, rebase them onto the latest presets,
  and flag unsaved changes; refreshing warns first.
- Save build and the filters folder are merged: local save plus file write when
  a folder is connected.
- Folder guidance covers Windows and Proton paths, allows any folder, and
  offers a download fallback.
- The league dropdown uses a compact custom chevron.

## 0.11.0 — 2026-11-21

Directory sync.

- Save the filter directly into the PoE filters folder in Chromium browsers.
- The folder handle is remembered in IndexedDB; write permission is requested on
  demand.
- Lists existing .filter files with their FilterPath version and flags stale
  files.
- Overwrites ask for confirmation and keep the previous contents as
  `<name>.filter.bak`.
- Never deletes or modifies unrelated files; Firefox and Safari keep the
  download flow.

## 0.10.2 — 2026-11-21

Demo replaces the builder preview.

- Removed the inventory preview from the builder; the loot simulator is now the
  single preview surface.
- Demo labels spread across the full background height and randomize on load and
  on Randomize.
- Hovering a demo label opens the game-style item tooltip automatically;
  tapping pins it on touch.
- Removed the redundant strictness explanation block.
- Deleted the unused paper-doll and icon code.

## 0.10.1 — 2026-11-21

Meta picking, import code, random drops and item tooltips.

- Meta mode: any skill can be picked across families; only the ascendancies
  recorded for that skill are offered, with their snapshot share.
- Renamed the filter copy button to "Copy filter" and reduced advanced import to
  a single "Import code" field; the JSON file picker is gone.
- The loot simulator randomizes a fresh subset of drops on load and on
  Randomize; pasted items are highlighted as new.
- Clicking an item in the inventory preview opens a game-style tooltip with
  requirements, sockets and the matching rule.
- Inventory tiles now show rarity labels and stronger rarity borders.
- Removed per-section strictness; one global strictness applies to the whole
  filter.

## 0.10.0 — 2026-11-21

Economy tiers and the daily refresh.

- Filter rules now use poe.ninja economy tiers for currency, fragments,
  divination cards and high-value unique bases.
- Tiering converts chaos to divine, filters names to valid BaseTypes, and falls
  back to static lists when data is missing.
- Hand-written overrides in `src/presets/poe1/filter/global-presets.yaml` always win.
- A daily GitHub Actions workflow refreshes the snapshot and opens a PR when
  tiers change; manual dispatch is available.

## 0.9.1 — 2026-11-21

Game-like loot simulator and always-on sections.

- The loot simulator now uses an original game-like ground background.
- Drops are scattered as overlapping in-game-style labels, with a Scatter
  button.
- Clicking a label shows the matching rule and reason.
- Removed the section toggles: all sections are always included, and advanced
  clones control overrides.

## 0.9.0 — 2026-11-21

Themes, per-section strictness and saved builds.

- Added three filter themes: Classic, High contrast and Muted.
- Per-section strictness for gear, gems, currency, maps and uniques; the global
  choice still sets all five.
- Saved builds in localStorage, with load and delete.
- Theme and section strictness round-trip through share links and clone keys.
- The filter header records non-default section strictness.

## 0.8.0 — 2026-11-21

Loot simulator, style editing and share links.

- Added a loot simulator page that shows drops with their filter labels.
- Paste item text from the game to add it to the simulation; parses class,
  rarity, base, item level, sockets, links, quality, stack size and map tier.
- Per-rule style editing: text, border, background, font size and alert sound.
- Share codes can now be copied as a link; opening the link imports the clone
  automatically.
- The builder header links to the simulator with the current selection.

## 0.7.0 — 2026-11-21

Advanced rules, locked presets and clones.

- Every generated rule is shown in a locked, section-grouped pane.
- Whole-set clones are stored in localStorage and replace the generated rules
  for that exact selection.
- Rule editor: enable, reorder, duplicate, delete, change action, comment,
  rarity, item level and Continue.
- New rules can be built from DEX/STR/INT requirement chips, Head, Weapon 2H and
  Weapon ranged.
- RePoE base data now keeps attribute requirements for accurate chips.
- Export/import JSON and compressed share codes, capped at 8 KB with a file
  fallback.
- Stale clones warn when the locked preset changes and never merge silently.

## 0.6.0 — 2026-11-21

Independent family, ascendancy and meta modes.

- Replaced the cascade with three independent modes: by family, by ascendancy
  and by meta build.
- Ascendancy mode uses a default family loadout, e.g. Juggernaut two-hand axe
  or Deadeye bow.
- Meta mode lists every snapshot skill grouped by family, then the ascendancy.
- Presets moved to YAML under `src/presets`, compiled to JSON with JSON Schema
  validation.
- Mode-aware file names and share links; old cascade and archetype links still
  resolve.
- `meta:add` now edits YAML and rebuilds the compiled presets.

## 0.5.0 — 2026-11-21

Inventory preview with original icons.

- Added a paper-doll preview: weapon, offhand, all four armour slots, belt,
  amulet, two rings, jewel and two flasks.
- Added the 12 x 5 inventory grid with representative drops, including the
  reported leak cases.
- Original FilterPath SVG icons per equipment and loot class; no GGG art.
- Tapping a tile shows the matching rule, its index and whether it is shown or
  hidden.
- Shown/hidden counts and a show-hidden toggle make strictness changes visible.
- Moved the full-width preview above the generated filter text.

## 0.4.0 — 2026-11-21

Family, skill and ascendancy selection.

- Replaced the flat 12-build grid with three steps: family, skill, ascendancy.
- Added a league selector with Covens and Standard snapshots, 20 skills each.
- Mapped all 19 ascendancies to armour, shield and jewel tags.
- Skills own weapon and offhand; two-handed skills drop the offhand.
- Compact file names such as `FilterPath-v0.4.0-necromancer-summon-skeletons-lev-normal.filter`.
- Old archetype share links resolve to the closest new selection.
- Added the manual `meta:add` CLI, schema tests, a PR validation workflow and a
  monthly refresh reminder.

## 0.3.1 — 2026-11-21

Changelog page and selection plan.

- Fixed the changelog link by serving `changelog.html` as a separate page.
- Documented the three-step selection model: family, then skill, then ascendancy.
- Recorded the remaining open plan items and the M2e acceptance criteria.

## 0.3.0 — 2026-11-21

Changelog, matcher and leak proof.

- Added the in-site changelog with releases and commit links.
- Added a rule matcher shared with the generated filter, as groundwork for the
  inventory preview.
- Added regression fixtures for the four items reported as leaking.
- The download panel now shows the exact in-game filter name.
- Install notes now explain that online filters and local files are separate.

## 0.2.0 — 2026-11-21

Versioned filters and safer BaseType names.

- Filter header and file name now include the build version and filter format,
  e.g. `FilterPath-v0.2.0-necro-minions-leveling-strict.filter`.
- Added `known-base-types.json`; every emitted `BaseType` is validated in CI.
- Removed unique names from `BaseType` rules (the client rejects the whole
  filter on an unknown name).
- Corrected the install path to `Documents/My Games/Path of Exile`, including
  the Proton prefix variant.
- Recorded the M0–M1 incident log and planned the inventory preview and
  directory sync.

## 0.1.0 — 2026-11-21

First working generator.

- 12 archetypes across all 7 classes, leveling and endgame presets.
- Normal, Strict and Very Strict.
- Gear, gem, currency, map/fragment and unique sections with toggles.
- Deterministic emitter, syntax validator and golden filters.
- URL-hash sharing, download, copy and a mobile action bar.
- GitHub Pages deployment with tests in CI.
