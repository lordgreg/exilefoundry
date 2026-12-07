# Licensing

ExileFoundry's source code and authored documentation are released under the **MIT Licence**, copyright 2026 `lordgreg`. See the full text in the MIT Licence.

## What the MIT Licence covers

The MIT Licence applies to the application source code, build pipeline scripts, JSON Schemas, authored presets, build seeds, and documentation created for ExileFoundry in [`lordgreg/exilefoundry`](https://github.com/lordgreg/exilefoundry):

- Application domain and UI source (`src/core/`, `src/ui/`, `src/sync/`, `src/compiled-data/`).
- Authored presets, build seeds, and configuration YAML (`src/presets/`, `src/builds-poe1/`).
- Build, extraction, and verification scripts (`scripts/`).
- Documentation in `docs/` and `README.md`.

Under the MIT Licence, you may use, copy, modify, merge, publish, distribute, sublicence, and sell copies of the software, provided the copyright notice and permission notice are included in all copies or substantial portions of the software.

## Third-party data sources

ExileFoundry compiles and ships derived reference data from community sources so the site can operate offline without runtime network calls:

- **RePoE (`repoe-fork`)** — base item types, item classes, and tags are extracted from pinned commits of the community RePoE exports (`repoe-fork/repoe-fork.github.io` for PoE 1 and `repoe-fork/poe2` for PoE 2) to populate the filter `BaseType` safety net.
- **poe.ninja** — economy tiering snapshots for currency, divination cards, and uniques are refreshed from poe.ninja public economy endpoints at build time.
- **Path of Building** — build verification and patch-fact hashes are produced offline using pinned Path of Building Community Fork releases.

These upstream projects and data exports remain subject to their own respective licences and terms. ExileFoundry publishes only the minimal derived registry needed to emit filters and verify builds; separate game artwork, where used, follows the terms in the next section and is bundled only into the deployed site.

## Brand assets and Grinding Gear Games content

- **Official tree exports, approved for fan-content display** — the passive-tree and Atlas exports pinned in `src/core/assets/official-tree/sources.ts` are imported from Grinding Gear Games' public export repositories by `.github/workflows/import-official-assets.yml`. The imported bytes stay in the gitignored `.cache/official-assets` directory and are bundled into the deployed site by the build. Commercial use and asset conversion remain prohibited; every manifest records the approved scope and byte hashes. The repository itself never commits the artwork.
- **PoE 1 item artwork from GGG's public CDN** — item, gem, flask and unique icons referenced by the PoE 1 guides are fetched at import time from Grinding Gear Games' public CDN (`web.poecdn.com`), verified against the SHA-256 manifest committed in `src/generated/poe1/icons.json`, and bundled into the deployed site by the build. The PNG bytes stay in the gitignored `.cache/poe1-icons` directory and are never committed. They are used only for non-commercial fan-content display on ExileFoundry; commercial use and asset conversion remain prohibited; Grinding Gear Games retains all rights and the material is removed on request. PoE 2 artwork is not covered — GGG's PoE 2 art routes are signed and return `403` when requested unsigned.
- **Original brand artwork** — the ExileFoundry icon and Open Graph assets in `public/brand/` are owner-supplied original artwork created specifically for this project (see Brand assets for provenance and usage rules).
- **Name and trademarks** — Path of Exile, Path of Exile 2, and related game terms are trademarks or registered trademarks of Grinding Gear Games. ExileFoundry is an independent community project and is not affiliated with or endorsed by Grinding Gear Games.

## Reporting a rights concern

If you believe any file, asset, or data reference in ExileFoundry raises a copyright, trademark, or licensing concern:

1. Open an issue on [GitHub Issues](https://github.com/lordgreg/exilefoundry/issues).
2. Identify the specific file path, asset, or URL and describe the concern.
3. Maintainers will review the report and remove or replace the material if necessary.

## Source attribution requirements

When redistributing or forking ExileFoundry under the MIT Licence:

- Retain the `LICENSE` file (`Copyright (c) 2026 lordgreg`) in full.
- Keep the Grinding Gear Games non-affiliation disclaimer and RePoE / poe.ninja attributions visible if you deploy the web interface.
- Do not use the ExileFoundry brand mark in a way that implies Grinding Gear Games affiliation.

## Upstream reference links

| Source | Purpose in ExileFoundry |
|---|---|
| RePoE (`repoe-fork`) | Base item names, item classes, and tags |
| Grinding Gear Games public CDN | PoE 1 item, gem, flask and unique artwork |
| poe.ninja | Economy tiering snapshots for currency, divination cards, and uniques |
| Path of Building Community Fork | Published Path of Building import format |

## Related pages

- the MIT Licence — full MIT Licence text.
- [Legal and disclaimers](./legal.html) — non-affiliation, warranty disclaimer, and privacy policy.
- Brand assets — approved icon files, palette, and usage rules.
