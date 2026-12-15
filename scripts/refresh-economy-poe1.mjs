#!/usr/bin/env node
import { refreshPoe1Economy } from './economy-poe1.mjs';
import { createMarketReport, writeMarketReport } from './economy-report.mjs';

const report = createMarketReport('poe1');

try {
  const result = await refreshPoe1Economy({ report });
  const tiers = result.snapshot.tiers;
  const count = (values, tier) => Object.values(values).filter((value) => value === tier).length;
  if (!result.changed) {
    console.log(
      'No economy snapshot changes; fetchedAt remains the last snapshot-change ' +
      'time, not the last successful API check.',
    );
  } else {
    console.log(
      `${result.snapshot.league.name}: divine ${result.snapshot.divineChaos}c, ` +
      `currency T1/T2/T3 ${count(tiers.currency, 1)}/${count(tiers.currency, 2)}/${count(tiers.currency, 3)}, ` +
      `fragments ${Object.keys(tiers.fragment).length}, ` +
      `unique bases ${Object.keys(tiers.uniqueBase).length}`,
    );
    console.log('Wrote src/generated/poe1/economy.json');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await writeMarketReport(report);
}
