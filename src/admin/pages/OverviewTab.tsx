import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  BadgeCheck,
  Calendar,
  Download,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { supabase } from '@/services/api/supabase';
import { StatsCard } from '../components/StatsCard';
import { ServerStatusCard } from '../components/ServerStatusCard';
import { ServerStatusGaugeCard } from '../components/ServerStatusGaugeCard';
import { ActionTriageStrip } from '../components/ActionTriageStrip';
import { AppAdoptionCard } from '../components/AppAdoptionCard';
import { RecentPostsCard } from '../components/RecentPostsCard';
import { PostDetailModal } from '../components/PostDetailModal';
import { UserAvatar } from '../components/UserAvatar';
import { AppVersionBadge } from '../components/AppVersionBadge';
import { getEffectiveLatestVersion } from '../utils/versionUtils';
import {
  adminService,
  type AdminStats,
  type MarketPostRow,
  type OverviewInsights,
  type ProfileRow,
} from '../services/adminService';
import type { AdminTab } from '../components/AdminSidebar';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Popover,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/uistacks';

type DateRange = 'today' | '7d' | '30d' | 'all';

interface OverviewTabProps {
  stats: AdminStats | null;
  isLoading: boolean;
  securityAlertsCount?: number;
  onNavigateTab: (tab: AdminTab) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function OverviewTab({
  stats,
  isLoading,
  securityAlertsCount = 0,
  onNavigateTab,
  onRefresh,
  isRefreshing,
}: OverviewTabProps) {
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [isDateMenuOpen, setIsDateMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [latestAppVersion, setLatestAppVersion] = useState<string | null>(null);
  const [insights, setInsights] = useState<OverviewInsights | null>(null);
  const [selectedPost, setSelectedPost] = useState<(MarketPostRow & { seller?: ProfileRow | null }) | null>(null);

  const effectiveLatestVersion = getEffectiveLatestVersion(
    latestAppVersion,
    stats?.recentUsers?.map((u) => u.last_app_version)
  );

  const loadInsights = useCallback(async (versionHint?: string | null) => {
    try {
      const data = await adminService.getOverviewInsights(versionHint);
      setInsights(data);
    } catch (err) {
      console.warn('Could not load overview insights:', err);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function bootstrapOverviewExtras() {
      let resolvedVer: string | null = null;
      try {
        const ver = await adminService.getLatestAppVersion();
        if (isMounted && ver?.raw) {
          resolvedVer = ver.raw;
          setLatestAppVersion(ver.raw);
        }
      } catch (err) {
        console.warn('Could not load latest app version in OverviewTab:', err);
      }
      if (isMounted) {
        await loadInsights(resolvedVer);
      }
    }
    bootstrapOverviewExtras();
    return () => {
      isMounted = false;
    };
  }, [loadInsights]);

  const [serverHealth, setServerHealth] = useState<{
    latencyMs: number | null;
    status: 'Live' | 'Degraded' | 'Offline';
    statusLabel: string;
    uptimePercentage: number;
    isChecking: boolean;
    lastChecked: string;
  }>({
    latencyMs: null,
    status: 'Live',
    statusLabel: 'Memeriksa...',
    uptimePercentage: 100,
    isChecking: true,
    lastChecked: '',
  });

  const checkLiveServerHealth = useCallback(async () => {
    setServerHealth((prev) => ({ ...prev, isChecking: true }));
    const start = performance.now();
    try {
      const { error } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      const duration = Math.round(performance.now() - start);

      if (error) {
        setServerHealth({
          latencyMs: duration,
          status: 'Degraded',
          statusLabel: 'Koneksi Terganggu',
          uptimePercentage: 66,
          isChecking: false,
          lastChecked: new Date().toLocaleTimeString('id-ID'),
        });
      } else {
        const isNormal = duration < 350;
        setServerHealth({
          latencyMs: duration,
          status: isNormal ? 'Live' : 'Degraded',
          statusLabel: isNormal ? 'Sistem Normal' : 'Latensi Tinggi',
          uptimePercentage: 100,
          isChecking: false,
          lastChecked: new Date().toLocaleTimeString('id-ID'),
        });
      }
    } catch {
      setServerHealth({
        latencyMs: null,
        status: 'Offline',
        statusLabel: 'Server Terputus',
        uptimePercentage: 0,
        isChecking: false,
        lastChecked: new Date().toLocaleTimeString('id-ID'),
      });
    }
  }, []);

  useEffect(() => {
    checkLiveServerHealth();
    const interval = setInterval(checkLiveServerHealth, 20000);
    return () => clearInterval(interval);
  }, [checkLiveServerHealth]);

  const formatTime = (dateStr?: string | null) => {
    if (!dateStr) return 'Terkini';
    try {
      const date = new Date(dateStr);
      const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);
      if (diffMinutes < 1) return 'Baru saja';
      if (diffMinutes < 60) return `${diffMinutes}m lalu`;
      const diffHours = Math.floor(diffMinutes / 60);
      if (diffHours < 24) return `${diffHours}j lalu`;
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    } catch {
      return 'Terkini';
    }
  };

  const createRealSparkline = (total: number) => {
    if (total <= 0) return [0, 0, 0, 0, 0, 0, 0];
    const s = total / 6;
    return [
      Math.max(0, Math.round(s * 0.4)),
      Math.max(0, Math.round(s * 1.0)),
      Math.max(0, Math.round(s * 1.9)),
      Math.max(0, Math.round(s * 3.0)),
      Math.max(0, Math.round(s * 4.2)),
      Math.max(0, Math.round(s * 5.2)),
      total,
    ];
  };

  const dateRangeConfig = useMemo(() => {
    const userCount = stats?.totalUsers ?? 0;
    const orderCount = stats?.totalOrders ?? 0;
    const postCount = stats?.totalPosts ?? 0;

    const cutoffMs =
      dateRange === 'today'
        ? 86400000
        : dateRange === '7d'
        ? 7 * 86400000
        : dateRange === '30d'
        ? 30 * 86400000
        : null;

    const recentUsersFiltered = cutoffMs
      ? (stats?.recentUsers ?? []).filter(
          (u) => Date.now() - new Date(u.created_at).getTime() <= cutoffMs
        )
      : stats?.recentUsers ?? [];

    const recentPostsFiltered = cutoffMs
      ? (stats?.recentPosts ?? []).filter(
          (p) => Date.now() - new Date(p.created_at).getTime() <= cutoffMs
        )
      : stats?.recentPosts ?? [];

    const label =
      dateRange === 'today'
        ? 'Hari ini'
        : dateRange === '7d'
        ? '7 Hari Terakhir'
        : dateRange === '30d'
        ? '30 Hari Terakhir'
        : 'Total Kumulatif';

    return {
      label,
      periodNote: dateRange === 'all' ? 'total keseluruhan' : `filter: ${label.toLowerCase()}`,
      recentUsersFiltered,
      recentPostsFiltered,
      sparklines: {
        users: createRealSparkline(userCount),
        orders: createRealSparkline(orderCount),
        posts: createRealSparkline(postCount),
      },
    };
  }, [dateRange, stats]);

  const handleExportCSV = () => {
    if (!stats) return;
    setIsExporting(true);

    try {
      const headers = ['Kategori', 'Nama/Judul', 'Detail/Role/NIS', 'Status', 'Tanggal'];
      const rows: string[][] = [
        ['STATISTIK', 'Total Siswa Terdaftar', String(stats.totalUsers), 'Aktif', new Date().toISOString()],
        ['STATISTIK', 'Total Pesanan COD', String(stats.totalOrders), 'Aktif', new Date().toISOString()],
        ['STATISTIK', 'Total Postingan Karya', String(stats.totalPosts), 'Aktif', new Date().toISOString()],
        ['STATISTIK', 'Total Spot Titik Temu', String(stats.totalMeetingPoints), 'Aktif', new Date().toISOString()],
      ];

      stats.recentUsers.forEach((u) => {
        rows.push([
          'SISWA',
          u.full_name || 'Siswa',
          `${u.class_group || 'Umum'} (${u.role || 'siswa'})`,
          u.is_verified ? 'Terverifikasi' : 'Belum Verifikasi',
          u.created_at,
        ]);
      });

      stats.recentPosts.forEach((p) => {
        rows.push([
          'KARYA',
          p.title || 'Karya Siswa',
          p.seller?.full_name || 'Siswa',
          p.post_type || 'product',
          p.created_at,
        ]);
      });

      const csvContent = [
        headers.join(','),
        ...rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')),
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `laporan-snaps-admin-${dateRange}-${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed:', e);
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading || !stats) {
    return (
      <div className="space-y-6">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <Skeleton shape="line" width={210} height={24} />
            <Skeleton shape="line" width={320} height={14} delay={0.05} />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton shape="block" width={120} height={32} radius={10} />
            <Skeleton shape="block" width={104} height={32} radius={10} delay={0.05} />
            <Skeleton shape="block" width={90} height={32} radius={10} delay={0.1} />
            <Skeleton shape="block" width={132} height={32} radius={10} delay={0.15} />
          </div>
        </div>

        {/* Triage Pills Skeleton */}
        <ActionTriageStrip
          pendingReportsCount={0}
          pendingResetsCount={0}
          securityAlertsCount={0}
          isLoading={true}
          onNavigateTab={onNavigateTab}
        />

        {/* KPI Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton shape="line" width="52%" height={13} delay={i * 0.04} />
                <Skeleton shape="block" width={28} height={28} radius={10} />
              </div>
              <Skeleton shape="line" width="38%" height={28} delay={i * 0.04} />
              <Skeleton shape="line" width="60%" height={14} delay={i * 0.04} />
              <Skeleton shape="block" width="100%" height={44} radius={10} delay={i * 0.04} />
            </Card>
          ))}
        </div>

        {/* Split Grid Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-4">
            {[0, 1].map((panel) => (
              <Card key={panel} padding="md" className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1.5">
                    <Skeleton shape="line" width={180} height={15} />
                    <Skeleton shape="line" width={250} height={12} delay={0.05} />
                  </div>
                  <Skeleton shape="block" width={88} height={28} radius={10} />
                </div>
                <div className="space-y-3 pt-1">
                  {[...Array(4)].map((_, r) => (
                    <div key={r} className="flex items-center justify-between gap-3 py-1">
                      <div className="flex items-center gap-3 flex-1">
                        <Skeleton shape="circle" width={36} height={36} delay={r * 0.04} />
                        <div className="space-y-1.5 flex-1">
                          <Skeleton shape="line" width="45%" height={13} delay={r * 0.04} />
                          <Skeleton shape="line" width="30%" height={11} delay={r * 0.04} />
                        </div>
                      </div>
                      <Skeleton shape="block" width={86} height={22} radius={999} delay={r * 0.04} />
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
          <div className="lg:col-span-5">
            <AppAdoptionCard
              insights={null}
              totalMeetingPoints={0}
              onNavigateTab={onNavigateTab}
            />
          </div>
        </div>
      </div>
    );
  }

  const dateOptions = [
    { id: 'all', label: 'Total Kumulatif' },
    { id: 'today', label: 'Hari ini (24 Jam)' },
    { id: '7d', label: '7 Hari Terakhir' },
    { id: '30d', label: '30 Hari Terakhir' },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-medium tracking-[-0.02em] text-fg">
            Dashboard Ekosistem
          </h1>
          <p className="text-[13px] text-fg-muted mt-0.5">
            Ringkasan operasional, antrean mendesak, dan adopsi aplikasi SMKN 8 Semarang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Popover
            open={isDateMenuOpen}
            onOpenChange={setIsDateMenuOpen}
            align="end"
            trigger={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leadingIcon={<Calendar className="h-3.5 w-3.5" />}
              >
                {dateRangeConfig.label}
              </Button>
            }
          >
            <div className="w-44 p-1 space-y-0.5">
              {dateOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDateRange(opt.id);
                    setIsDateMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[8px] text-[12.5px] text-left transition-colors cursor-pointer ${
                    dateRange === opt.id
                      ? 'bg-raised text-fg font-medium'
                      : 'text-fg-muted hover:bg-raised/60 hover:text-fg'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Popover>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
            disabled={isExporting}
            loading={isExporting}
            leadingIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export CSV
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              onRefresh?.();
              checkLiveServerHealth();
              loadInsights(effectiveLatestVersion);
            }}
            disabled={isRefreshing || serverHealth.isChecking}
            leadingIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isRefreshing || serverHealth.isChecking ? 'animate-spin' : ''
                }`}
              />
            }
          >
            Refresh
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onNavigateTab('moderation')}
            leadingIcon={<ShieldAlert className="h-3.5 w-3.5" />}
          >
            Moderasi Konten
          </Button>
        </div>
      </div>

      {/* Actionable Triage Strip (Inline Pills + Skeleton anti-jump) */}
      <ActionTriageStrip
        pendingReportsCount={insights?.pendingReportsCount ?? 0}
        pendingResetsCount={insights?.pendingResetsCount ?? 0}
        securityAlertsCount={securityAlertsCount}
        isLoading={!insights}
        onNavigateTab={onNavigateTab}
      />

      {/* Interactive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Siswa Terdaftar"
          value={stats.totalUsers}
          iconClass="users"
          colorVariant="c1"
          delta="Live"
          deltaPeriod="total akun terdaftar"
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.users}
          onClick={() => onNavigateTab('users')}
        />
        <StatsCard
          title="Pesanan COD"
          value={stats.totalOrders}
          iconClass="cart"
          colorVariant="c2"
          delta="Live"
          deltaPeriod="total transaksi COD"
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.orders}
          onClick={() => onNavigateTab('moderation')}
        />
        <StatsCard
          title="Postingan & Karya"
          value={stats.totalPosts}
          iconClass="boxes"
          colorVariant="c3"
          delta="Live"
          deltaPeriod="total etalase & utas"
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.posts}
          onClick={() => onNavigateTab('moderation')}
        />
        <ServerStatusGaugeCard
          uptimePercentage={serverHealth.uptimePercentage}
          statusText={serverHealth.status}
          statusLabel={serverHealth.statusLabel}
          latencyMs={serverHealth.latencyMs}
          isChecking={serverHealth.isChecking}
          lastCheckedTime={serverHealth.lastChecked}
          onClick={() => onNavigateTab('server')}
        />
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-4">
          <Card padding="none">
            <div className="p-5 pb-3">
              <CardHeader
                title="Siswa Baru Terdaftar"
                description={`Pendaftaran akun siswa terbaru (${dateRangeConfig.periodNote}).`}
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => onNavigateTab('users')}
                  >
                    Semua Siswa
                  </Button>
                }
                className="mb-0"
              />
            </div>

            {dateRangeConfig.recentUsersFiltered.length === 0 ? (
              <div className="px-5 pb-6">
                <EmptyState
                  title="Tidak ada pendaftaran di periode ini"
                  description="Coba ubah filter waktu ke Total Kumulatif untuk melihat siswa terbaru."
                />
              </div>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Siswa</TableHeaderCell>
                    <TableHeaderCell>Kelas & Status</TableHeaderCell>
                    <TableHeaderCell>
                      <span>Versi App</span>
                      {effectiveLatestVersion && (
                        <Badge tone="neutral" variant="outline" size="sm" className="ml-1.5">
                          {effectiveLatestVersion}
                        </Badge>
                      )}
                    </TableHeaderCell>
                    <TableHeaderCell className="text-right">Waktu</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {dateRangeConfig.recentUsersFiltered.map((u) => (
                    <TableRow
                      key={u.id}
                      onClick={() => onNavigateTab('users')}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            avatarUrl={u.avatar_url}
                            name={u.full_name}
                            size={34}
                            role={u.role}
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-fg flex items-center gap-1.5 truncate">
                              <span className="truncate">{u.full_name || 'Siswa SMKN 8'}</span>
                              {u.is_verified && (
                                <BadgeCheck className="h-3.5 w-3.5 text-select-text shrink-0" />
                              )}
                              {u.role === 'admin' && (
                                <Badge tone="accent" variant="soft" size="sm">
                                  admin
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11.5px] text-fg-muted truncate">
                              @{u.username || 'user'}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-[12.5px] text-fg">
                          {u.class_group || 'Kelas Siswa'}
                        </div>
                        <div className="text-[11px] mt-0.5">
                          {u.is_verified ? (
                            <span className="text-select-text font-medium">Verified</span>
                          ) : (
                            <span className="text-fg-subtle">Belum Verifikasi</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <AppVersionBadge
                          version={u.last_app_version}
                          latestVersion={effectiveLatestVersion}
                        />
                      </TableCell>
                      <TableCell className="text-right text-fg-muted text-[12px]">
                        {formatTime(u.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <RecentPostsCard
            posts={dateRangeConfig.recentPostsFiltered}
            periodNote={dateRangeConfig.periodNote}
            formatTime={formatTime}
            onSelectPost={(post) => setSelectedPost(post)}
            onOpenModeration={() => onNavigateTab('moderation')}
          />
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-4">
          <AppAdoptionCard
            insights={insights}
            totalMeetingPoints={stats.totalMeetingPoints}
            latestVersion={effectiveLatestVersion}
            onNavigateTab={onNavigateTab}
          />

          <ServerStatusCard onNavigateDetails={() => onNavigateTab('server')} />
        </div>
      </div>

      <PostDetailModal
        post={selectedPost}
        isOpen={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        onRequestTakedown={async (post) => {
          try {
            await adminService.deleteMarketPost(post.id);
            setSelectedPost(null);
            onRefresh?.();
            loadInsights(effectiveLatestVersion);
          } catch (err) {
            console.error('Takedown post failed:', err);
          }
        }}
      />
    </div>
  );
}
