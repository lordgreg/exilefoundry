/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_ENV__: 'production' | 'development';
declare const __COMMIT_SHA__: string;

interface ImportMetaEnv {
  readonly EXILEFOUNDRY_OFFICIAL_ASSETS?: string;
}
