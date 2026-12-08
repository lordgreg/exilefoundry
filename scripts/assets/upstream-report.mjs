#!/usr/bin/env node
import { runTsEntry } from '../lib/run-ts.mjs';

await runTsEntry(new URL('./upstream-report.ts', import.meta.url));
