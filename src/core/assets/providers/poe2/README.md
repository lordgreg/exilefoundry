# PoE 2 asset provider status

This is a **synthetic-only partial provider** for import and coverage testing.
It reads the committed fixture and independent canonical inventory; it does not
discover or import official PoE 2 assets, artwork, URLs, or source bytes.

The fixture and inventory are game-specific. Coverage is deterministic and
reports expected, present, and missing canonical IDs. The provider does not
fall back to PoE 1 data or grant asset-use or redistribution permission.

Official acquisition and publication remain blocked on the licensing gate and
appropriate permissions. This partial work does not complete the catalog
acceptance criteria for #116.
