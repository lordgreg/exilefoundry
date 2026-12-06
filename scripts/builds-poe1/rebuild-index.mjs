#!/usr/bin/env node
/**
 * Rebuild `src/generated/poe1/builds/index.json` from the compiled detail files.
 *
 * The pooled verify runs one child per build, so its children must not write the
 * shared index. This is the single merge step: it reads the details the pool
 * just wrote and publishes the index the compiler would have produced.
 */
import { outDir } from './pipeline.mjs';
import { writeCatalogueIndex } from './index.mjs';
import { holdPipelineLock } from './lock.mjs';

holdPipelineLock('builds:index');

const index = writeCatalogueIndex(outDir);
console.log(`index: ${index.builds.length} builds (version ${index.version})`);