import { CheckCircle2, ChevronRight, Flag, KeyRound, ShieldAlert } from 'lucide-react';
import type { AdminTab } from './AdminSidebar';
import { Badge, Skeleton } from './uistacks';

interface ActionTriageStripProps {
  pendingReportsCount: number;
  pendingResetsCount: number;
  securityAlertsCount: number;
  isLoading?: boolean;
  onNavigateTab: (tab: AdminTab) => void;
}

export function ActionTriageStrip({
  pendingReportsCount,
  pendingResetsCount,
  securityAlertsCount,
  isLoading = false,
  onNavigateTab,
}: ActionTriageStripProps) {
  if (isLoading) {
    return (
      <div className="flex flex-wrap items-center gap-2 min-h-[38px]">
        <Skeleton shape="block" width={120} height={28} radius={999} />
        <Skeleton shape="block" width={168} height={34} radius={999} delay={0.05} />
        <Skeleton shape="block" width={164} height={34} radius={999} delay={0.1} />
      </div>
    );
  }

  const totalPending = pendingReportsCount + pendingResetsCount + securityAlertsCount;

  if (totalPending === 0) {
    return (
      <div className="flex flex-wrap items-center gap-2 min-h-[38px]">
        <div className="inline-flex items-center gap-2 rounded-full bg-success-soft px-3.5 py-1.5 text-[12.5px] font-medium text-success-text border border-success/20">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Semua antrean operasional bersih</span>
        </div>
      </div>
    );
  }

  const items: {
    tab: AdminTab;
    label: string;
    count: number;
    tone: 'danger' | 'warning';
    Icon: typeof Flag;
  }[] = [
    {
      tab: 'reports',
      label: 'Laporan Konten',
      count: pendingReportsCount,
      tone: 'danger',
      Icon: Flag,
    },
    {
      tab: 'password-resets',
      label: 'Reset Sandi',
      count: pendingResetsCount,
      tone: 'warning',
      Icon: KeyRound,
    },
    {
      tab: 'devices',
      label: 'Peringatan Device',
      count: securityAlertsCount,
      tone: 'danger',
      Icon: ShieldAlert,
    },
  ];

  const activeItems = items.filter((item) => item.count > 0);

  return (
    <div className="flex flex-wrap items-center gap-2 min-h-[38px]">
      <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-fg-muted mr-1">
        Butuh Tindakan ({totalPending}):
      </span>
      {activeItems.map((item) => {
        const Icon = item.Icon;
        return (
          <button
            key={item.tab}
            type="button"
            onClick={() => onNavigateTab(item.tab)}
            className="group inline-flex w-fit items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[12.5px] font-medium text-fg shadow-[var(--shadow-card)] hover:bg-raised transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)]"
          >
            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${
                item.tone === 'danger' ? 'text-danger-text' : 'text-warning-text'
              }`}
            />
            <span>{item.label}</span>
            <Badge tone={item.tone} variant="soft" size="sm">
              <span className="tabular-nums">{item.count}</span>
            </Badge>
            <ChevronRight className="h-3.5 w-3.5 text-fg-subtle group-hover:translate-x-0.5 group-hover:text-fg transition-all" />
          </button>
        );
      })}
    </div>
  );
}
