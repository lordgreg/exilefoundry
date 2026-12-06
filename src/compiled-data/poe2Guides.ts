import placeholder from '../builds-poe2/placeholder.json';

export interface Poe2GuideStep {
  id: string;
  label: string;
  level: number;
  summary: string;
}

export interface Poe2GuideSection {
  id: string;
  title: string;
  body: string;
}

export interface Poe2Guide {
  schemaVersion: 1;
  game: 'poe2';
  id: string;
  name: string;
  className: string;
  ascendancy: string;
  mainSkill: string;
  summary: string;
  status: 'placeholder';
  updatedAt: string;
  steps: Poe2GuideStep[];
  sections: Poe2GuideSection[];
}

export const POE2_GUIDES: readonly Poe2Guide[] = [placeholder as Poe2Guide];

export function getPoe2Guide(id: string): Poe2Guide | undefined {
  return POE2_GUIDES.find((guide) => guide.id === id);
}
