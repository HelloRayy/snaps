import { useState, useEffect, useRef } from 'react';
import { Menu, RefreshCw, Bell, BellOff, ShieldAlert, FileWarning, UserCheck, Search } from 'lucide-react';
import type { AdminTab } from './AdminSidebar';
import {
  adminService,
  type ProfileRow,
  type GlobalSearchResult,
  type MarketPostRow,
  type SchoolMeetingPointRow,
} from '../services/adminService';
import { HeaderSearchPopover } from './HeaderSearchPopover';
import { AdminAccountDropdown } from './AdminAccountDropdown';
import { Badge, IconButton, Input, Kbd, Tooltip } from './uistacks';

interface AdminHeaderProps {
  activeTab: AdminTab;
  adminEmail: string;
  adminRole: string;
  adminProfile?: ProfileRow | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onToggleMobileSidebar?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onNavigateTab?: (tab: AdminTab) => void;
  onLogout?: () => void;
}

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Ringkasan',
  users: 'Data Siswa',
  moderation: 'Moderasi Feed',
  reports: 'Laporan Konten',
  broadcast: 'Broadcast Notifikasi',
  devices: 'Keamanan Perangkat',
  'password-resets': 'Reset Sandi',
  'meeting-points': 'Titik Temu COD',
  server: 'Status Server',
};

export function AdminHeader({
  activeTab,
  adminEmail,
  adminRole,
  adminProfile,
  onRefresh,
  isRefreshing,
  onToggleMobileSidebar,
  onNavigateTab,
  onLogout,
}: AdminHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<GlobalSearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setIsPopoverOpen(true);
    const timer = setTimeout(async () => {
      try {
        const results = await adminService.searchGlobal(q);
        if (!cancelled) {
          setSearchResults(results);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to execute search:', err);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const [isNotiOpen, setIsNotiOpen] = useState(false);
  const notiContainerRef = useRef<HTMLDivElement>(null);
  const READ_NOTIFS_STORAGE_KEY = 'snapan_admin_read_notifs';

  const [reportNotifications, setReportNotifications] = useState<
    {
      id: string;
      title: string;
      desc: string;
      time: string;
      type: 'post' | 'text' | 'verification' | 'security';
      unread: boolean;
      nis?: string;
    }[]
  >([]);

  useEffect(() => {
    let isSubscribed = true;
    const loadRealReportsNoti = async () => {
      try {
        const [{ notifications }, securityData] = await Promise.all([
          adminService.getPendingReportNotifications(5).catch(() => ({ notifications: [] })),
          adminService.getSecurityAlerts().catch(() => ({
            total_alerts: 0,
            alerts: [],
            policy: { max_devices_per_nis: 3, failed_threshold: 3 },
          })),
        ]);

        if (!isSubscribed) return;

        let readIds: string[] = [];
        try {
          readIds = JSON.parse(localStorage.getItem(READ_NOTIFS_STORAGE_KEY) || '[]');
        } catch {
          readIds = [];
        }

        const formattedReports = notifications.map((r) => ({
          id: r.id,
          title: `Laporan: ${r.reason}`,
          desc: r.details || `Dilaporkan oleh @${r.reporterUsername || 'siswa'}`,
          time: new Date(r.created_at).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          type: 'post' as const,
          unread: !readIds.includes(r.id),
        }));

        const formattedSecurityAlerts = (securityData.alerts || []).map((sec) => ({
          id: `sec-${sec.nis}-${sec.alert_type}`,
          title:
            sec.alert_type === 'excess_devices'
              ? `Perangkat Berlebih (NIS ${sec.nis})`
              : `Percobaan Gagal (NIS ${sec.nis})`,
          desc: sec.message,
          time: new Date(sec.last_activity).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          type: 'security' as const,
          unread: !readIds.includes(`sec-${sec.nis}-${sec.alert_type}`),
          nis: sec.nis,
        }));

        setReportNotifications([...formattedSecurityAlerts, ...formattedReports]);
      } catch (err) {
        console.error('Failed to load notifications:', err);
      }
    };

    loadRealReportsNoti();

    const contentChannel = adminService.subscribeToContentReports(() => {
      loadRealReportsNoti();
    });
    const deviceChannel = adminService.subscribeToDeviceSecurityAlerts(() => {
      loadRealReportsNoti();
    });

    return () => {
      isSubscribed = false;
      adminService.unsubscribeChannel(contentChannel);
      adminService.unsubscribeChannel(deviceChannel);
    };
  }, [isRefreshing]);

  const handleToggleNoti = () => {
    setIsNotiOpen((prev) => {
      const next = !prev;
      if (next && reportNotifications.length > 0) {
        setReportNotifications((list) => list.map((item) => ({ ...item, unread: false })));
        try {
          const currentRead: string[] = JSON.parse(
            localStorage.getItem(READ_NOTIFS_STORAGE_KEY) || '[]'
          );
          const allIds = Array.from(
            new Set([...currentRead, ...reportNotifications.map((n) => n.id)])
          );
          localStorage.setItem(READ_NOTIFS_STORAGE_KEY, JSON.stringify(allIds));
        } catch (e) {
          console.error('Failed to persist read notification ids:', e);
        }
      }
      return next;
    });
  };

  const unreadCount = reportNotifications.filter((r) => r.unread).length;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsPopoverOpen(false);
      }
      if (notiContainerRef.current && !notiContainerRef.current.contains(event.target as Node)) {
        setIsNotiOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-14 bg-bg border-b border-border-soft px-4 lg:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <IconButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Buka menu navigasi"
          onClick={onToggleMobileSidebar}
          className="lg:hidden shrink-0"
        >
          <Menu className="h-4 w-4" />
        </IconButton>

        <span className="hidden md:inline-block text-[13px] font-medium text-fg-muted shrink-0">
          {TAB_TITLES[activeTab]}
        </span>

        <div ref={searchContainerRef} className="relative">
          {!isSearchOpen ? (
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="inline-flex items-center gap-2 h-8 px-2.5 rounded-[10px] bg-subtle border border-border-soft text-[12.5px] text-fg-muted hover:bg-raised hover:text-fg transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-fg-subtle" />
              <span className="hidden sm:inline">Cari cepat...</span>
              <Kbd size="sm" className="hidden sm:inline-flex">⌘K</Kbd>
            </button>
          ) : (
            <div className="w-64 sm:w-80">
              <Input
                type="search"
                autoFocus
                value={searchQuery}
                onValueChange={setSearchQuery}
                placeholder="Cari siswa, postingan, titik COD..."
                size="sm"
                leadingIcon={<Search className="h-3.5 w-3.5" />}
                clearable
                onClear={() => setSearchQuery('')}
                onFocus={() => {
                  if (searchQuery.trim().length >= 2) setIsPopoverOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsPopoverOpen(false);
                    setIsSearchOpen(false);
                  }
                }}
              />
            </div>
          )}

          <HeaderSearchPopover
            isOpen={isPopoverOpen && searchQuery.trim().length >= 2}
            isLoading={isSearching}
            searchQuery={searchQuery}
            results={searchResults}
            onSelectUser={(_user: ProfileRow) => {
              setIsPopoverOpen(false);
              onNavigateTab?.('users');
            }}
            onSelectPost={(_post: MarketPostRow) => {
              setIsPopoverOpen(false);
              onNavigateTab?.('moderation');
            }}
            onSelectSpot={(_spot: SchoolMeetingPointRow) => {
              setIsPopoverOpen(false);
              onNavigateTab?.('meeting-points');
            }}
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onRefresh && (
          <Tooltip content="Segarkan data live" placement="bottom">
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Segarkan data"
              onClick={onRefresh}
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-fg' : ''}`} />
            </IconButton>
          </Tooltip>
        )}

        <div ref={notiContainerRef} className="relative">
          <Tooltip
            content={unreadCount > 0 ? `${unreadCount} laporan baru` : 'Notifikasi laporan'}
            placement="bottom"
          >
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Notifikasi Laporan"
              onClick={handleToggleNoti}
              className="relative"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[var(--danger-solid)] text-white text-[10px] font-semibold flex items-center justify-center px-1 tabular-nums">
                  {unreadCount}
                </span>
              )}
            </IconButton>
          </Tooltip>

          {isNotiOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 rounded-[var(--r-panel,16px)] bg-surface text-fg shadow-[var(--shadow-overlay)] border border-border-soft overflow-hidden">
              <div className="px-4 py-3 border-b border-border-soft flex items-center justify-between bg-subtle/70">
                <div>
                  <div className="text-[13px] font-medium text-fg">Laporan & Pengawasan</div>
                  <div className="text-[11px] text-fg-muted tabular-nums">
                    {unreadCount} laporan butuh tindakan
                  </div>
                </div>
                <Badge tone="danger" variant="soft" size="sm">
                  LIVE
                </Badge>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-border-soft">
                {reportNotifications.length === 0 ? (
                  <div className="px-4 py-7 text-center">
                    <BellOff className="h-5 w-5 text-fg-subtle mx-auto mb-2" />
                    <div className="text-[13px] font-medium text-fg">Tidak Ada Laporan Baru</div>
                    <div className="text-[11.5px] text-fg-muted mt-0.5">
                      Semua postingan dan teks terpantau aman.
                    </div>
                  </div>
                ) : (
                  reportNotifications.map((noti) => (
                    <button
                      key={noti.id}
                      type="button"
                      onClick={() => {
                        setIsNotiOpen(false);
                        if (noti.type === 'security') onNavigateTab?.('devices');
                        else if (noti.type === 'verification') onNavigateTab?.('users');
                        else onNavigateTab?.('reports');
                      }}
                      className="w-full px-4 py-3 text-left hover:bg-raised/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <div
                        className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          noti.type === 'security' || noti.type === 'post'
                            ? 'bg-danger-soft text-danger'
                            : 'bg-select-soft text-select-text'
                        }`}
                      >
                        {noti.type === 'security' ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : noti.type === 'verification' ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <FileWarning className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-medium text-fg truncate">
                            {noti.title}
                          </span>
                          <span className="text-[10.5px] text-fg-subtle tabular-nums shrink-0">
                            {noti.time}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-fg-muted truncate mt-0.5">{noti.desc}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <AdminAccountDropdown
          adminEmail={adminEmail}
          adminRole={adminRole}
          adminProfile={adminProfile}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
