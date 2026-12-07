import { REPO_URL, SITE_ORIGIN } from '../core/site.ts';

export interface DevBannerProps {
  env?: string;
  commitSha?: string;
  repoUrl?: string;
  prodUrl?: string;
}

const DEFAULT_ENV =
  typeof __BUILD_ENV__ === 'string' ? __BUILD_ENV__ : 'production';
const DEFAULT_SHA =
  typeof __COMMIT_SHA__ === 'string' ? __COMMIT_SHA__ : '';

/**
 * Non-production banner rendered above the sticky site header so visitors
 * and testers can tell at a glance whether they are on DEV or a PR preview.
 */
export default function DevBanner({
  env = DEFAULT_ENV,
  commitSha = DEFAULT_SHA,
  repoUrl = REPO_URL,
  prodUrl = SITE_ORIGIN,
}: DevBannerProps) {
  if (env !== 'development' && env !== 'preview') {
    return null;
  }

  const preview = env === 'preview';
  const trimmedSha = commitSha.trim();
  const shortSha = trimmedSha ? trimmedSha.slice(0, 7) : '';
  const trimmedRepo = repoUrl.trim().replace(/\/+$/, '');

  return (
    <div
      role="status"
      aria-label={preview ? 'Preview environment' : 'Development environment'}
      className="border-b border-gold-400/40 bg-ink-950 px-5 py-2 text-xs text-zinc-300 sm:px-8"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="rounded border border-gold-400/40 bg-gold-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-300">
            {preview ? 'PREVIEW ENVIRONMENT' : 'DEV ENVIRONMENT'}
          </span>
          {shortSha && (
            <span className="font-mono text-zinc-400">
              {trimmedRepo ? (
                <a
                  href={`${trimmedRepo}/commit/${trimmedSha}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-zinc-600 underline-offset-2 transition-colors hover:text-gold-200 hover:decoration-gold-400"
                >
                  {shortSha}
                </a>
              ) : (
                shortSha
              )}
            </span>
          )}
        </div>
        <a
          href={prodUrl}
          className="font-medium text-gold-300 underline decoration-gold-400/40 underline-offset-2 transition-colors hover:text-gold-200"
        >
          Go to production
        </a>
      </div>
    </div>
  );
}
