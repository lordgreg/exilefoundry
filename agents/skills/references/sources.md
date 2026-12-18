# Build evidence sources

Shared by the build generator and guide reviewer skills. Read it before
generating or reviewing a guide.
Schemas and validators still define what the repository accepts;
[AGENTS.md](../../../AGENTS.md) governs integration and release.

## Rules

- Read individual public pages manually. No bulk crawling, pagination loops,
  embedded data feeds, undocumented endpoints, authenticated sessions or
  login-gated data.
- Do not scrape character ladders, GGG APIs or poe.ninja. A single manual page
  view is allowed; automated extraction is not.
- If a site presents a bot challenge, read it in a normal browser. Do not bypass
  it.
- Record the source metadata for every claim: game, patch/league, ladder mode,
  URL, author or account/character, rank and level when relevant, date read and
  what the source supports.
- Match the repository's pinned patch. A source from another patch may inform a
  comparison but is not proof for the pinned patch; label the difference.
- Use at least two independent references that agree for gear, gem and tree
  claims. If they disagree or are missing, write `UNKNOWN` and give a fallback.
- Public guides and ladder characters are dated editorial evidence, not proof of
  power. Do not add popularity, "top 10" or meta-share claims.
- Do not copy one guide or character verbatim. Re-author the tree, gear names,
  rolls and pathing.

## Path of Exile 1

| Role | URL | Use |
|---|---|---|
| Official ladder | https://www.pathofexile.com/ladders | Current league and mode (Softcore/Hardcore, SSF, Ruthless); class filter; open a character to inspect its profile |
| Ladder build index | https://poe.ninja/poe1/builds | Manual view of ladder characters and time-machine snapshots |
| Wiki | https://www.poewiki.net/ | Mechanics, gems, items, quests and patch history |
| Database | https://poedb.tw/us/ | Mods, base items, skill and monster data |
| Guides | https://maxroll.gg/poe/build-guides | Dated authored guides with PoB imports |
| Guides | https://www.poe-vault.com/guides/builds-for-path-of-exile | Class and ascendancy build guides |
| Guides | https://mobalytics.gg/poe/builds | Manual view only |
| Archive | https://poebuilds.cc/poe1 | Indexed YouTube build guides with PoB links |
| Archive | https://pobarchives.com/builds | Parsed Path of Building archives |
| Forums | https://www.pathofexile.com/forum | Official class subforums (Duelist `/40`, Ranger `/24`, Witch `/22`, ...) |
| PoB codes | https://pobb.in/ | Shared Path of Building codes linked from the sources above |

## Path of Exile 2

| Role | URL | Use |
|---|---|---|
| Official ladder | https://pathofexile2.com/ladders | Current league and mode; open a character to inspect its profile |
| Ladder build index | https://poe.ninja/poe2/builds | Manual view of ladder characters |
| Wiki | https://www.poewiki.net/wiki/Path_of_Exile_2_Wiki | PoE 2 mechanics, gems, items and patch history |
| Database | https://poe2db.tw/us/ | PoE 2 mods, base items and skill data |
| Guides | https://maxroll.gg/poe2/build-guides | Dated authored guides |
| Guides | https://mobalytics.gg/poe-2/starter-builds | Manual view only |
| Archive | https://poebuilds.cc/poe2 | Indexed YouTube build guides with PoB links |
| Archive | https://pobarchives.com/builds | Parsed Path of Building archives |
| Forums | https://www.pathofexile.com/forum/view-forum/2216 | Official PoE 2 build discussion |
| PoB codes | https://pobb.in/ | Shared Path of Building codes linked from the sources above |

Never substitute PoE 1 sources or data when working on a PoE 2 guide, or the
reverse. `poebuilds.cc` and `pobarchives.com` cover both games; choose the game
filter explicitly.

## Reading the ladder

Top-ladder characters are usually level 100, experience-ranked and min-maxed.
Many use a tree re-created after leveling, high-level or awakened gems, expensive
or mirrored gear, timeless and cluster jewels, and content-specific setups.

Use them as directional evidence for:

- the main skill, ascendancy and weapon or gear archetype;
- keystones, notables and tree clusters the build converges on;
- support links and mandatory interactions;
- defensive layers, reservation and attribute fixes;
- endgame breakpoints and upgrade order.

Do not use them as:

- the leveling route or an early-map tree;
- a starter budget or a cost estimate for the guide;
- proof of damage, survivability or popularity;
- a character or guide to copy verbatim.

A late respec is common: the visible tree may be impossible to level with or may
only fit at level 100. Compare an early snapshot or a dated guide before assuming
the tree is a valid progression path.

## Checking the ladder for one guide

Owner-supplied captured evidence directories are permitted local evidence for
PoE 2. Keep the raw capture directory outside Git and pass its path to the
generator's import command; do not turn it into automated scraping, loops, CI
jobs or API calls.

1. Identify the guide's main skill, ascendancy and intended league mode.
2. Open the official ladder for the current league and mode. Filter by class;
   confirm the ascendancy on the character profile.
3. Inspect several top characters using the main skill, not only rank 1.
4. Note level, ascendancy, tree direction, gem links, key uniques, defensive
   layers and anything that looks content-specific or party-specific.
5. Compare with a lower-level or time-machine snapshot and at least one dated
   guide to separate a real progression path from a late respec.
6. Keep core mechanics and cheap enabling items. Mark luxury gear as aspirational
   and give a fallback.
7. Record the evidence and author the guide independently.

## Prohibited

- Automated ladder or character scraping, including CI jobs, loops and pagination
  crawls.
- GGG or poe.ninja APIs, undocumented endpoints, internal feeds and data dumps.
- Authenticated sessions, account cookies or login-gated character data.
- Presenting ladder share or guide views as power, popularity or a "top 10".
- Copying one source's tree, rare item names, rolls or prose.
