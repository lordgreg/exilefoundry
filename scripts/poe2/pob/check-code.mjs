import { createHash } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
import { OracleError, runOracle } from './oracle.mjs';

export function encodeBuild(xml) {
  return deflateSync(xml).toString('base64').replaceAll('+', '-').replaceAll('/', '_');
}

export function checkExportedCode(code, options) {
  if (typeof code !== 'string' || code.length === 0) {
    throw new OracleError('INVALID_EXPORTED_CODE', 'Expected the exact non-empty exported PoB2 code');
  }
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(code) || code.length % 4 === 1 ||
      (code.includes('=') && code.length % 4 !== 0)) {
    throw new OracleError('INVALID_EXPORTED_CODE', 'Exported PoB2 code has invalid base64url encoding');
  }
  let xml;
  try {
    const encoded = code.replaceAll('-', '+').replaceAll('_', '/');
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') !== code.replace(/=+$/, '')) {
      throw new Error('Non-canonical base64url encoding');
    }
    const result = inflateSync(bytes, { info: true });
    if (result.engine.bytesWritten !== bytes.length) throw new Error('Trailing compressed data');
    xml = result.buffer;
  } catch (error) {
    throw new OracleError('INVALID_EXPORTED_CODE', 'Exported PoB2 code could not be decoded', { cause: error.message });
  }
  if (!xml.length) throw new OracleError('INVALID_EXPORTED_CODE', 'Exported PoB2 code decoded to an empty payload');
  const result = runOracle(xml, options);
  return Object.freeze({
    ...result,
    exportedCodeSha256: createHash('sha256').update(code).digest('hex'),
  });
}

export function verifyExportRoundTrip(xml, options) {
  const exactCode = encodeBuild(xml);
  return checkExportedCode(exactCode, options);
}
