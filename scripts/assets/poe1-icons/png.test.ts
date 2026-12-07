import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { pngPixelSha256 } from './png.ts';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.byteLength);
  return Buffer.concat([length, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)]);
}

function png(
  width: number,
  height: number,
  scanlines: Buffer,
  colorType = 6,
  level = 6,
): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = colorType;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines, { level })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('hashes the decoded RGBA pixels, not the file bytes', () => {
  const pixels = Buffer.alloc(32 * 32 * 4);
  for (let index = 0; index < pixels.length; index += 1) pixels[index] = (index * 37) & 0xff;
  const rows: Buffer[] = [];
  for (let y = 0; y < 32; y += 1) {
    rows.push(Buffer.from([0]), pixels.subarray(y * 128, (y + 1) * 128));
  }
  const scanlines = Buffer.concat(rows);
  const fast = png(32, 32, scanlines, 6, 1);
  const slow = png(32, 32, scanlines, 6, 9);
  assert.ok(!fast.equals(slow), 'different deflate levels should produce different files');
  assert.equal(pngPixelSha256(fast), pngPixelSha256(slow));
  assert.equal(pngPixelSha256(fast), createHash('sha256').update(pixels).digest('hex'));
});

test('applies the Sub filter before hashing', () => {
  const first = Buffer.from([10, 20, 30, 255]);
  const second = Buffer.from([12, 25, 40, 255]);
  const filtered = Buffer.from([
    1,
    ...first,
    second[0]! - first[0]!,
    second[1]! - first[1]!,
    second[2]! - first[2]!,
    second[3]! - first[3]!,
  ]);
  const image = png(2, 1, filtered);
  const expected = createHash('sha256').update(Buffer.concat([first, second])).digest('hex');
  assert.equal(pngPixelSha256(image), expected);
});

test('rejects unsupported PNG formats', () => {
  assert.throws(() => pngPixelSha256(Buffer.from('not a png')), /not a PNG/);
  assert.throws(() => pngPixelSha256(png(1, 1, Buffer.from([0, 1, 2, 3]), 2)), /unsupported/);
});
