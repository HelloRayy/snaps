import { Server, RefreshCw } from 'lucide-react';
import { Badge, Card } from './uistacks';

interface ServerStatusGaugeCardProps {
  uptimePercentage?: number;
  statusText?: 'Live' | 'Success' | 'Degraded' | 'Offline';
  statusLabel?: string;
  latencyMs?: number | null;
  isChecking?: boolean;
  lastCheckedTime?: string;
  onClick?: () => void;
}

export function ServerStatusGaugeCard({
  uptimePercentage = 100,
  statusText = 'Live',
  statusLabel,
  latencyMs,
  isChecking = false,
  lastCheckedTime,
  onClick,
}: ServerStatusGaugeCardProps) {
  const radius = 30;
  const strokeWidth = 5;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.min(100, Math.max(0, uptimePercentage));
  const strokeDashoffset = circumference - (clampedPercent / 100) * circumference;

  const isLive = statusText === 'Live' || statusText === 'Success';
  const isDegraded = statusText === 'Degraded';

  const statusColor = isChecking
    ? 'var(--select-text)'
    : isLive
    ? 'var(--success)'
    : isDegraded
    ? 'var(--warning)'
    : 'var(--danger)';

  const tone = isChecking
    ? 'accent'
    : isLive
    ? 'success'
    : isDegraded
    ? 'warning'
    : 'danger';

  const headline =
    statusLabel ||
    (isChecking
      ? 'Mengukur Ping...'
      : isLive
      ? 'Sistem Normal'
      : isDegraded
      ? 'Latensi Tinggi'
      : 'Koneksi Terputus');

  return (
    <Card
      padding="md"
      onClick={onClick}
      className={`flex flex-col justify-between gap-3 h-full ${
        onClick ? 'cursor-pointer hover:bg-raised/60 transition-colors' : ''
      }`}
      title="Klik untuk melihat status monitor server lengkap"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] leading-5 text-fg-muted">Status Server</p>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[10px] bg-raised text-fg-muted">
          {isChecking ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Server className="h-3.5 w-3.5" />
          )}
        </span>
      </div>

      <div className="flex items-center gap-3.5 py-1">
        <div className="relative h-[70px] w-[70px] shrink-0">
          <svg
            width="70"
            height="70"
            viewBox="0 0 70 70"
            className="-rotate-90 block"
            aria-hidden="true"
          >
            <circle
              cx="35"
              cy="35"
              r={radius}
              fill="none"
              stroke="var(--track)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx="35"
              cy="35"
              r={radius}
              fill="none"
              stroke={statusColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[14px] font-medium text-fg tabular-nums leading-none">
              {clampedPercent}%
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-[14px] font-medium text-fg truncate">{headline}</div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge tone={tone} variant="soft" size="sm">
              {statusText}
            </Badge>
            {latencyMs != null && (
              <span className="text-[11.5px] text-fg-muted tabular-nums">{latencyMs} ms</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-fg-subtle border-t border-border-soft pt-2">
        <span>Supabase Edge</span>
        <span className="tabular-nums">{lastCheckedTime || 'Live ping'}</span>
      </div>
    </Card>
  );
}
