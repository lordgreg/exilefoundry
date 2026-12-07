# Issue 313 — guide art layering and ascendancy panels

Follow-up tested revision: `d275197`
(`fix(ui): correct guide art layering and ascendancy selection`).

Original round tested revision: `982c47e`
(`fix(ui): correct guide art layering and ascendancy panels`).

Theme: default dark. Viewports: 1365×900 (desktop) and 375×812 (mobile).

DEV acceptance URL after merge:
`https://dev.exilefoundry.app/build.html#build=absolution-guardian&step=endgame-pinnacle`
(PoE 1) and
`https://dev.exilefoundry.app/build.html?game=poe2#build=grim-pillars-spell-totem-oracle&step=campaign-entangle`
(PoE 2).

## Captions

- **PoE 1 inventory** — item art moves from an inline block between the slot
  label and the text to a width-capped, vertically centred background behind
  the text. Flask frames are overlaid instead of shown side by side.
- **PoE 1 gems** — each gem's skill icon and gem stone frames are overlaid
  instead of sitting next to each other.
- **PoE 1 ascendancy** — the official group backdrop is additive again and the
  whole graph fits the panel without an inner scrollbar.
- **PoE 2 inventory** — committed AI-generated archetype art replaces the
  missing-image placeholders and carries an `AI generated` corner label.
- **PoE 2 ascendancy** — at `campaign-entangle` (four points allocated) the
  award list drops from four authored awards to the two notables actually
  allocated at that step.

## Follow-up captions (tested at `d275197`)

The `followup-after` captures replace the original `after` state; the original
`after` images are the before side for this round.

- **PoE 1 inventory (follow-up)** — gear, flask and jewel art is dimmed to a
  background layer (`opacity-30`) and the empty-slot glyph is hidden behind a
  real item, so the item name and mods stay primary.
- **PoE 1 gems (follow-up)** — gem and flask sheets are composited from their
  real three-frame layout: the gem stone or flask liquid sits behind the metal
  mounting or glass. Single-cell support-gem art is drawn whole, not split in
  half.
- **PoE 1 ascendancy (follow-up)** — the class portrait is the backdrop (the
  passive-tree group frame was the wrong asset). Selected notables use their
  official gold ascendancy frame with a stronger halo and an `L1`–`L4` lab
  badge; unallocated nodes recede. Every node has a transparent hit target, so
  its tooltip opens whether or not it is allocated.

## Files

- `poe1-inventory-followup-after-{1365,375}.png`
- `poe1-gems-followup-after-{1365,375}.png`
- `poe1-ascendancy-followup-after-{1365,375}.png`

### Original round

- `poe1-inventory-{before,after}-{1365,375}.png`
- `poe1-gems-{before,after}-{1365,375}.png`
- `poe1-ascendancy-{before,after}-{1365,375}.png`
- `poe2-inventory-{before,after}-{1365,375}.png`
- `poe2-ascendancy-list-{before,after}-{1365,375}.png`
