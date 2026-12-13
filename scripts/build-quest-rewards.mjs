#!/usr/bin/env node
/**
 * Compiled permanent campaign rewards for the guide pages.
 *
 * PoE 1 keeps the quests that award a Book of Skill or Book of Regrets; PoE 2
 * keeps the authored permanent campaign rewards. Both come from the committed
 * presets, so the guide panel cannot drift from the reviewed data.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const OUT = 'src/generated/quest-rewards.json';

const check = process.argv.includes('--check');

const poe1 = parse(readFileSync('src/presets/poe1/quest-rewards.yaml', 'utf8'));
// The 1.0 display list is reviewed independently of the legacy PoE 2
// quest-rewards.yaml baseline used by the build verifier for passive budgets.
const poe2 = parse(readFileSync('src/presets/poe2/campaign-checklist.yaml', 'utf8'));

const poe1Rewards = poe1.quests
  .flatMap((quest) => {
    const permanent = (quest.rewards ?? []).filter((reward) =>
      /^Book of (Skill|Regrets)/.test(reward.item),
    );
    if (permanent.length === 0) return [];
    return [
      {
        id: quest.id,
        act: quest.act,
        objective: quest.name,
        reward: permanent.map((reward) =>
          reward.item.startsWith('Book of Skill') ? 'Passive skill point' : '2 respec points',
        ).join(' · '),
      },
    ];
  })
  .sort((a, b) => a.act - b.act);

const poe2Rewards = poe2.campaignRewards.map((entry, index) => ({
  id: `act${entry.act}-${index}`,
  act: entry.act,
  objective: entry.objective,
  reward: entry.reward,
  where: entry.area,
}));

const compiled = `${JSON.stringify({ poe1: poe1Rewards, poe2: poe2Rewards }, null, 2)}\n`;

if (check) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    console.error(`${OUT} is missing; run npm run quest-rewards:build`);
    process.exit(1);
  }
  if (current !== compiled) {
    console.error(`${OUT} is stale; run npm run quest-rewards:build`);
    process.exit(1);
  }
  console.log(`${OUT} matches the presets`);
} else {
  writeFileSync(OUT, compiled);
  console.log(
    `Compiled ${poe1Rewards.length} PoE 1 and ${poe2Rewards.length} PoE 2 permanent rewards`,
  );
}
