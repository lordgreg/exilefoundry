export function formatMeasuredShare(
  share: number,
  capturedAt?: string,
): string {
  const date = capturedAt ? ` (captured ${capturedAt.slice(0, 10)})` : '';
  return `${share}% measured${date}`;
}
