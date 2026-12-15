/**
 * Shared checkpoint checks. Only explicit, comparable facts can establish an
 * error; absent facts are warnings, never assumed zero or implicitly verified.
 * Numeric evidence must be supplied from the exact authored configuration.
 */
const POE2_SKELETON_SKILLS = new Set([
  'Skeletal Warrior', 'Skeletal Warrior Minion',
  'Skeletal Cleric', 'Skeletal Cleric Minion',
  'Skeletal Sniper', 'Skeletal Sniper Minion',
  'Skeletal Arsonist', 'Skeletal Arsonist Minion',
  'Skeletal Reaver', 'Skeletal Reaver Minion',
  'Skeletal Storm Mage', 'Skeletal Storm Mage Minion',
]);

export function checkGameplay(steps, { gemData, checkpoints, label = 'guide' } = {}) {
  const errors = [], warnings = [];
  for (const step of steps) {
    const prefix = `${label}: step "${step.id}"`;
    const error = message => errors.push(`${prefix}: ${message}`);
    const unknown = message => warnings.push(`${prefix}: UNVERIFIED ${message}`);
    if (checkpoints && !Object.hasOwn(checkpoints, step.id)) error('missing passive checkpoint');
    if (step.gameplay?.playable === false) error('non-playable checkpoint; move refunds into the next playable transition');
    const groups = step.gems ?? [];
    const names = groups.flatMap(group => (group.gems ?? []).map(g => typeof g === 'string' ? g : g.name));
    // Pain Offering skewers a Skeleton in PoE 2; a companion cannot be the target.
    if (gemData?.game === 'poe2' && names.includes('Pain Offering') &&
        !names.some(name => POE2_SKELETON_SKILLS.has(name))) {
      error('Pain Offering requires a living Skeleton in the same step');
    }
    if (step.main && !names.includes(step.main)) unknown('main skill not explicitly listed; verify granted skills or aliases');
    if (gemData) {
      const records = name => gemData.gems?.[gemData.source?.aliases?.[name] ?? name] ?? [];
      // A name can exist as both a skill and a support (Unleash). The first
      // position is the active skill; later positions are supports, matching
      // the Build Planner and PoB export conventions.
      const recordFor = (name, index) => {
        const found = records(name);
        return found.find(g => (index === 0 ? g.kind === 'skill' : g.kind === 'support'))
          ?? found.find(g => g.kind === 'support')
          ?? found[0];
      };
      for (const group of groups) {
        const links = (group.gems ?? []).map(g => typeof g === 'string' ? g : g.name);
        if (!links.length) continue;
        const first = recordFor(links[0], 0);
        if (first?.kind === 'support') error(`group "${group.slot}" begins with a support, not an active skill`);
        // Tags are not complete compatibility rules. Flag multiple active gems
        // for inspection rather than treating meta-gem links as regular supports.
        const active = links.filter((name, index) => recordFor(name, index)?.kind === 'skill');
        // Blasphemy is a meta gem whose linked curse is intentionally a second
        // active skill in the same group; that is not an ambiguous support link.
        const blasphemyMeta = gemData?.game === 'poe2' && links.includes('Blasphemy');
        if (active.length > 1 && !blasphemyMeta) unknown(`group "${group.slot}" contains multiple active gems; verify meta-gem direction and links`);
      }
    }
    const facts = step.gameplay?.facts ?? [];
    if (!facts.length) unknown('resource, target, acquisition and equipment feasibility have no structured evidence; review manually');
    else {
      const missing = ['reservation', 'skill-dependency', 'target', 'support-compatibility', 'acquisition', 'socket-capacity', 'equipment-requirement', 'respec'].filter(check => !facts.some(fact => fact.check === check));
      if (missing.length) unknown(`no structured facts for ${missing.join(', ')}; inspect applicability manually`);
    }
    for (const fact of facts) {
      if (!fact.source || !['observed', 'validated', 'verified'].includes(fact.status)) {
        unknown(`${fact.check} (${fact.context}): no verified configuration evidence`);
        continue;
      }
      // Known comparable bounds, not item level, tooltip estimates or values
      // summed across inactive weapon sets. Each context stands independently.
      if (fact.check === 'reservation') {
        if (fact.satisfied === false) {
          error(`${fact.check} (${fact.context}): verified prerequisite not met`);
          continue;
        }
        const hasAvailable = typeof fact.available === 'number';
        const hasRequired = typeof fact.required === 'number';
        if (!hasAvailable || !hasRequired) {
          // An explicitly verified zero has required: 0. A missing numeric
          // reservation is UNVERIFIED and must never be read as zero.
          unknown(`${fact.check} (${fact.context}): missing explicit numeric reservation; zero is not assumed`);
        } else if (fact.available < fact.required) {
          error(`${fact.check} (${fact.context}): requires ${fact.required}, has ${fact.available}`);
        }
        continue;
      }
      if (typeof fact.available === 'number' && typeof fact.required === 'number') {
        if (fact.available < fact.required) error(`${fact.check} (${fact.context}): requires ${fact.required}, has ${fact.available}`);
      } else if (fact.satisfied === false) {
        error(`${fact.check} (${fact.context}): verified prerequisite not met`);
      } else if (fact.satisfied !== true) {
        unknown(`${fact.check} (${fact.context}): missing comparable facts`);
      }
    }
  }
  return { errors, warnings };
}
