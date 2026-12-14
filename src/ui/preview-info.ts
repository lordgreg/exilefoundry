/** Build-time provenance written by the preview workflow, not fetched by clients. */
export interface PreviewPullRequest {
  number: number;
  title: string;
  headSha: string;
}

export interface PreviewInfo {
  baseSha: string;
  included: PreviewPullRequest[];
  conflicting: PreviewPullRequest[];
}

const isSha = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{40}$/i.test(value);

function isPreviewPullRequest(value: unknown): value is PreviewPullRequest {
  if (!value || typeof value !== 'object') return false;
  const pr = value as Partial<PreviewPullRequest>;
  return typeof pr.number === 'number' && Number.isSafeInteger(pr.number) &&
    pr.number > 0 && typeof pr.title === 'string' && isSha(pr.headSha);
}

export function parsePreviewInfo(json: string): PreviewInfo {
  const data = JSON.parse(json) as Partial<PreviewInfo> | null;
  if (!data || !isSha(data.baseSha) ||
    !Array.isArray(data.included) || !data.included.every(isPreviewPullRequest) ||
    !Array.isArray(data.conflicting) || !data.conflicting.every(isPreviewPullRequest)) {
    throw new Error('Invalid .preview-info.json deployment metadata');
  }
  const numbers = [...data.included, ...data.conflicting].map(pr => pr.number);
  if (new Set(numbers).size !== numbers.length) {
    throw new Error('Duplicate PR in .preview-info.json deployment metadata');
  }
  return { baseSha: data.baseSha, included: data.included, conflicting: data.conflicting };
}
