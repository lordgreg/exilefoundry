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
    return env.CF_PAGES_BRANCH === 'develop' ? 'development' : 'production';
  }
  return raw === 'development' ? 'development' : 'production';
}
