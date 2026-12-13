/**
 * Shared checkpoint checks. Only explicit, comparable facts can establish an
 * error; absent facts are warnings, never assumed zero or implicitly verified.
 * Numeric evidence must be supplied from the exact authored configuration.
 */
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
    if (step.main && !names.includes(step.main)) unknown('main skill not explicitly listed; verify granted skills or aliases');
    if (gemData) {
      const records = name => gemData.gems?.[gemData.source?.aliases?.[name] ?? name] ?? [];
      for (const group of groups) {
        const links = (group.gems ?? []).map(g => typeof g === 'string' ? g : g.name);
        if (!links.length) continue;
        const first = records(links[0]);
        if (first.length && first.every(g => g.kind === 'support')) error(`group "${group.slot}" begins with a support, not an active skill`);
        // Tags are not complete compatibility rules. Flag multiple active gems
        // for inspection rather than treating meta-gem links as regular supports.
        const active = links.filter(name => records(name).some(g => g.kind === 'skill'));
        if (active.length > 1) unknown(`group "${group.slot}" contains multiple active gems; verify meta-gem direction and links`);
      }
    }
    const facts = step.gameplay?.facts ?? [];
    if (!facts.length) unknown('resource, target, acquisition and equipment feasibility have no structured evidence; review manually');
    else {
      const missing = ['reservation', 'skill-dependency', 'target', 'support-compatibility', 'acquisition', 'socket-capacity', 'equipment-requirement', 'respec'].filter(check => !facts.some(fact => fact.check === check));
      if (missing.length) unknown(`no structured facts for ${missing.join(', ')}; inspect applicability manually`);
    }
    for (const fact of facts) {
      if (!fact.source || !['observed', 'validated'].includes(fact.status)) {
        unknown(`${fact.check} (${fact.context}): no verified configuration evidence`);
        continue;
      }
      // Known comparable bounds, not item level, tooltip estimates or values
      // summed across inactive weapon sets. Each context stands independently.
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
