import { deflateRawSync, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodePobCode, MAX_POB_CODE_LENGTH } from './decode.ts';

function codeFor(xml: string, raw = false): string {
  const bytes = raw ? deflateRawSync(Buffer.from(xml)) : deflateSync(Buffer.from(xml));
  return bytes.toString('base64url');
}

describe('decodePobCode', () => {
  it('decodes a zlib-wrapped PoB code with whitespace and URL-safe base64', async () => {
    const xml = '<?xml version="1.0"?><PathOfBuilding><Build level="12"/></PathOfBuilding>';
    const code = codeFor(xml);
    await expect(decodePobCode(`  ${code.slice(0, 12)}\n${code.slice(12)}  `)).resolves.toBe(xml);
  });

  it('accepts a raw-deflate payload used by some community tools', async () => {
    const xml = '<PathOfBuilding><Build level="1"/></PathOfBuilding>';
    await expect(decodePobCode(codeFor(xml, true))).resolves.toBe(xml);
  });

  it('explains how to fix an empty, malformed or truncated code', async () => {
    await expect(decodePobCode('   ')).rejects.toThrow('Paste a Path of Building code first');
    await expect(decodePobCode('not a pob code!')).rejects.toThrow('not a valid Path of Building code');
    await expect(decodePobCode(codeFor('<PathOfBuilding/>').slice(0, 12))).rejects.toThrow(
      'could not be decompressed',
    );
    await expect(decodePobCode('A'.repeat(MAX_POB_CODE_LENGTH + 4))).rejects.toThrow('too long');
  });
});
