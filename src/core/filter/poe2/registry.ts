import registry from '../../data/poe2-registry.json';

export const POE2_FILTER_REGISTRY = Object.freeze({
  classes: Object.freeze([...registry.classes]),
  bases: Object.freeze([...registry.bases]),
});

export function isPoe2RegistryName(
  condition: 'Class' | 'BaseType',
  value: string,
): boolean {
  return (condition === 'Class'
    ? POE2_FILTER_REGISTRY.classes
    : POE2_FILTER_REGISTRY.bases
  ).includes(value);
}
