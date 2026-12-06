import { describe, expect, it } from 'vitest';
import { buildPublishStatus } from './publish.ts';

describe('publication status', () => {
  it('publishes a signed guide', () => {
    expect(buildPublishStatus({ guideStatus: 'signed' })).toBe('verified');
  });

  it('publishes an auto-breadth summary', () => {
    expect(buildPublishStatus({ guideStatus: 'auto-breadth' })).toBe('verified');
  });

  it('keeps an unsigned or unresolved guide in draft', () => {
    expect(buildPublishStatus({ guideStatus: 'auto-retry' })).toBe('draft');
    expect(buildPublishStatus({ guideStatus: 'stale' })).toBe('draft');
    expect(buildPublishStatus({})).toBe('draft');
  });
});
