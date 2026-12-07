import data from '../generated/poe1/builds/pob-links.json';

export interface PobLink {
  id: string;
  url: string;
  codeHash: string;
}

const links = data as unknown as {
  schemaVersion: number;
  links: Record<string, PobLink>;
};

export function getPobLink(buildId: string, currentCodeHash: string): PobLink | undefined {
  const link = links.links[buildId];
  return link && currentCodeHash.slice(0, 16) === link.codeHash ? link : undefined;
}

export const POB_LINKS = links.links;
