import { describe, expect, it } from 'vitest';
import { combineFileNotices } from './BuildFilesPanel.tsx';

describe('shared build files sync notice', () => {
  it('combines results without implying every file was updated when some are current', () => {
    expect(combineFileNotices({})).toBeNull();
    expect(combineFileNotices({
      planner: { kind: 'success', title: 'Planner is current' },
      filter: { kind: 'success', title: 'Filter synced', detail: 'guide.filter' },
    })).toEqual({
      kind: 'success',
      title: 'Build file sync complete',
      detail: 'Planner is current · Filter synced: guide.filter',
    });
  });
  it('keeps a failed file prominent instead of hiding it behind a successful sync', () => {
    expect(combineFileNotices({
      planner: { kind: 'error', title: 'Planner changed externally', detail: 'Left untouched' },
      filter: { kind: 'success', title: 'Filter synced' },
    })).toEqual({
      kind: 'error',
      title: 'Some build files need attention',
      detail: 'Planner changed externally: Left untouched · Filter synced',
    });
  });
});
