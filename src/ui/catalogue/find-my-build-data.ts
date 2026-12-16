import { BUILDS, publishedBuilds } from '../../compiled-data/builds.ts';
import { POE2_GUIDES, type Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import type { BuildIndexEntry } from '../../core/builds/types.ts';
import { poe2GemFact } from '../../core/data/poe2-gems.ts';
import type { GameId } from '../../core/games/types.ts';
import { titleCase } from '../poe2/guide-chips.ts';
import type { WizardGuide } from './find-my-build.ts';

export function poe1WizardGuides(entries: readonly BuildIndexEntry[]): WizardGuide[] {
  return publishedBuilds(entries).map(build => ({
    game: 'poe1',
    id: build.id,
    name: build.name,
    className: build.class,
    ascendancy: titleCase(build.ascendancyId),
    family: build.family,
    mainSkill: build.mainSkill,
    summary: build.summary,
    ratings: build.ratings,
    funRatings: build.funRatings,
    firstStepId: build.wizard?.firstStepId,
    tradeoff: build.wizard?.tradeoff,
    tags: [
      ...(build.wizard?.tags ?? []),
      ...(build.chips ?? []).filter(chip => chip.kind === 'playstyle')
        .map(chip => chip.label.toLowerCase()),
    ],
  }));
}

export function poe2WizardGuides(guides: readonly Poe2Guide[]): WizardGuide[] {
  return guides.map(guide => {
    const fact = poe2GemFact(guide.mainSkill, 'main');
    return {
      game: 'poe2',
      id: guide.id,
      name: guide.name,
      className: guide.className,
      ascendancy: guide.ascendancy,
      family: guide.family,
      mainSkill: guide.mainSkill,
      summary: guide.summary,
      ratings: guide.ratings,
      funRatings: guide.funRatings,
      firstStepId: guide.steps.leveling?.sub[0]?.id,
      tradeoff: guide.cons?.[0]?.text,
      tags: fact?.kind === 'skill' ? fact.tags : [],
    };
  });
}

export function wizardGuides(game: GameId): WizardGuide[] {
  return game === 'poe1' ? poe1WizardGuides(BUILDS) : poe2WizardGuides(POE2_GUIDES);
}
