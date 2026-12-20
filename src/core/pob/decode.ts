/** A pasted Path of Building code is a URL-safe base64 zlib stream of XML. */
export const MAX_POB_CODE_LENGTH = 2_000_000;

/** Refuse decompressed XML larger than this so a hostile code cannot exhaust memory. */
export const MAX_POB_XML_BYTES = 4 * 1024 * 1024;

class PobPayloadTooLarge extends Error {}

function base64ToBytes(normalized: string): Uint8Array {
  const standard = normalized.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (standard.length === 0 || standard.length % 4 === 1 || !/^[A-Za-z0-9+/]+$/.test(standard)) {
    throw new Error('That is not a valid Path of Building code.');
  }
  const binary = atob(standard.padEnd(Math.ceil(standard.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function inflateBounded(bytes: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array> {
  const stream = new Blob([bytes as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream(format));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    length += value.byteLength;
    if (length > MAX_POB_XML_BYTES) {
      await reader.cancel();
      throw new PobPayloadTooLarge();
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

/**
 * Decode a pasted PoB code into its XML text. Accepts whitespace and both
 * URL-safe and standard base64, and tries zlib-wrapped deflate before raw
 * deflate because some community tools wrap the payload differently.
 */
export async function decodePobCode(code: string): Promise<string> {
  const trimmed = code.trim();
  if (!trimmed) throw new Error('Paste a Path of Building code first.');
  const normalized = trimmed.replace(/\s+/g, '');
  if (normalized.length > MAX_POB_CODE_LENGTH) {
    throw new Error('That Path of Building code is too long to open.');
  }
  const bytes = base64ToBytes(normalized);

  let inflated: Uint8Array | null = null;
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      inflated = await inflateBounded(bytes, format);
      break;
    } catch (error) {
      if (error instanceof PobPayloadTooLarge) {
        throw new Error('That Path of Building code expands to too much data to open.');
      }
    }
  }
  if (!inflated) {
    throw new Error('The code could not be decompressed. Copy the complete Path of Building code and try again.');
  }
  return new TextDecoder().decode(inflated);
}
