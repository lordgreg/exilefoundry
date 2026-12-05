import { useState } from 'react';
import {
  isTrustedResolveAssetResult,
  localAssetUrl,
  type ResolveAssetResult,
} from '../../core/assets/resolve.ts';
import type { AssetDescriptor } from '../../core/assets/placeholders.ts';
import AssetPlaceholder from './AssetPlaceholder.tsx';

const OPERATIONS = new Set(['access', 'cache', 'convert', 'display', 'redistribute', 'commercial']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasPermission(result: ResolveAssetResult, operation: string): boolean {
  if (!Array.isArray(result.decisions) || !result.decisions.every((decision) =>
    isRecord(decision)
      && typeof decision.operation === 'string'
      && OPERATIONS.has(decision.operation)
      && ['allowed', 'denied', 'unresolved'].includes(String(decision.state)),
  )) return false;
  const matches = result.decisions.filter((decision) => isRecord(decision) && decision.operation === operation);
  return matches.length === 1 && matches[0]?.state === 'allowed';
}

function isDescriptor(value: unknown): value is AssetDescriptor {
  if (!isRecord(value)) return false;
  return (value.kind === 'local' || value.kind === 'remote' || value.kind === 'placeholder')
    && (value.game === 'poe1' || value.game === 'poe2')
    && typeof value.entityType === 'string' && value.entityType.length > 0
    && typeof value.canonicalId === 'string' && value.canonicalId.length > 0
    && typeof value.alt === 'string' && value.alt.length > 0
    && typeof value.accessibleLabel === 'string' && value.accessibleLabel.length > 0;
}

export function approvedAssetUrl(result: ResolveAssetResult, baseUrl: string): string | undefined {
  if (!isTrustedResolveAssetResult(result) || !isRecord(result) || !isDescriptor(result.descriptor)) return undefined;
  const { descriptor } = result;
  if (descriptor.kind === 'placeholder' || !hasPermission(result, 'display')) return undefined;

  if (descriptor.kind === 'remote') {
    if (!hasPermission(result, 'access') || typeof descriptor.remoteUrl !== 'string'
      || !/^https?:\/\/[^/]+(?:\/|$)/i.test(descriptor.remoteUrl)) return undefined;
    return descriptor.remoteUrl;
  }

  if (!hasPermission(result, 'redistribute') || typeof descriptor.localPath !== 'string') return undefined;
  try {
    return localAssetUrl(baseUrl, descriptor.localPath);
  } catch {
    return undefined;
  }
}

export default function AssetImage({
  result,
  decorative = false,
  className = '',
  width = 48,
  height = 48,
}: {
  result: ResolveAssetResult;
  decorative?: boolean;
  className?: string;
  width?: number;
  height?: number;
}) {
  const descriptor = isRecord(result) && isDescriptor(result.descriptor) ? result.descriptor : undefined;
  const resolvedSource = approvedAssetUrl(result, import.meta.env.BASE_URL);
  const assetIdentity = JSON.stringify([
    descriptor?.game,
    descriptor?.entityType,
    descriptor?.canonicalId,
    descriptor?.kind,
    resolvedSource,
    descriptor?.kind === 'local' ? descriptor.localPath : undefined,
    descriptor?.kind === 'remote' ? descriptor.remoteUrl : undefined,
  ]);
  const [failedAssetIdentity, setFailedAssetIdentity] = useState<string>();
  const failed = failedAssetIdentity === assetIdentity;
  const source = failed ? undefined : resolvedSource;
  const fallbackDescriptor = descriptor ?? {
    kind: 'placeholder',
    game: 'poe1',
    entityType: 'item',
    canonicalId: 'unknown',
    alt: 'Unavailable asset',
    accessibleLabel: 'Unavailable asset',
  };
  const label = descriptor?.accessibleLabel ?? 'Unavailable asset';

  return (
    <span
      className={`inline-flex max-w-full align-middle ${className}`}
      style={{ width: `min(${width}px, 100%)`, height }}
    >
      {source ? (
        <img
          src={source}
          alt={decorative ? '' : label}
          aria-hidden={decorative || undefined}
          className="h-full w-full rounded-sm bg-[linear-gradient(45deg,#30343b_25%,transparent_25%,transparent_75%,#30343b_75%),linear-gradient(45deg,#30343b_25%,#20242a_25%,#20242a_75%,#30343b_75%)] bg-[length:12px_12px] bg-[position:0_0,6px_6px] object-contain"
          loading="lazy"
          onError={() => setFailedAssetIdentity(assetIdentity)}
        />
      ) : (
        <AssetPlaceholder descriptor={fallbackDescriptor} decorative={decorative} className="text-[1rem]" />
      )}
    </span>
  );
}
