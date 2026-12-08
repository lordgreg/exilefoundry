#!/usr/bin/env node
/**
 * Formats the quest-reward drift check as a GitHub issue body.
 *
 *   node scripts/quest-rewards-report-poe1.mjs <check.json>
 */
import { readFileSync } from 'node:fs';

const path = process.argv[2];
if (!path) {
  console.error('usage: node scripts/quest-rewards-report-poe1.mjs <check.json>');
  process.exit(1);
}
const results = JSON.parse(readFileSync(path, 'utf8'));
const changed = results.filter((entry) => entry.changed);
const lines = [
  '## Quest reward drift',
  '',
  changed.length > 0
    ? 'The pinned wiki data no longer matches the committed baseline.'
    : 'No quest-reward drift detected.',
  '',
  '| Game | Changed | Previous hash | Current hash | Rows |',
  '|---|---|---|---|---|',
  ...results.map(
    (entry) =>
      `| ${entry.game} | ${entry.changed ? 'yes' : 'no'} | \`${entry.previous ?? 'none'}\` | \`${entry.current}\` | ${JSON.stringify(entry.rows)} |`,
  ),
  '',
  '### Review',
  '',
  '- [ ] Verify the changed rows against the live game or the wiki page.',
  '- [ ] Run `npm run quest-rewards:refresh` to update the committed baseline.',
  '- [ ] Review the YAML diff and run `npm run yaml:validate` and `npm test`.',
  '- [ ] Do not treat the wiki as in-game truth without the manual check.',
  '',
  `Source: ${results.map((entry) => entry.path).join(', ')}`,
];
console.log(lines.join('\n'));
