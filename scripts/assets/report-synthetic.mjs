#!/usr/bin/env node
import { runTsEntry } from '../lib/run-ts.mjs';

await runTsEntry(new URL('./report-synthetic.ts', import.meta.url));
