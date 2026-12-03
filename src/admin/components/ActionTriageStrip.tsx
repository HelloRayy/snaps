import { ChevronRight, Flag, KeyRound, ShieldAlert } from 'lucide-react';
import type { AdminTab } from './AdminSidebar';
import { AlertBanner, Badge } from './uistacks';

interface ActionTriageStripProps {
  pendingReportsCount: number;
  pendingResetsCount: number;
  securityAlertsCount: number;
  onNavigateTab: (tab: AdminTab) => void;
}

export function ActionTriageStrip({
  pendingReportsCount,
  pendingResetsCount,
  securityAlertsCount,
  onNavigateTab,
}: ActionTriageStripProps) {
  const totalPending = pendingReportsCount + pendingResetsCount + securityAlertsCount;

  if (totalPending === 0) {
    return (
      <AlertBanner
        variant="success"
        title="Semua antrean operasional bersih"
        dismissible={false}
      >
        Tidak ada laporan konten, permintaan reset sandi, atau peringatan perangkat yang tertunda saat ini.
      </AlertBanner>
    );
  }

  const items: {
    tab: AdminTab;
    label: string;
    desc: string;
    count: number;
    tone: 'danger' | 'warning' | 'accent';
    Icon: typeof Flag;
  }[] = [
    {
      tab: 'reports',
      label: 'Laporan Konten',
      desc: 'Menunggu tinjauan moderasi',
      count: pendingReportsCount,
      tone: 'danger',
      Icon: Flag,
    },
    {
      tab: 'password-resets',
      label: 'Reset Sandi Siswa',
      desc: 'Permintaan sandi sementara',
      count: pendingResetsCount,
      tone: 'warning',
      Icon: KeyRound,
    },
    {
      tab: 'devices',
      label: 'Peringatan Device',
      desc: 'Aktivitas login mencurigakan',
      count: securityAlertsCount,
      tone: 'danger',
      Icon: ShieldAlert,
    },
  ];

  const activeItems = items.filter((item) => item.count > 0);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-fg-muted">
          Butuh Tindakan Segera ({totalPending})
        </span>
      </div>
      <div
        className={`grid grid-cols-1 gap-3 ${
          activeItems.length === 1
            ? 'sm:grid-cols-1'
            : activeItems.length === 2
            ? 'sm:grid-cols-2'
            : 'sm:grid-cols-3'
        }`}
      >
        {activeItems.map((item) => {
          const Icon = item.Icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="group flex items-center justify-between gap-3 rounded-[16px] bg-surface p-3.5 text-left shadow-[var(--shadow-card)] hover:bg-raised/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${
                    item.tone === 'danger'
                      ? 'bg-danger-soft text-danger-text'
                      : 'bg-warning-soft text-warning-text'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-medium text-fg truncate">
                      {item.label}
                    </span>
                    <Badge tone={item.tone} variant="soft" size="sm">
                      <span className="tabular-nums">{item.count}</span>
                    </Badge>
                  </div>
                  <p className="text-[12px] text-fg-muted truncate mt-0.5">{item.desc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-fg-subtle shrink-0 group-hover:translate-x-0.5 group-hover:text-fg transition-all" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
