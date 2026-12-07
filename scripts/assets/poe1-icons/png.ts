/**
 * Minimal PNG pixel hashing for the PoE 1 icon pipeline.
 *
 * GGG's CDN re-encodes the same artwork with different deflate streams over
 * time, so the file bytes are not stable. The decoded RGBA pixels are. We only
 * accept the 8-bit non-interlaced RGBA PNGs the CDN serves for item art and
 * hash the unfiltered pixel buffer, which is stable across re-encodes.
 */
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function isPng(body: Buffer): boolean {
  return body.byteLength >= PNG_SIGNATURE.length
    && body.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
}

export function pngPixelSha256(body: Buffer): string {
  if (!isPng(body)) throw new Error('response is not a PNG');
  const { width, height, idat } = parsePng(body);
  const stride = width * 4;
  const expected = height * (stride + 1);
  const scanlines = inflateSync(idat);
  if (scanlines.byteLength !== expected) {
    throw new Error(`PNG scanline length ${scanlines.byteLength} does not match ${expected}`);
  }
  const pixels = unfilter(scanlines, width, height, 4);
  return createHash('sha256').update(pixels).digest('hex');
}

function parsePng(body: Buffer): { width: number; height: number; idat: Buffer } {
  let offset = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  const idat: Buffer[] = [];
  while (offset + 12 <= body.byteLength) {
    const length = body.readUInt32BE(offset);
    const type = body.subarray(offset + 4, offset + 8).toString('latin1');
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > body.byteLength) throw new Error('truncated PNG chunk');
    if (type === 'IHDR') {
      if (length !== 13) throw new Error('invalid PNG header');
      width = body.readUInt32BE(start);
      height = body.readUInt32BE(start + 4);
      const bitDepth = body[start + 8];
      const colorType = body[start + 9];
      const interlace = body[start + 12];
      if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) {
        throw new Error(`unsupported PNG format (depth ${bitDepth}, color ${colorType}, interlace ${interlace})`);
      }
      if (width <= 0 || height <= 0 || width > 4096 || height > 4096) {
        throw new Error(`invalid PNG dimensions ${width}x${height}`);
      }
      sawHeader = true;
    } else if (type === 'IDAT') {
      idat.push(body.subarray(start, end));
    } else if (type === 'IEND') {
      break;
    }
    offset = end + 4;
  }
  if (!sawHeader || idat.length === 0) throw new Error('PNG is missing its header or image data');
  return { width, height, idat: Buffer.concat(idat) };
}

function unfilter(scanlines: Buffer, width: number, height: number, bpp: number): Buffer {
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  let source = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = scanlines[source];
    source += 1;
    const row = y * stride;
    const previous = row - stride;
    for (let x = 0; x < stride; x += 1) {
      const raw = scanlines[source];
      source += 1;
      const left = x >= bpp ? pixels[row + x - bpp]! : 0;
      const up = y > 0 ? pixels[previous + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? pixels[previous + x - bpp]! : 0;
      let value: number;
      switch (filter) {
        case 0: value = raw; break;
        case 1: value = raw + left; break;
        case 2: value = raw + up; break;
        case 3: value = raw + ((left + up) >> 1); break;
        case 4: value = raw + paeth(left, up, upLeft); break;
        default: throw new Error(`unsupported PNG filter ${filter}`);
      }
      pixels[row + x] = value & 0xff;
    }
  }
  return pixels;
}

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);
  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) return left;
  if (upDistance <= upLeftDistance) return up;
  return upLeft;
}
