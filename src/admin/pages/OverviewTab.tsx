import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  BadgeCheck,
  Calendar,
  ChevronRight,
  Download,
  MapPin,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { supabase } from '@/services/api/supabase';
import { StatsCard } from '../components/StatsCard';
import { ServerStatusCard } from '../components/ServerStatusCard';
import { ServerStatusGaugeCard } from '../components/ServerStatusGaugeCard';
import { UserAvatar } from '../components/UserAvatar';
import { AppVersionBadge } from '../components/AppVersionBadge';
import { getEffectiveLatestVersion } from '../utils/versionUtils';
import { adminService, type AdminStats } from '../services/adminService';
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
  onNavigateTab: (tab: AdminTab) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function OverviewTab({
  stats,
  isLoading,
  onNavigateTab,
  onRefresh,
  isRefreshing,
}: OverviewTabProps) {
  const [dateRange, setDateRange] = useState<DateRange>('today');
  const [isDateMenuOpen, setIsDateMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [latestAppVersion, setLatestAppVersion] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadLatestVersion() {
      try {
        const ver = await adminService.getLatestAppVersion();
        if (isMounted && ver?.raw) {
          setLatestAppVersion(ver.raw);
        }
      } catch (err) {
        console.warn('Could not load latest app version in OverviewTab:', err);
      }
    }
    loadLatestVersion();
    return () => {
      isMounted = false;
    };
  }, []);

  const effectiveLatestVersion = getEffectiveLatestVersion(
    latestAppVersion,
    stats?.recentUsers?.map((u) => u.last_app_version)
  );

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

    switch (dateRange) {
      case 'today':
        return {
          label: 'Hari ini',
          userDelta: 'Realtime',
          userPeriod: '24 jam aktif',
          ordersDelta: 'Realtime',
          ordersPeriod: '24 jam aktif',
          postsDelta: 'Realtime',
          postsPeriod: 'hari ini',
          sparklines: {
            users: createRealSparkline(userCount),
            orders: createRealSparkline(orderCount),
            posts: createRealSparkline(postCount),
          },
        };
      case '7d':
        return {
          label: '7 Hari Terakhir',
          userDelta: '7 Hari',
          userPeriod: 'pekan ini',
          ordersDelta: '7 Hari',
          ordersPeriod: 'pekan ini',
          postsDelta: '7 Hari',
          postsPeriod: 'pekan ini',
          sparklines: {
            users: createRealSparkline(userCount),
            orders: createRealSparkline(orderCount),
            posts: createRealSparkline(postCount),
          },
        };
      case '30d':
        return {
          label: '30 Hari Terakhir',
          userDelta: '30 Hari',
          userPeriod: 'bulan ini',
          ordersDelta: '30 Hari',
          ordersPeriod: 'bulan ini',
          postsDelta: '30 Hari',
          postsPeriod: 'bulan ini',
          sparklines: {
            users: createRealSparkline(userCount),
            orders: createRealSparkline(orderCount),
            posts: createRealSparkline(postCount),
          },
        };
      case 'all':
      default:
        return {
          label: 'Semua Waktu',
          userDelta: '100%',
          userPeriod: 'total kumulatif',
          ordersDelta: '100%',
          ordersPeriod: 'sejak rilis',
          postsDelta: '100%',
          postsPeriod: 'semua karya',
          sparklines: {
            users: createRealSparkline(userCount),
            orders: createRealSparkline(orderCount),
            posts: createRealSparkline(postCount),
          },
        };
    }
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-11 w-full" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card padding="md" className="lg:col-span-7 space-y-3">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-48 w-full" />
          </Card>
          <Card padding="md" className="lg:col-span-5 space-y-3">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-48 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  const dateOptions = [
    { id: 'today', label: 'Hari ini (24 Jam)' },
    { id: '7d', label: '7 Hari Terakhir' },
    { id: '30d', label: '30 Hari Terakhir' },
    { id: 'all', label: 'Semua Waktu' },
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
            Ringkasan operasional dan aktivitas ekosistem SMKN 8 Semarang hari ini.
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

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Siswa Terdaftar"
          value={stats.totalUsers}
          iconClass="users"
          colorVariant="c1"
          delta={dateRangeConfig.userDelta}
          deltaPeriod={dateRangeConfig.userPeriod}
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.users}
        />
        <StatsCard
          title="Pesanan COD"
          value={stats.totalOrders}
          iconClass="cart"
          colorVariant="c2"
          delta={dateRangeConfig.ordersDelta}
          deltaPeriod={dateRangeConfig.ordersPeriod}
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.orders}
        />
        <StatsCard
          title="Postingan & Karya"
          value={stats.totalPosts}
          iconClass="boxes"
          colorVariant="c3"
          delta={dateRangeConfig.postsDelta}
          deltaPeriod={dateRangeConfig.postsPeriod}
          deltaPositive={true}
          sparklineData={dateRangeConfig.sparklines.posts}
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
                description="Pendaftaran akun siswa terbaru di SMKN 8 Semarang."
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

            {stats.recentUsers.length === 0 ? (
              <div className="px-5 pb-6">
                <EmptyState
                  title="Belum ada siswa terdaftar"
                  description="Data pendaftaran siswa baru akan tampil di sini."
                />
              </div>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Siswa</TableHeaderCell>
                    <TableHeaderCell>Kelas & Verifikasi</TableHeaderCell>
                    <TableHeaderCell>
                      <span>Versi App</span>
                      {effectiveLatestVersion && (
                        <Badge tone="neutral" variant="outline" size="sm" className="ml-1.5">
                          {effectiveLatestVersion}
                        </Badge>
                      )}
                    </TableHeaderCell>
                    <TableHeaderCell>Role</TableHeaderCell>
                    <TableHeaderCell className="text-right">Waktu</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.recentUsers.map((u) => (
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
                            <div className="font-medium text-fg flex items-center gap-1 truncate">
                              <span className="truncate">{u.full_name || 'Siswa SMKN 8'}</span>
                              {u.is_verified && (
                                <BadgeCheck className="h-3.5 w-3.5 text-select-text shrink-0" />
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
                      <TableCell>
                        <Badge
                          tone={u.role === 'admin' ? 'accent' : 'neutral'}
                          variant="soft"
                          size="sm"
                        >
                          {u.role || 'siswa'}
                        </Badge>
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

          <Card padding="none">
            <div className="p-5 pb-3">
              <CardHeader
                title="Postingan & Karya Terbaru"
                description="Aktivitas feed marketplace dan etalase karya kejuruan."
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => onNavigateTab('moderation')}
                  >
                    Buka Moderasi
                  </Button>
                }
                className="mb-0"
              />
            </div>

            {stats.recentPosts.length === 0 ? (
              <div className="px-5 pb-6">
                <EmptyState
                  title="Belum ada postingan karya"
                  description="Postingan marketplace atau feed siswa akan muncul di sini."
                />
              </div>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Konten / Produk</TableHeaderCell>
                    <TableHeaderCell>Penjual</TableHeaderCell>
                    <TableHeaderCell>Tipe</TableHeaderCell>
                    <TableHeaderCell className="text-right">Status</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.recentPosts.map((post) => (
                    <TableRow
                      key={post.id}
                      onClick={() => onNavigateTab('moderation')}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="font-medium text-fg max-w-[240px] truncate">
                          {post.title || post.caption || post.description || 'Karya Siswa'}
                        </div>
                        <div className="text-[11.5px] text-fg-muted tabular-nums">
                          {post.price ? `Rp ${post.price.toLocaleString('id-ID')}` : 'Diskusi'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <UserAvatar
                            avatarUrl={post.seller?.avatar_url}
                            name={post.seller?.full_name}
                            size={24}
                            role={post.seller?.role}
                          />
                          <span className="text-[12.5px] text-fg-muted truncate max-w-[120px]">
                            {post.seller?.full_name || 'Siswa'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge tone="neutral" variant="outline" size="sm">
                          {post.post_type || 'product'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-success font-medium">
                          <span className="h-1.5 w-1.5 rounded-full bg-success inline-block" />
                          Aktif
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-4">
          <ServerStatusCard onNavigateDetails={() => onNavigateTab('server')} />

          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Aksi Cepat Admin"
              description="Pintasan navigasi modul administrasi."
              className="mb-1"
            />
            <div className="space-y-1.5">
              {[
                {
                  tab: 'users' as AdminTab,
                  label: 'Verifikasi Siswa Baru',
                  icon: Users,
                },
                {
                  tab: 'moderation' as AdminTab,
                  label: 'Tinjau Laporan Konten',
                  icon: ShieldAlert,
                },
                {
                  tab: 'meeting-points' as AdminTab,
                  label: 'Kelola Spot Titik Temu COD',
                  icon: MapPin,
                },
                {
                  tab: 'server' as AdminTab,
                  label: 'Pantau Kesehatan Server & Uptime',
                  icon: Server,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => onNavigateTab(item.tab)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] bg-subtle hover:bg-raised border border-border-soft text-[13px] font-medium text-fg transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-fg-muted" />
                      {item.label}
                    </span>
                    <ChevronRight className="h-4 w-4 text-fg-subtle" />
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
