import path from 'node:path';
import { mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import appConfig from '../../vite.config.ts';

const directory = path.dirname(fileURLToPath(import.meta.url));

export default mergeConfig(appConfig, {
  root: path.resolve(directory, '../..'),
  server: { host: '127.0.0.1', port: 0 },
});
