/** PoB's URL-safe, zlib-compatible code, using the browser's native compression API. */
export async function encodePobXml(xml) {
  const bytes = new TextEncoder().encode(xml);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (const byte of compressed) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_');
}
