import { REPO_URL, SITE_ORIGIN } from '../core/site.ts';
import type { PreviewInfo, PreviewPullRequest } from './preview-info.ts';

export interface DevBannerProps {
  env?: string;
  commitSha?: string;
  repoUrl?: string;
  prodUrl?: string;
  previewInfo?: PreviewInfo | null;
}

const DEFAULT_ENV =
  typeof __BUILD_ENV__ === 'string' ? __BUILD_ENV__ : 'production';
const DEFAULT_SHA =
  typeof __COMMIT_SHA__ === 'string' ? __COMMIT_SHA__ : '';
const DEFAULT_PREVIEW_INFO =
  typeof __PREVIEW_INFO__ !== 'undefined' ? __PREVIEW_INFO__ : null;

function PreviewPrLink({ pr, conflict, repoUrl }: {
  pr: PreviewPullRequest;
  conflict: boolean;
  repoUrl: string;
}) {
  const status = conflict ? 'Skipped due to merge conflict' : 'Included in preview';
  const title = `${status} — #${pr.number}: ${pr.title}`;
  const className = `${conflict ? 'text-orange-300' : 'text-emerald-300'} font-medium`;
  return repoUrl ? (
    <a
      href={`${repoUrl}/pull/${pr.number}`}
      target="_blank"
      rel="noreferrer noopener"
      title={title}
      aria-label={title}
      className={`${className} underline decoration-current/40 underline-offset-2 hover:decoration-current`}
    >
      #{pr.number}
    </a>
  ) : (
    <span className={className} title={title}>#{pr.number}</span>
  );
}

/**
 * Non-production banner rendered above the sticky site header so visitors
 * and testers can tell at a glance whether they are on DEV or a PR preview.
 */
export default function DevBanner({
  env = DEFAULT_ENV,
  commitSha = DEFAULT_SHA,
  repoUrl = REPO_URL,
  prodUrl = SITE_ORIGIN,
  previewInfo = DEFAULT_PREVIEW_INFO,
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
      <div className={preview
        ? 'mx-auto flex max-w-6xl flex-nowrap items-center justify-between gap-x-4 overflow-x-auto whitespace-nowrap'
        : 'mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1'}
      >
        <div className={preview
          ? 'flex shrink-0 flex-nowrap items-center gap-x-3'
          : 'flex flex-wrap items-center gap-x-3 gap-y-1'}
        >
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
          {preview && previewInfo && (
            <div className="flex flex-nowrap items-center gap-x-2" aria-label="Preview pull requests">
              <span aria-hidden="true">·</span>
              {previewInfo.included.length === 0 ? (
                <span className="text-zinc-400">Develop only</span>
              ) : (
                <>
                  <span className="text-zinc-400">PRs</span>
                  {previewInfo.included.map(pr => (
                    <PreviewPrLink key={pr.number} pr={pr} conflict={false} repoUrl={trimmedRepo} />
                  ))}
                </>
              )}
              {previewInfo.conflicting.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-orange-300">Conflicts</span>
                  {previewInfo.conflicting.map(pr => (
                    <PreviewPrLink key={pr.number} pr={pr} conflict={true} repoUrl={trimmedRepo} />
                  ))}
                </>
              )}
            </div>
          )}
        </div>
        <a
          href={prodUrl}
          className={`${preview ? 'shrink-0 ' : ''}font-medium text-gold-300 underline decoration-gold-400/40 underline-offset-2 transition-colors hover:text-gold-200`}
        >
          Go to production
        </a>
      </div>
    </div>
  );
}
