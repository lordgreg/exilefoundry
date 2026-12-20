# Legal and disclaimers

ExileFoundry is an independent, non-commercial community tool for Path of Exile players.

## Non-affiliation

ExileFoundry is **not affiliated with, funded by, or endorsed by Grinding Gear Games**. All game-related names, item names, ascendancies, and mechanics referenced in guides and loot filters belong to their respective owners.

This non-affiliation notice remains visible in the ExileFoundry user interface alongside data-source attribution for RePoE and poe.ninja.

## No warranty

ExileFoundry is provided "as is", without warranty of any kind, express or implied, as stated in the the MIT Licence. While build guides are compiled and validated and loot filters are validated against a known `BaseType` registry, game patches, client updates, and edge cases can still affect in-game behaviour.

When using folder writing via the File System Access API, ExileFoundry verifies file snapshots and writes `.bak` backups before replacing a connected filter, but you remain responsible for keeping backups of any custom filters in your game directory.

## Illustrative PoE 2 item art

Some Path of Exile 2 guide inventory slots show original AI-generated artwork labelled **AI generated**. These images illustrate a slot and defensive or weapon archetype; they are not official game art and may not match the exact item's appearance. Gems without official artwork use original per-gem SVG glyphs instead. See [Licensing](./licensing.html) for provenance.

## Editorial ratings are not guarantees

- **Gate validation** confirms only that a build met the published numeric floors under a pinned configuration and synthesised gear budget.
- **Editorial ratings** (`tankiness`, `singleTarget`, `clear`, `cost`, `leveling`) and `C/B/A/S/S+` medals reflect reviewed editorial judgement at the time of assessment, not a guarantee of in-game performance, boss-kill speed, or league-start viability.
- **Beta capabilities** — Path of Exile 2 filter features marked as beta rely on assumed capabilities that have not yet completed full live-client verification.

## Economy data

Economy-based currency, divination card, and unique item tiers are compiled at build time from **poe.ninja** snapshots. Prices in live Path of Exile leagues fluctuate continuously; ExileFoundry does not fetch live market prices in the browser and makes no guarantee of current trade value or item availability.

## Privacy, accounts, and telemetry

- **No accounts** — ExileFoundry has no user accounts, login, or server-side user profiles.
- **No telemetry or analytics** — the site includes no tracking scripts, cookies, or third-party analytics.
- **External video thumbnails** — build guide Introductions that show creator gameplay videos load each video's thumbnail image directly from YouTube (`i.ytimg.com`) when the card shows it; a rotating card loads the next video's thumbnail as it appears. YouTube receives those image requests and standard connection details. ExileFoundry does not embed a YouTube player or load YouTube scripts; guide pages without a gameplay video make no external image requests.
- **Local-only state** — saved builds, custom rules, and folder-sync handles are stored strictly in your own browser.
- **Static hosting** — production builds are served as static files on GitHub Pages (`https://exilefoundry.app/`), and development builds and PR previews are served on Cloudflare Pages (`https://dev.exilefoundry.app/` and `https://preview.exilefoundry.app/`).

## Summary of site guarantees

| Aspect | Behaviour |
|---|---|
| **Accounts** | None required; no login or user profiles |
| **Runtime network calls** | Only hotlinked YouTube thumbnail images on build guide gameplay video cards; all other data is compiled and bundled at build time |
| **Analytics and cookies** | None; no tracking scripts or telemetry |
| **Local storage** | Saved builds, My rules, and folder handles stay in your browser |
| **External links** | Optional `pobb.in` links, creator YouTube videos, GitHub links and the community Discord leave the site |

## External links

Build guides may include optional links to third-party community tools such as `pobb.in` for one-click Path of Building sharing, creator gameplay videos on YouTube, as well as links to GitHub for issues and source code and to the community [Discord server](./community.html) for support. Opening those links navigates away from ExileFoundry to an external service governed by its own terms and privacy policy. Gameplay video cards load each linked video's YouTube thumbnail image directly from `i.ytimg.com` as it is shown; they do not embed a YouTube player or load YouTube scripts.

Guide feedback is collected as 👍/👎 reactions on per-build posts in the community Discord. The scheduled Action that reads them bakes only aggregate counts into the site: no Discord username, message or reaction is ever published, and the site itself makes no request to Discord.

## Game-client filter safety

ExileFoundry validates every emitted `BaseType` against [`src/core/data/known-base-types.json`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/data/known-base-types.json) so generated filters load cleanly in the Path of Exile client. However, upstream game patches can rename or remove base types before a new data export is compiled; if the client reports a filter load error after a patch, regenerate or check for an updated release.

## Contact and related pages

- For legal, privacy, or rights questions, please open an issue at [`lordgreg/exilefoundry`](https://github.com/lordgreg/exilefoundry/issues).
- See [Licensing](./licensing.html) for MIT Licence coverage and third-party data attributions.
- See the MIT Licence for the full MIT Licence text.
- See Deployment for hosting environments and build provenance.
- See [Overview](./overview.html) for what ExileFoundry verifies and what it does not do.
- See [Methodology](./methodology.html) for the separation between machine gates and editorial ratings.
- See Build ratings for the full editorial rating policy.
