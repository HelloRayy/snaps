import React from 'react';
import { Smartphone, AlertTriangle } from 'lucide-react';
import { isAppVersionOutdated } from '../utils/versionUtils';
import { Badge, Tooltip } from './uistacks';

interface AppVersionBadgeProps {
  version?: string | null;
  latestVersion?: string | null;
  size?: 'sm' | 'md';
  emptyLabel?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function AppVersionBadge({
  version,
  latestVersion,
  size = 'sm',
  emptyLabel = '-',
  className = '',
  style = {},
}: AppVersionBadgeProps) {
  if (!version || version.trim() === '' || version === '-' || version.toLowerCase() === 'null') {
    return (
      <span
        className={`text-fg-subtle tabular-nums ${size === 'md' ? 'text-[12px]' : 'text-[11.5px]'} ${className}`}
        style={style}
        title="Belum terdeteksi / belum pernah membuka aplikasi"
      >
        {emptyLabel}
      </span>
    );
  }

  const isOutdated = isAppVersionOutdated(version, latestVersion);
  const tooltipText = isOutdated
    ? `Versi lama: ${version}${latestVersion ? ` (Tersedia rilis terbaru ${latestVersion})` : ' (Perlu pembaruan)'}`
    : `Versi terbaru terpasang di HP: ${version}`;

  return (
    <Tooltip content={tooltipText} placement="top">
      <span className={`inline-flex ${className}`} style={style}>
        <Badge tone={isOutdated ? 'warning' : 'success'} variant="soft" size={size === 'md' ? 'md' : 'sm'}>
          {isOutdated ? (
            <AlertTriangle className="h-3 w-3 mr-1 inline" />
          ) : (
            <Smartphone className="h-3 w-3 mr-1 inline" />
          )}
          <span className="tabular-nums">{version}</span>
        </Badge>
      </span>
    </Tooltip>
  );
}
