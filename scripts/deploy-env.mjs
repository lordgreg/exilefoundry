/** Cloudflare branches that produce the development artifact.
 * `preview` is the derived preview lane rebuilt from `develop` plus the PR
 * carrying the `dev-preview` label. Every other branch fails closed as
 * production.
 */
const DEVELOPMENT_BRANCHES = new Set(['develop', 'preview']);

/** Resolve the same deployment context for Vite and generated documentation.
 * Explicit production remains a fail-closed override for release builds.
 * @param {NodeJS.ProcessEnv} env
 * @returns {'production' | 'development'}
 */
export function readDeployEnv(env = process.env) {
  const raw = env.DEPLOY_ENV;
  if (raw && raw !== 'production' && raw !== 'development') {
    throw new Error(
      `Invalid DEPLOY_ENV "${raw}": expected "production" or "development".`,
    );
  }
  if (raw === 'production') return 'production';
  if (env.CF_PAGES_BRANCH) {
    return DEVELOPMENT_BRANCHES.has(env.CF_PAGES_BRANCH)
      ? 'development'
      : 'production';
  }
  return raw === 'development' ? 'development' : 'production';
}
