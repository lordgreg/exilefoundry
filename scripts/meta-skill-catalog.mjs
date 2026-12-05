export function supportedSkillNames(catalog, extraNames) {
  return new Set([...catalog.skills.map((skill) => skill.name), ...extraNames]);
}
