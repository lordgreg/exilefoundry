# Issue 313 — guide art layering and ascendancy panels

Tested revision: `982c47e` (`fix(ui): correct guide art layering and ascendancy panels`).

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

## Files

- `poe1-inventory-{before,after}-{1365,375}.png`
- `poe1-gems-{before,after}-{1365,375}.png`
- `poe1-ascendancy-{before,after}-{1365,375}.png`
- `poe2-inventory-{before,after}-{1365,375}.png`
- `poe2-ascendancy-list-{before,after}-{1365,375}.png`
