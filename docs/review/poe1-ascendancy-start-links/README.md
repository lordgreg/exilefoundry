# PoE 1 ascendancy start connections

Tested revision: `a36816b`
(`fix(ui): connect poe1 ascendancy start to selected notables`).

Theme: default dark. Viewports: 1365×900 (desktop) and 375×812 (mobile).

DEV acceptance URL:
`https://dev.exilefoundry.app/build.html#build=absolution-guardian&step=endgame-pinnacle`

## Caption

Before: the four selected notables are lit, but every edge from the ascendancy
start node stays dark, so the picks float away from the centre. Steps without a
measured ascendancy path have no lit connection at all.

After: the ascendancy start node is always allocated and the full path from the
start to each authored notable is lit. Sibling branches that lead to unselected
notables stay dark.

The screenshots use `absolution-guardian` at `endgame-pinnacle`, whose checkpoint
has no measured ascendancy path, so the fix is visible without relying on
measurement data.

## Files

- `poe1-ascendancy-links-before-{1365,375}.png`
- `poe1-ascendancy-links-after-{1365,375}.png`
