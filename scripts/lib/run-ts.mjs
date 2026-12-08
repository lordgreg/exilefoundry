#!/usr/bin/env node
/**
 * Runs a TypeScript script entry without a build step.
 *
 * The asset scripts are TypeScript because they share the typed core, but they
 * are invoked as plain Node CLIs. Bundling with esbuild keeps that contract
 * without each wrapper repeating the same ten lines.
 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

/** @param {URL} entryUrl Absolute file URL of the TypeScript entry. */
export async function runTsEntry(entryUrl) {
  const result = await build({
    entryPoints: [fileURLToPath(entryUrl)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  const source = result.outputFiles[0].text;
  await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}
