/** Cloudflare branches that produce a non-production artifact.
 * `develop` is DEV; `preview` is the derived preview lane rebuilt from
 * `develop` plus eligible PRs carrying the `dev-preview` label. Every other branch
 * fails closed as production.
 */
const DEVELOPMENT_BRANCHES = new Set(['develop']);
const PREVIEW_BRANCHES = new Set(['preview']);

/** Resolve the same deployment context for Vite and generated documentation.
 * Explicit production remains a fail-closed override for release builds.
 * @param {NodeJS.ProcessEnv} env
 * @returns {'production' | 'development' | 'preview'}
 */
export function readDeployEnv(env = process.env) {
  const raw = env.DEPLOY_ENV;
  if (raw && raw !== 'production' && raw !== 'development' && raw !== 'preview') {
    throw new Error(
      `Invalid DEPLOY_ENV "${raw}": expected "production", "development" or "preview".`,
    );
  }
  if (raw === 'production') return 'production';
  if (raw === 'preview') return 'preview';
  if (env.CF_PAGES_BRANCH) {
    if (PREVIEW_BRANCHES.has(env.CF_PAGES_BRANCH)) return 'preview';
    return DEVELOPMENT_BRANCHES.has(env.CF_PAGES_BRANCH)
      ? 'development'
      : 'production';
  }
  return raw === 'development' ? 'development' : 'production';
}
