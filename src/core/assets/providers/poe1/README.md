# PoE 1 asset import status

The current provider is a **synthetic-only partial implementation** for
pipeline and registry testing. It does not discover or import official PoE
assets, game data, URLs, artwork, or source bytes. It makes no permission or
redistribution claims. Do not treat its IDs or coverage as a PoE catalog.

`import-pipeline.ts` processes the committed synthetic records in
`fixtures/synthetic-assets.json`. Canonical mappings and the independent,
versioned expected-ID inventory live in `fixtures/canonical-inventory.json`.
The pipeline always uses that committed inventory; callers cannot supply a
replacement inventory. This keeps reported coverage anchored to the reviewed
expected-ID set.
The machine-readable coverage report is emitted deterministically by
`serializePoe1SyntheticImportReport()` and tested byte-for-byte; it is not
committed as generated data.

Official acquisition and publication remain blocked on the licensing gate and
appropriate permissions. This partial work does not satisfy automated
discovery or complete-catalog acceptance criteria for #115.
