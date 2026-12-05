# Asset Licensing — Source Provenance and Permissions

**Reviewed:** 2026-12-05. This is factual source-policy documentation, not legal advice. It records source terms and project uses; it is not a legal opinion or a claim that attribution or public availability grants permission.

**Scope:** Data and assets used by ExileFoundry, assessed separately for Path of Exile 1 (PoE 1) and Path of Exile 2 (PoE 2). Software licenses apply to software, not automatically to bundled or derived game data, images, icons, or other artwork. Brand assets are covered separately in `docs/BRAND.md` and `docs/site/licensing.md`.

**Project context:** At the repository snapshot reviewed, PoE 1 is the published game. The PoE 2 build catalogue/status page is also public; candidate-generation tooling and other gated PoE 2 development tools remain local. Project data is generally compiled and bundled at build time; there are no runtime browser network calls. Existing uses are recorded for review, not approved by virtue of being in use. The conclusions below apply to the named source and operation; they do not declare every existing data use either permitted or prohibited. In particular, an applicable grant for software, documented API access, or compliant API-client caching does not automatically grant a separate right to publish derived data or artwork. This review does not direct removal or disabling of existing functionality. The owner confirms that both provider responses below were genuine direct emails and retains the original correspondence privately. This is owner verification, not independent verification by this review; private email publication is not required.

**Permission request status (updated 2026-12-05):** The owner verifies direct written responses from GGG and poe.ninja; the original emails are retained privately by the owner and are not independently verified here. GGG said it could not provide additional information or permissions. No public artwork permission was granted. Under the owner-approved #265 local-development policy, the pinned official tree exports listed below may be acquired, cached and rendered **locally for personal, noncommercial development only**; they must stay outside the repository, CI artifacts and public builds. Public hosting/display, redistribution and commercial use remain unresolved and **NO-GO**. Rasmus at poe.ninja affirmatively approved the specifically requested derived-tier use; see §2. That scoped approval does not clear unrelated GGG assets or other sources. The issue #112 visual-category assessment below records the exact exports, categories actually present, absent categories and the operations supported locally. ASSET-01 remains partially satisfied and open.

## Operational policy clarification — official developer resources

This section supersedes earlier precautionary NO-GO decisions **only for compliant local, personal, noncommercial development using official GGG exports**. Earlier source findings remain as historical evidence, not a blanket prohibition on local implementation.

- Official GGG tree exports are the preferred source for tree data and associated graphics. Inspect their pinned releases and applicable terms. Where those terms support personal noncommercial use, permit local acquisition, caching and rendering necessary for that use. Do not assume permission for adaptation or conversion beyond the applicable terms.
- Implement and test local asset integration without committing restricted artwork, distributing it in PRs, uploading it to CI, or including it in public builds. Use synthetic fixtures in shared tests and neutral production fallbacks.
- Public embedding, hosting, redistribution and conversion remain separate rights questions. An official export without a standalone LICENSE is not automatically prohibited, nor does official availability establish a blanket public-use grant.
- Use documented GGG APIs only with applicable authorization, access credentials, rate limits and caching requirements. No undocumented endpoints, scraping, client extraction or authentication bypass. Existing project restrictions on automated API requests remain in force unless separately revised.
- GGG's response declining additional permissions neither grants new rights nor revokes existing grants. Do not demand individual written permission where existing applicable terms already support the intended operation.
- Keep poe.ninja derived-tier approval narrowly scoped. Do not extend it to artwork or raw responses.
- Record source, version, intended operation, applicable terms and remaining uncertainty. Block only the affected operation; continue independent implementation. If local use itself is unsupported, use synthetic fixtures instead.
- No production artwork enablement until the relevant public-use basis is established and reviewed by the owner. This is a project development policy, not a legal opinion.

## 1. Official GGG policy and game data

Primary official sources checked:

- [Terms of Use and Privacy Policy](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy)
- [Developer Docs: policy, resources, guidelines](https://www.pathofexile.com/developer/docs)
- [Data Exports](https://www.pathofexile.com/developer/docs/data)
- [File Formats](https://www.pathofexile.com/developer/docs/game)

The [GGG Terms, “Rights”](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy#rights) state that GGG is the owner or licensee of rights relating to the Website, Materials and Services. The clause specifically includes “all graphics, logos, text, images” and elements deriving from gameplay and the virtual world, including in-game names, characters, locations and virtual items. Under [“Licence”](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy#licence), GGG grants a “limited licence” to access, download where applicable, and use the Website, Materials, Services and related Rights “for your own personal and non-commercial use” in accordance with the Terms. Under [“Restrictions”](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy#restrictions), absent prior written GGG approval, users may not “Adapt, reproduce, store, distribute, print, display, publish or create derivative works” from Website, Materials or Services other than in accordance with that limited Licence; nor modify/adapt the game client or its data except as permitted during normal gameplay. Other restrictions cover automated software, extraction tools and reverse engineering. The Terms are mutable; clauses were checked on 2026-12-02. These clauses are quoted in context, not treated as an exhaustive legal interpretation.

The mutable [Developer Docs, “Policy” and “API” sections](https://www.pathofexile.com/developer/docs) say supported API resources are limited to the documented API reference and Data Exports; requests for other internal website APIs or game resources are denied. GGG says it cannot generally allow its IP to generate commercial revenue. API applications must follow the developer policies and the Terms; public/widely available applications must show GGG's third-party notice. The docs describe broad caching for web apps to reduce API calls, but that is operational API guidance, not a blanket grant to republish game IP or assets. The docs page checked on 2026-12-02 stated, “We are currently unable to process new applications” (OAuth registration; see the [OAuth section](https://www.pathofexile.com/developer/docs#oauth)). This is a report of what the page said on that date, not a verified current availability statement; it may change. The docs give no general permission to scrape undocumented interfaces.

The mutable [Data Exports page, “Game data”](https://www.pathofexile.com/developer/docs/data) expressly says GGG does not officially provide in-game data outside supported APIs except the listed trees: PoE 1 Passive Skill Tree and Atlas Passive Tree, and PoE 2 Passive Skill Tree. This availability establishes an official source for those exports; the page does not grant blanket public redistribution rights or licenses for art bundled with exports. The mutable [File Formats page, “Item Filters” and “Path of Exile 2 Build Planner”](https://www.pathofexile.com/developer/docs/game) documents those formats; documenting a format is not a license to reproduce game data or artwork. These pages were checked on 2026-12-02.

No standalone GGG fan-site or artwork license was located in the official sources checked on 2026-12-02. This is limited to the cited sources and is not a claim that no policy exists elsewhere. This review relies on the cited official Developer Docs and Terms, not forum discussions.

**Owner-verified GGG response (2026-12-03):** The owner confirms receiving a direct email in response to a request concerning public display, hosting, resizing, and conversion of original PoE 1 and PoE 2 artwork. GGG said: “All information we have regarding this can be found here: https://www.pathofexile.com/developer/docs. We cannot provide any additional information or permissions.” The owner retains the original email privately; this review has not independently verified it. No additional public permission was granted. Public artwork display, hosting and redistribution remain **NO-GO** absent another applicable grant. The #265 local personal, noncommercial development policy below is the only supported exception for the pinned official tree exports; conversion beyond a byte-for-byte copy is not authorized. Follow documented APIs and official exports only within their applicable terms. Do not extract assets from game files, use undocumented APIs, or bypass existing permission safeguards. Access to an official export is not itself a license to cache, modify, display publicly, or redistribute its artwork.

### Official tree export repositories

GGG links these repositories as official exports:

- [grindinggear/skilltree-export](https://github.com/grindinggear/skilltree-export) — PoE 1 passive tree.
- [grindinggear/atlastree-export](https://github.com/grindinggear/atlastree-export) — PoE 1 Atlas tree.
- [grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export) — PoE 2 passive tree.

The repositories expose README/data/assets, but no root `LICENSE` file was present when checked. Their official availability and linked status do not themselves state an explicit reuse license. Treat access to the repositories as allowed. Under the #265 local-development policy, **local acquisition, caching and rendering for personal, noncommercial development** are supported for the three pinned exports below, subject to exact tag/commit, external storage and non-public use. Copying is byte-for-byte only; resizing, re-encoding, URL rewriting and other transformation beyond the applicable terms remain unresolved and are not performed. Public hosting/display, redistribution and commercial use remain unresolved and **NO-GO**. An ordinary hyperlink to an official export repository is not copying or rehosting its contents.

#### Pinned local development imports (issue #112 / #265)

The local import tool supports exactly these official exports. Pins are immutable tags/commits and the root data-file SHA-256 values are recorded in `src/core/assets/official-tree/sources.ts`; changing a pin requires a new review of this section.

| Source ID | Game / export | Official repository | Tag | Commit | Root data files |
|---|---|---|---|---|---|
| `poe1-passive` | PoE 1 passive tree | `grindinggear/skilltree-export` | `3.30.0` | `550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3` | `data.json`, `alternate.json`, `ruthless.json`, `ruthless-alternate.json` |
| `poe1-atlas` | PoE 1 Atlas tree | `grindinggear/atlastree-export` | `3.30.0` | `d225501d7a3e52c991309116473908c284075e89` | `data.json`, `league.json`, `ruthless.json`, `ruthless-league.json` |
| `poe2-passive` | PoE 2 passive tree | `grindinggear/poe2-skilltree-export` | `0.5.0` | `8d9b16743be1a43faa3cb150673a2335e66335a2` | `data.json` |

**Categories actually present:**

| Source ID | Present | Absent (no local file supplied by the export) |
|---|---|---|
| `poe1-passive` | Passive tree data; node/ascendancy/bloodline sprite sheets; tree frames, lines, backgrounds, group backgrounds, mastery effects, jewel sockets, tattoo effects and class-start backgrounds. | Item icons; gem and support icons; currency icons; standalone class illustrations; character portraits. |
| `poe1-atlas` | Atlas tree data; atlas node sprite sheets; atlas frames, lines, backgrounds, group backgrounds, mastery effects and wormhole icons. | Item icons; gem and support icons; currency icons; standalone class illustrations; character portraits. |
| `poe2-passive` | Passive tree data; spritesheet manifests plus node, frame, line, background, class-background, group-background, mastery-effect and jewel graphics. | Item icons; gem and support icons; currency icons; standalone class illustrations; character portraits; standalone skill icons. |

PoE 1/Atlas `data.json` embeds absolute `web.poecdn.com` URLs for sprite sheets, and PoE 2 `data.json` embeds CDN item/skill icon URLs. The importer never requests those URLs. For PoE 1/Atlas it uses only the final path segment to match a local file of the same name; PoE 2 graphics come from the local `assets/*.json` spritesheet manifests and `assets/*.webp` files. A consumer must ignore embedded absolute URLs and map local sprite names to the development route below. Official expansion artwork, item icons, gem icons, currency icons and character portraits are not supplied by these exports and remain **NO-GO**.

**Operations supported by the local import:**

| Operation | Decision | Scope |
|---|---|---|
| Access official export repository | Allowed | Official GGG export only, pinned tag/commit. |
| Local cache outside the repository | Allowed | Personal, noncommercial development; `${XDG_CACHE_HOME:-$HOME/.cache}/opencode/exilefoundry/official-assets`; never committed, uploaded to CI or bundled. |
| Local development display | Allowed | `vite dev` only, explicit `EXILEFOUNDRY_OFFICIAL_ASSETS=1`, served from the external cache; not production. |
| Byte-for-byte copy into the external cache | Allowed | Import validation/copy only; no modification of source bytes. |
| Conversion (resize, re-encode, rewrite, strip URLs) | Unresolved | Not performed; keep agent/brush transformation out until separately supported. |
| Public hosting or display | **NO-GO** | No public-use basis established. |
| Redistribution | **NO-GO** | No redistribution grant. |
| Commercial use | **NO-GO** | Local personal, noncommercial development only. |

**Local cache and dev route:**

The pinned exports can be checked out and imported into any external directory;
neither the bootstrap nor the build depends on an OpenCode cache:

```bash
set -eu
ASSET_ROOT="${ASSET_ROOT:-$HOME/.local/share/exilefoundry/tree-assets}"
SOURCE_ROOT="${SOURCE_ROOT:-$HOME/.local/share/exilefoundry/tree-sources}"
mkdir -p "$SOURCE_ROOT"
git clone --depth 1 --branch 3.30.0 \
  https://github.com/grindinggear/skilltree-export.git \
  "$SOURCE_ROOT/poe1-passive"
git clone --depth 1 --branch 3.30.0 \
  https://github.com/grindinggear/atlastree-export.git \
  "$SOURCE_ROOT/poe1-atlas"
git clone --depth 1 --branch 0.5.0 \
  https://github.com/grindinggear/poe2-skilltree-export.git \
  "$SOURCE_ROOT/poe2-passive"
node scripts/assets/import-official-tree.mjs \
  --cache-root "$ASSET_ROOT" \
  --source "poe1-passive=$SOURCE_ROOT/poe1-passive" \
  --source "poe1-atlas=$SOURCE_ROOT/poe1-atlas" \
  --source "poe2-passive=$SOURCE_ROOT/poe2-passive"
EXILEFOUNDRY_OFFICIAL_ASSETS_DIR="$ASSET_ROOT" \
  EXILEFOUNDRY_OFFICIAL_ASSETS=1 npm run dev
```

The importer accepts `--cache-root <dir>`; this is independent of OpenCode and
is the directory containing `sources/`. `EXILEFOUNDRY_OFFICIAL_ASSETS_DIR`
selects the same root for the Vite server or build. If unset, local development
uses the default external cache below. Add `--check` to validate the pinned
checkouts without writing.

The shared asset resolver supports both static deployment outputs. An explicit
build opt-in emits manifest-listed, hash-verified files under the existing
`/__official-assets/<sourceId>/...` URLs:

```bash
EXILEFOUNDRY_OFFICIAL_ASSETS_DIR=/external/tree-assets \
EXILEFOUNDRY_OFFICIAL_ASSETS=1 \
DEPLOY_ENV=development npm run build

EXILEFOUNDRY_OFFICIAL_ASSETS_DIR=/external/tree-assets \
EXILEFOUNDRY_OFFICIAL_ASSETS=1 \
DEPLOY_ENV=production npm run build
```

These are transport examples only, not authorization to publish official
artwork. No applicable permission for DEV or public production hosting has
been established. Keep actual official imports local and outside the
repository, CI, deployment inputs and public builds. Builds without the exact
`EXILEFOUNDRY_OFFICIAL_ASSETS=1` opt-in—including normal DEV and PROD builds—
retain the neutral tree visuals and do not read the external directory.
Synthetic, explicitly permitted fixtures exercise both static build modes in
tests; they are not deployment artwork. To enable real artwork later, first
establish source-specific permission for caching, conversion/serving, and the
target hosting surface, obtain owner authorization for that operation, and
provide an authorized external root to the same build mechanism.

```text
${XDG_CACHE_HOME:-$HOME/.cache}/opencode/exilefoundry/official-assets/
  sources/
    poe1-passive/  manifest.json  data.json  alternate.json  ruthless.json
                   ruthless-alternate.json  assets/*.{png,jpg,webp}
    poe1-atlas/    manifest.json  data.json  league.json  ruthless.json
                   ruthless-league.json  assets/*.{webp,png}
    poe2-passive/  manifest.json  data.json  assets/*.json  assets/*.webp
  .staging/        transient import transaction
  .backup/         transient; retained only when rollback fails
```

The manifest is deterministic and local-use-only. It records `schemaVersion`, the pinned source identity, `permissions`, present/absent categories, inventory counts, and a sorted `files` list of `{ path, bytes, sha256 }` for every cached source file. It contains no timestamp. The dev route and static-build output use `/__official-assets/<sourceId>/<path-from-manifest>`; for example `/__official-assets/poe1-passive/data.json` and `/__official-assets/poe2-passive/assets/frame.webp`. `manifest.json` is not copied to the static output. Both modes reject traversal, symlinks, unmanifested files and hash/size mismatches. Static output uses the same absolute URLs for Cloudflare DEV and GitHub Pages PROD (`base: /`) and only runs after the exact explicit opt-in.

## 2. Source/use matrix

**Key:** **Allowed** means the cited source expressly supports that narrow action. **Conditional** means allowed only within the stated terms/technical requirements. **NO-GO** means do not perform the specified use absent an applicable grant/clarification. **Unresolved** means the checked source does not establish permission; for a proposed public use, treat that specific use as NO-GO. “Commercial/non-commercial” describes source permission, not project revenue classification.

| Source / game | Access | Local caching | Conversion | Hosted display | Redistribution | Commercial / non-commercial |
|---|---|---|---|---|---|---|
| **GGG Terms; game data and artwork (both games)** | Conditional: the Terms license access/use for personal, non-commercial purposes, subject to all conditions. | NO-GO absent an applicable exception/approval: storage is expressly restricted outside the limited Licence. | NO-GO absent applicable approval: adaptation/derivative works restricted. | NO-GO for public display absent applicable permission; the personal/non-commercial Licence is not a public-site grant. | NO-GO absent applicable permission; reproduction, distribution and publication are restricted. | Only a limited personal, non-commercial license is stated. Developer Docs additionally say GGG generally cannot allow its IP to generate commercial revenue. |
| **GGG supported APIs (both games)** | Conditional: documented API resources only; new application registration reported unavailable in the docs on 2026-12-02 and may change. | Conditional: Developer Docs recommend broader web-app caching to reduce API calls; respect each API policy, Terms and cache/rate guidance. This is API response handling guidance, not game-content redistribution permission. | Unresolved: no general data transformation/republication grant found. | Unresolved/NO-GO for game-IP content absent a specific permission; API functionality does not override the Terms. | Unresolved/NO-GO absent explicit permission. | Developer Docs say GGG cannot generally allow its IP to generate commercial revenue. |
| **Official tree export repositories (PoE 1 passive/Atlas; PoE 2 passive)** | Allowed: official links/data exports provided by GGG. | **Allowed for local personal, noncommercial development** only, under #265: pinned tag/commit, external cache, never committed or bundled. Public caching remains unresolved/NO-GO. | Unresolved: the local importer copies bytes without transformation; resizing, re-encoding, URL rewriting and other conversion remain NO-GO pending applicable support. | **NO-GO for public display**; local `vite dev` display from the external cache is supported for personal noncommercial development only. | **NO-GO**: no redistribution grant; public availability is not redistribution permission. | **NO-GO for commercial use;** local personal, noncommercial development is the only supported scope. No explicit reuse license located. |
| **RePoE source software (`repoe-fork/repoe`), both games where applicable** | MIT permits obtaining/using the software, subject to the MIT notice. | MIT permits software copying and modification with the required notice. | MIT permits software modification; not a license to transform game-derived `data` content. | MIT permits hosting the software with notices; does not cover GGG game content in generated data. | MIT permits software distribution, with copyright and permission notice. | MIT allows use, including sale, of the software subject to notice; the GGG-data condition below remains separate. |
| **RePoE generated `data` content, PoE 1 and PoE 2** | Repository access is available; access is not a data-use grant. | Existing PoE 1 production snapshot is recorded below; its rights remain unresolved, and this review does not direct removal. For proposed or expanded uses, precautionary NO-GO unless GGG Terms or another applicable grant supports the operation. | Same scope: the existing PoE 1 pipeline is recorded, not cleared; no new or expanded conversion is authorized by this review. Proposed or expanded conversion remains NO-GO absent applicable support. | Existing PoE 1 production data is recorded below and its publication rights remain unresolved; this review does not direct disabling it. Proposed or expanded public display is precautionary NO-GO absent applicable support. | Existing production presence is not a redistribution grant. Proposed or expanded redistribution remains precautionary NO-GO absent applicable support. | RePoE's `LICENSE.md` says generated `data` contents are owned by GGG and “shall not be used or published without being in accordance with their terms of use.” This is a condition to assess for each operation, not a blanket determination about all production data. |
| **RePoE export site (`repoe-fork/repoe-fork.github.io`), data (both games)** | Publicly accessible; access alone is not a data-use grant. | The existing PoE 1 item/base-type pipeline uses a pinned export snapshot, as recorded below; its rights remain unresolved and this review does not direct removal. Proposed or expanded caching is precautionary NO-GO absent applicable support. | Existing pipeline is recorded but not cleared by this review. Proposed or expanded conversion is precautionary NO-GO absent source-specific support. | Existing PoE 1 production use is recorded as unresolved, not authorized by presence in the site; this review does not direct disabling it. Proposed or expanded public display is precautionary NO-GO absent applicable support. | Existing production presence does not establish a redistribution grant. Proposed or expanded redistribution is precautionary NO-GO absent applicable support. No `LICENSE.md` found at the repository root; the source repo MIT license does not apply to this export site's data or art. | Unresolved; no commercial grant found. The existing pipeline is separately recorded and is not presumed either permitted or prohibited by this finding. |
| **RePoE PoE 2 export (`repoe-fork/poe2`)** | [Export site](https://repoe-fork.github.io/poe2/), [pinned repository snapshot](https://github.com/repoe-fork/poe2/tree/4eb0262760c83dde068921479bfa689bb9d576cd). Public access only; no export-repository license/data-use grant identified. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; no commercial grant found. |
| **RePoE PoB data export (`repoe-fork/pob-data`, PoE 2)** | [Export page](https://repoe-fork.github.io/pob-data/poe2/), [pinned repository snapshot](https://github.com/repoe-fork/pob-data/tree/023a09fa89919a71dde93fd55cb1df8cd5982061). Separate PoB-derived dataset; no export license identified. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. PoB code and GGG-derived data are separate rights questions. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; no commercial grant for bundled/derived game data identified. |
| **poe.ninja documented economy API (PoE 1 and PoE 2)** | Documented public economy endpoints only; do not use undocumented builds/profiles or other internal endpoints. | Conditional: obey HTTP cache/ETag headers and documented request limits, use a descriptive User-Agent/contact, and keep request volume/concurrency reasonable. Retain the last valid snapshot on failures. | **GO, within scope:** derive item/currency value tiers from documented economy responses for ExileFoundry loot filters. | **GO, within scope:** publicly publish those derived tiers in ExileFoundry's loot-filter experience. | **GO only for the resulting derived tiers in that use case; raw API-response redistribution is not covered.** | The owner verifies a direct affirmative email from Rasmus responding to the specifically scoped request. The owner retains it privately. This is owner verification, not independent verification; no public email disclosure is required. |
| **poe.ninja website materials, including images/icons (both games)** | Conditional: access for personal, non-commercial transitory viewing. | Narrow temporary download for that viewing only; the Terms require downloaded materials be destroyed when viewing/license ends. Not a project cache grant. | Prohibited by the stated license: no modify/copy. | Prohibited by the stated license: no public display (commercial or non-commercial). | Prohibited by the stated license: no transfer or mirroring on another server. | Commercial use prohibited; public display prohibited regardless of commercial status. These are express restrictions on website Materials, not a finding that they govern API responses or novel derived data. |
| **Path of Building Community software** | MIT license permits obtaining/using the software subject to notices. | MIT permits software copying with copyright and permission notice. | MIT permits software modification with notices. | MIT permits software distribution/hosting subject to notices, for software covered by the license. | MIT permits distribution and sale of licensed software subject to notice. | MIT permits commercial and non-commercial use of the licensed software. It does not automatically license bundled/derived GGG game data, artwork, icons, or third-party components; assess those separately. |
| **LocalIdentity/poe2-data** | [Pinned repository](https://github.com/LocalIdentity/poe2-data/tree/6a49dbd72e745d338958525c4c570b4891719c72); public access only. No data-use grant identified. | Unresolved; precautionary policy: do not use publicly pending a grant or clarification. | Unresolved; precautionary policy: do not use publicly pending a grant or clarification. | Unresolved; precautionary policy: do not use publicly pending a grant or clarification. | Unresolved; precautionary policy: do not use publicly pending a grant or clarification. | Unresolved; no license located. |
| **`ggpk-exposed` / other linked extraction tools** | The source reference name `ggpk-exposed` did not identify a verifiable repository URL in the materials checked; no specific repository license is asserted here. A hyperlink, if provided, is an external reference, not permission to use the tool or extract assets. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification; extraction/conversion of game data remains subject to GGG Terms. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | Unresolved; ExileFoundry interim policy: do not use publicly pending a grant or clarification. | No independent commercial grant for GGG material established. |

### Issue #112 visual asset scope

The requested icon and artwork categories were checked against the source/use
decisions above for **both PoE 1 and PoE 2**. This category mapping applies the
existing policy and owner-reported correspondence recorded here; it does not
independently verify private correspondence or establish a new license.

| Requested assets | Candidate source | Current permission evidence | Acquisition/publication decision |
|---|---|---|---|
| Skill and support gem icons | GGG game artwork; poe.ninja website materials or API responses | GGG's owner-reported response provides no additional permission. poe.ninja's owner-verified approval is limited to derived economy tiers; its website terms restrict copying and public display of website images. No permission for API icon fields or raw responses was established. | **NO-GO** to download, cache, convert, hotlink, display, or redistribute. |
| Equipment and item-base icons | GGG game artwork; RePoE exports; poe.ninja website materials or API responses | RePoE software licensing does not license generated GGG-owned data or artwork. The export's public availability is not an asset-use grant. poe.ninja's scoped tier approval does not cover icons. | **NO-GO** for the same operations; do not treat an MIT license on extractor software as a license to its output. |
| Currency icons | GGG game artwork; poe.ninja website materials or API responses | The poe.ninja approval covers derived currency values/tiers for filters, not currency images, website materials, or raw API-response redistribution. GGG granted no additional artwork permission. | **NO-GO** for image acquisition or publication. The separately approved derived-tier refresh remains allowed within its documented scope. |
| Passive-tree node icons and graphical assets | Official GGG PoE 1/PoE 2 tree export repositories at the pinned refs above | #265 permits local, personal, noncommercial acquisition, caching and rendering from these official exports. The repositories still had no explicit reuse license, and official availability is not a public-use grant. | **Local dev GO** for the categories actually present, from the pinned exports and external cache only. **NO-GO** for public hosting, public display, redistribution, commercial use, and any conversion beyond the byte-for-byte import. |
| Class and ascendancy artwork | Official GGG tree exports (ascendancy sprites and class-start backgrounds); GGG game artwork; poe.ninja website materials | The pinned official exports include ascendancy sprites and class-start backgrounds, but not standalone class illustrations or character portraits. #265 supports local personal, noncommercial development for the supplied export categories. GGG's response grants no public-artwork permission; poe.ninja website terms do not allow public display or mirroring of its artwork. | **Local dev GO** only for ascendancy sprites and class-start backgrounds actually present in the pinned exports. **NO-GO** for standalone class illustrations, character portraits, public display, hotlinking, redistribution or commercial use. |

No requested visual category is cleared for **production or public** use. Local
personal, noncommercial development from the three pinned official exports is
supported for the categories actually present, under the external-cache,
dev-only constraints above. Item, gem/support, currency, standalone class
illustration and character-portrait artwork remains **NO-GO** and is not
supplied by these exports. Do not populate production locators or enable source
refresh from these local files. Keep the existing per-game placeholders and
fail-closed resolver. The current asset sync remains fixture-only and dry-run;
the local importer is not a production acquisition or publication mechanism.
Reassess a source only when traceable, source-specific permission covers each
intended operation. This finding does not block the separately approved
poe.ninja derived-tier use described below.

### poe.ninja API / Terms scope

The poe.ninja [API documentation](https://poe.ninja/docs/api), in its “Economy data API” and usage guidance, describes documented economy endpoints as the supported public API surface and provides cache/ETag, User-Agent, volume, and non-replication guidance. The documentation snapshot was checked on 2026-12-02; follow the current published requirements when making requests. Separately, poe.ninja's [Terms](https://poe.ninja/terms) address website Materials, including restrictions on copying, modification, commercial use, public display, transfer, and mirroring. The owner confirms receiving a direct email from Rasmus in response to a request specifically describing use of the documented economy API to automatically categorize item/currency values into tiers for ExileFoundry loot filters and publicly publish those derived tiers. Rasmus replied: “That sounds fine.” The owner retains the original request and response privately. This is owner-verified written correspondence, not independent verification by this review. It authorizes the scoped derived-tier use: **GO** for deriving and publicly publishing those tiers in ExileFoundry filters for both games where documented economy endpoints cover the requested data. Respect the current API conditions. This does not cover poe.ninja website artwork, raw API-response redistribution, unrelated endpoints or uses, or an unrestricted license to underlying data.

### Attribution is not a use grant

Attribution and permission are separate questions. GGG's Developer Docs require every public or widely available application to show a visible third-party notice stating that the product is not affiliated with or endorsed by GGG. This notice does not authorize access, copying, caching, conversion, display or redistribution that otherwise lacks support in applicable terms. Where the MIT license applies to software, redistribution requires retaining its copyright and permission notice; that software notice does not license separate game data or artwork. ExileFoundry will visibly credit poe.ninja as the source of economy tiers and link to the source; attribution does not expand the written approval beyond the requested derived-tier use case.

### Existing production data scope

The PoE 1 site includes compiled item/base-type data sourced from the pinned RePoE export and derived economy tiers from the documented poe.ninja economy endpoint. At the reviewed snapshot, `base-types.json`, `known-base-types.json` and `known-classes.json` pin RePoE export commit `1d825f53356023dee0fbb3ec23d94057da8fe0ac`; the economy snapshot records `fetchedAt` `2026-12-02T01:43:00.879Z`. The owner-verified poe.ninja email supports only the derived-tier use described above; it does not extend to RePoE data. The separate PoE 2 economy snapshot and updater are game-isolated; their current API coverage is described by their snapshot. GGG provided no additional artwork permission. ASSET-01 is partially satisfied and remains open for unresolved sources and artwork; this does not block the separately authorized economy use.

## 3. Software, game content, and external references

- **RePoE source software:** [MIT license](https://github.com/repoe-fork/repoe/blob/master/LICENSE.md) covers the software and requires retaining its copyright and permission notice. The same file separately says generated files in `data` are GGG-owned and shall not be used or published except in accordance with GGG Terms. Do not extend the MIT grant to that data.
- **RePoE export repository:** [repoe-fork/repoe-fork.github.io](https://github.com/repoe-fork/repoe-fork.github.io) has a README but no root `LICENSE.md` was found. The source software MIT license does not flow through to the export repo's game data or artwork.
- **Path of Building Community:** [LICENSE.md on `dev`](https://github.com/PathOfBuildingCommunity/PathOfBuilding/blob/dev/LICENSE.md) includes MIT for Path of Building Community software and separate third-party software notices. That license does not automatically cover GGG artwork/data bundled with or derived from PoB.
- **External links:** A normal text hyperlink to an official page or repository is not itself copying or hosting the linked content. Linking is the preferred alternative where reuse rights are unclear, subject to not implying endorsement. **Hotlinking** an image embeds another server's asset into the page; it is not equivalent to a text link and remains unresolved/prohibited where the source Terms restrict display. Downloading, copying, bundling or rehosting images/data requires its own applicable permission.
- **GGPK-exposed, LocalIdentity/poe2-data and other source links** are references to third-party tools/datasets, not grants. This review did not download or acquire assets; the separate #265 local import uses only owner-provided local official-export clones.

## 4. Decision summary and open questions

| Matter | Finding |
|---|---|
| Ordinary links to official docs/repositories | Appropriate external-reference alternative; no asset copy is involved. Avoid framing that implies GGG endorsement. |
| Official GGG tree exports | Officially made available for PoE 1 passive + Atlas trees and PoE 2 passive tree. **Local personal, noncommercial acquisition/caching/dev display is supported under #265** at the pinned tag/commit, external-cache only. Conversion beyond byte-for-byte copy, public hosting/display, redistribution and commercial use remain unresolved/NO-GO. |
| Other GGG game data/artwork | No general data or artwork reuse license identified in the checked official policy. Rights remain subject to the Terms; each proposed public use remains unresolved and under ExileFoundry's precautionary NO-GO pending applicable authorization. |
| RePoE data / site exports | Software MIT terms do not clear game data. RePoE source license expressly conditions generated-data use/publication on GGG Terms. The existing PoE 1 pipeline is recorded above and remains unresolved; this review neither authorizes it nor directs its removal. Proposed or expanded public uses without applicable support remain precautionary NO-GO. |
| poe.ninja economy | **Scoped GO:** owner-verified direct written approval for deriving item/currency value tiers from documented PoE 1 and PoE 2 economy endpoints and publicly publishing those tiers in ExileFoundry loot filters. The owner retains the email privately; the review has not independently verified it. Raw-response redistribution, website artwork, undocumented endpoints, and unrelated use remain outside scope. |
| PoB code | MIT applies to licensed software with notices; bundled/derived GGG content and other components need separate assessment. |
| GGG original artwork | **No additional permission granted.** The owner verifies a direct email from GGG referring to its Developer Docs and stating it could not provide additional information or permissions. The owner retains the email privately; this review has not independently verified it. Unresolved artwork caching, conversion, display, and redistribution remain **NO-GO**; no rights are inferred. |

Unresolved, use-specific questions remain for GGG game data and artwork beyond the local development scope above, including whether official tree exports or their associated art may be converted, publicly displayed or redistributed. GGG's owner-verified response grants no additional public permission. poe.ninja's owner-verified email is a scoped GO for the derived-tier use above, subject to documented API conditions; it does not clear unrelated sources or artwork. **ASSET-01 remains partially satisfied and open.** Keep public artwork-dependent operations NO-GO. Do not apply that unresolved public-use gate as a blanket blocker to the separately authorized local development, the pinned official-export import, or the separately authorized economy functionality. Where an applicable existing grant or the #265 local-development policy supports an operation, do not require a separate individual permission.

---
*Reviewed for GitHub issue #112. ExileFoundry is not affiliated with or endorsed by Grinding Gear Games.*
