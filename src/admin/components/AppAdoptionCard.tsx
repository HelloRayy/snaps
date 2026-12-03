import { Megaphone, Users } from 'lucide-react';
import type { OverviewInsights } from '../services/adminService';
import type { AdminTab } from './AdminSidebar';
import { Badge, Button, Card, Progress, RingStats } from './uistacks';

interface AppAdoptionCardProps {
  insights: OverviewInsights;
  totalMeetingPoints: number;
  latestVersion?: string | null;
  onNavigateTab: (tab: AdminTab) => void;
}

export function AppAdoptionCard({
  insights,
  totalMeetingPoints,
  latestVersion,
  onNavigateTab,
}: AppAdoptionCardProps) {
  const totalUsers = Math.max(insights.totalTrackedUsers, 1);
  const trackedVersionTotal = Math.max(
    insights.latestVersionUsersCount + insights.outdatedVersionUsersCount,
    1
  );
  const outdatedPct = Math.round(
    (insights.outdatedVersionUsersCount / trackedVersionTotal) * 100
  );

  return (
    <div className="space-y-4">
      <RingStats
        title="Adopsi Ekosistem Sekolah"
        description={
          latestVersion
            ? `Target rilis APK aktif: v${latestVersion}`
            : 'Proporsi verifikasi akun, versi app, & spot COD'
        }
        locale="id-ID"
        rings={[
          {
            label: 'Versi Terbaru',
            value: insights.latestVersionUsersCount,
            goal: trackedVersionTotal,
            color: 'var(--series-1)',
          },
          {
            label: 'Siswa Verified',
            value: insights.verifiedUsersCount,
            goal: totalUsers,
            color: 'var(--success)',
          },
          {
            label: 'Spot COD Aktif',
            value: insights.activeSpotsCount,
            goal: Math.max(totalMeetingPoints, 1),
            color: 'var(--warning)',
          },
        ]}
      />

      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[14px] font-medium text-fg">Status Pembaruan APK Siswa</h3>
            <p className="text-[12px] text-fg-muted mt-0.5">
              <span className="tabular-nums font-medium text-fg">
                {insights.outdatedVersionUsersCount}
              </span>{' '}
              siswa masih memakai versi lama
              {insights.undetectedVersionUsersCount > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <span className="tabular-nums">
                    {insights.undetectedVersionUsersCount}
                  </span>{' '}
                  belum terdeteksi
                </>
              )}
            </p>
          </div>
          <Badge
            tone={insights.outdatedVersionUsersCount > 0 ? 'warning' : 'success'}
            variant="soft"
            size="sm"
          >
            <span className="tabular-nums">{outdatedPct}% lama</span>
          </Badge>
        </div>

        <Progress
          value={
            trackedVersionTotal > 0
              ? Math.round((insights.latestVersionUsersCount / trackedVersionTotal) * 100)
              : 100
          }
          max={100}
          size="sm"
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => onNavigateTab('users')}
            leadingIcon={<Users className="h-3.5 w-3.5" />}
          >
            Cek Versi Siswa
          </Button>
          {insights.outdatedVersionUsersCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => onNavigateTab('broadcast')}
              leadingIcon={<Megaphone className="h-3.5 w-3.5" />}
            >
              Kirim Notif Update
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
