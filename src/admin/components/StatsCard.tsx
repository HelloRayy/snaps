import { useId } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Users,
  ShoppingBag,
  FileText,
  MapPin,
  Activity,
} from 'lucide-react';
import { Badge, Card } from './uistacks';

export type StatTileColor = 'c1' | 'c2' | 'c3' | 'c4';

interface StatsCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  iconClass: string;
  colorVariant?: StatTileColor;
  delta?: string;
  deltaPeriod?: string;
  deltaPositive?: boolean;
  sparklineData?: number[];
  onClick?: () => void;
}

const defaultSparklines: Record<StatTileColor, number[]> = {
  c1: [32, 36, 31, 40, 44, 41, 48, 46, 52, 49, 56, 60, 58, 64, 62, 68],
  c2: [55, 58, 62, 60, 65, 63, 68, 64, 70, 67, 71, 68, 73, 70, 76, 72],
  c3: [20, 22, 25, 24, 28, 30, 32, 31, 35, 38, 42, 40, 45, 48, 47, 52],
  c4: [40, 42, 39, 45, 48, 46, 50, 49, 55, 53, 58, 62, 60, 65, 63, 67],
};

function resolveIcon(iconClass: string) {
  if (iconClass.includes('users') || iconClass.includes('user')) return Users;
  if (iconClass.includes('cart') || iconClass.includes('bag') || iconClass.includes('order')) return ShoppingBag;
  if (iconClass.includes('map') || iconClass.includes('location')) return MapPin;
  if (iconClass.includes('file') || iconClass.includes('newspaper') || iconClass.includes('post') || iconClass.includes('boxes')) return FileText;
  return Activity;
}

export function StatsCard({
  title,
  value,
  iconClass,
  colorVariant = 'c1',
  delta = '12.5%',
  deltaPeriod = 'vs bulan lalu',
  deltaPositive = true,
  sparklineData,
  onClick,
}: StatsCardProps) {
  const gradientId = useId();
  const Icon = resolveIcon(iconClass);
  const points =
    sparklineData && sparklineData.length >= 2 ? sparklineData : defaultSparklines[colorVariant];

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const width = 260;
  const height = 44;

  const coords = points.map((val, idx) => {
    const x = (idx / (points.length - 1)) * width;
    const y = height - ((val - min) / range) * (height - 10) - 5;
    return { x, y };
  });

  const pathD = coords.reduce(
    (acc, pt, i) => (i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`),
    ''
  );
  const areaD = `${pathD} L ${width},${height} L 0,${height} Z`;
  const strokeColor = deltaPositive ? 'var(--fg)' : 'var(--danger)';

  return (
    <Card
      padding="md"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`group flex flex-col justify-between gap-3 ${
        onClick
          ? 'cursor-pointer hover:bg-raised/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)] transition-colors'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] leading-5 text-fg-muted truncate flex items-center gap-1">
          <span>{title}</span>
          {onClick && (
            <ChevronRight className="h-3.5 w-3.5 text-fg-subtle opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
          )}
        </p>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[10px] bg-raised text-fg-muted">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="space-y-1.5">
        <p className="text-[28px] font-medium leading-9 tracking-[-0.02em] text-fg tabular-nums">
          {value}
        </p>
        <div className="flex items-center gap-2">
          <Badge tone={deltaPositive ? 'success' : 'danger'} variant="soft" size="sm">
            {deltaPositive ? (
              <ArrowUpRight className="h-3 w-3 mr-0.5 inline" />
            ) : (
              <ArrowDownRight className="h-3 w-3 mr-0.5 inline" />
            )}
            {delta}
          </Badge>
          <span className="text-[11.5px] text-fg-subtle truncate">{deltaPeriod}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-11 block"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#${gradientId})`} />
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Card>
  );
}
