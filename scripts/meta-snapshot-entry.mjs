export function updateSnapshotSkill({
  existing,
  name,
  family,
  classes,
  topAscendancies,
  sharePairs,
  share,
  leveling,
  weapon,
  offhand,
  capturedAt,
  source,
}) {
  const isSeedEntry = existing?.dataProvenance?.kind === 'seed';
  const seedWeight =
    existing?.seedWeight ?? (isSeedEntry ? existing.playShare : undefined);
  const seedAscendancyShares =
    existing?.seedAscendancyShares ??
    (isSeedEntry ? existing.ascendancyShares : undefined);
  const measuredShare =
    share !== undefined
      ? Number(share)
      : isSeedEntry
        ? undefined
        : existing?.playShare;
  const measuredAscendancyShares =
    sharePairs.length > 0
      ? Object.fromEntries(sharePairs)
      : isSeedEntry
        ? undefined
        : existing?.ascendancyShares;
  const hasMetricCapture = share !== undefined || sharePairs.length > 0;

  return {
    id: name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
    name,
    family,
    classes,
    topAscendancies,
    ...(seedWeight !== undefined ? { seedWeight } : {}),
    ...(measuredShare !== undefined ? { playShare: measuredShare } : {}),
    ...(seedAscendancyShares ? { seedAscendancyShares } : {}),
    ...(measuredAscendancyShares
      ? { ascendancyShares: measuredAscendancyShares }
      : {}),
    leveling,
    ...(weapon
      ? { weapon: { itemClasses: [weapon] } }
      : existing?.weapon
        ? { weapon: existing.weapon }
        : {}),
    ...(offhand === null
      ? { offhand: null }
      : offhand
        ? { offhand: { itemClasses: [offhand] } }
        : existing?.offhand !== undefined
          ? { offhand: existing.offhand }
          : {}),
    ...(existing?.note &&
    !existing.note.startsWith('Retained from the seed snapshot')
      ? { note: existing.note }
      : {}),
    dataProvenance:
      hasMetricCapture || !existing?.dataProvenance
        ? { kind: 'captured', capturedAt, source }
        : existing.dataProvenance,
    ...(measuredShare !== undefined
      ? {
          playShareCapturedAt:
            share !== undefined ? capturedAt : existing.playShareCapturedAt,
        }
      : {}),
    ...(measuredAscendancyShares
      ? {
          ascendancySharesCapturedAt:
            sharePairs.length > 0
              ? capturedAt
              : existing.ascendancySharesCapturedAt,
        }
      : {}),
  };
}

export function snapshotProvenance(skills) {
  const kinds = new Set(skills.map((skill) => skill.dataProvenance.kind));
  if (kinds.size > 1) return 'mixed';
  return kinds.has('captured') ? 'captured' : 'seed';
}
