#!/usr/bin/env node
import { runTsEntry } from '../lib/run-ts.mjs';

await runTsEntry(new URL('./import-official-tree.ts', import.meta.url));
