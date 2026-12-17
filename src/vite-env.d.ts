/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_ENV__: 'production' | 'development' | 'preview';
declare const __SITE_ORIGIN__: string;
declare const __COMMIT_SHA__: string;
declare const __PREVIEW_INFO__: import('./ui/preview-info.ts').PreviewInfo | null;
