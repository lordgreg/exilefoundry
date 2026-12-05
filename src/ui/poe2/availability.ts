/** Hosted development includes candidates; production never does. */
export const POE2_LOCAL_CANDIDATE =
  __BUILD_ENV__ === 'development' ||
  (import.meta.env.DEV && import.meta.env.VITE_POE2_BETA_CANDIDATE === '1');
