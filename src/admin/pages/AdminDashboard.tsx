import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { supabase } from '@/services/api/supabase';
import { adminService, type AdminStats, type ProfileRow } from '../services/adminService';
import { AdminSidebar, type AdminTab } from '../components/AdminSidebar';
import { AdminHeader } from '../components/AdminHeader';
import { Card, Skeleton } from '../components/uistacks';
import { useAdminSecurity } from '../hooks/useAdminSecurity';
import { adminSecurityService, ADMIN_SESSION_STORAGE_KEY } from '../services/adminSecurityService';
import '../styles/uistacks-tokens.css';

const OverviewTab = lazy(() => import('./OverviewTab').then((m) => ({ default: m.OverviewTab })));
const UsersManagementTab = lazy(() =>
  import('./UsersManagementTab').then((m) => ({ default: m.UsersManagementTab }))
);
const ContentModerationTab = lazy(() =>
  import('./ContentModerationTab').then((m) => ({ default: m.ContentModerationTab }))
);
const ContentReportsTab = lazy(() =>
  import('./ContentReportsTab').then((m) => ({ default: m.ContentReportsTab }))
);
const BroadcastNotificationTab = lazy(() =>
  import('./BroadcastNotificationTab').then((m) => ({ default: m.BroadcastNotificationTab }))
);
const MeetingPointsTab = lazy(() =>
  import('./MeetingPointsTab').then((m) => ({ default: m.MeetingPointsTab }))
);
const ServerMonitorTab = lazy(() =>
  import('./ServerMonitorTab').then((m) => ({ default: m.ServerMonitorTab }))
);
const DeviceSecurityTab = lazy(() =>
  import('./DeviceSecurityTab').then((m) => ({ default: m.DeviceSecurityTab }))
);
const PasswordResetTab = lazy(() =>
  import('./PasswordResetTab').then((m) => ({ default: m.PasswordResetTab }))
);

const VALID_ADMIN_TABS: readonly AdminTab[] = [
  'overview',
  'users',
  'moderation',
  'reports',
  'broadcast',
  'devices',
  'password-resets',
  'meeting-points',
  'server',
];

function resolveAdminTabFromLocation(): AdminTab {
  if (typeof window === 'undefined') return 'overview';
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  const source = path.startsWith('/admin/') ? path.slice('/admin/'.length) : hash.startsWith('admin/') ? hash.slice('admin/'.length) : '';
  const candidate = source.split('/')[0] as AdminTab;
  return VALID_ADMIN_TABS.includes(candidate) ? candidate : 'overview';
}

function TabLoadingFallback() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2">
          <Skeleton shape="line" width={200} height={22} />
          <Skeleton shape="line" width={300} height={13} delay={0.05} />
        </div>
        <div className="flex gap-2">
          <Skeleton shape="block" width={100} height={34} radius={10} />
          <Skeleton shape="block" width={120} height={34} radius={10} delay={0.05} />
        </div>
      </div>
      <Card padding="md" className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-1.5">
            <div className="flex items-center gap-3 flex-1">
              <Skeleton shape="circle" width={34} height={34} delay={i * 0.04} />
              <div className="space-y-1.5 flex-1">
                <Skeleton shape="line" width="40%" height={13} delay={i * 0.04} />
                <Skeleton shape="line" width="26%" height={11} delay={i * 0.04} />
              </div>
            </div>
            <Skeleton shape="block" width={78} height={22} radius={999} delay={i * 0.04} />
          </div>
        ))}
      </Card>
    </div>
  );
}

interface AdminDashboardProps {
  onLogout: () => void;
  onNavigateLogin: () => void;
}

export function AdminDashboard({ onLogout, onNavigateLogin }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(() => resolveAdminTabFromLocation());
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [securityAlertsCount, setSecurityAlertsCount] = useState<number>(0);
  const [pendingResetCount, setPendingResetCount] = useState<number>(0);
  const [adminEmail, setAdminEmail] = useState<string>('admin@snapan.id');
  const [adminRole, setAdminRole] = useState<string>('admin');
  const [adminProfile, setAdminProfile] = useState<ProfileRow | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Verify auth on mount & connect logged-in profile from Supabase DB
  useEffect(() => {
    let isMounted = true;

    async function verifyAdminAuth() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.user) {
          if (isMounted) onNavigateLogin();
          return;
        }

        const isAdmin = await adminService.checkIsAdmin(session.user.id);
        if (!isAdmin) {
          await supabase.auth.signOut();
          if (isMounted) onNavigateLogin();
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (isMounted) {
          if (profile) {
            setAdminProfile(profile);
            setAdminEmail(session.user.email || profile.username || 'admin@snapan.id');
            setAdminRole(profile.role || 'admin');
          } else {
            setAdminEmail(session.user.email || 'admin@snapan.id');
            setAdminRole('admin');
          }

          const currentToken = localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
          if (!currentToken) {
            await adminSecurityService.registerNewSessionToken(session.user.id);
            await adminSecurityService.logActivity({
              adminEmail: session.user.email || profile?.username || 'admin@snapan.id',
              action: 'LOGIN_SESSION_INIT',
              targetInfo: 'Sesi aktif didaftarkan via browser',
            });
          }
        }
      } catch (err) {
        console.error('Admin auth check failed:', err);
        if (isMounted) onNavigateLogin();
      }
    }

    verifyAdminAuth();

    return () => {
      isMounted = false;
    };
  }, [onNavigateLogin]);

  const loadStats = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const [statsData, secAlerts] = await Promise.all([
        adminService.getAdminStats(),
        adminService.getSecurityAlerts().catch(() => ({ total_alerts: 0 })),
      ]);
      setStats(statsData);
      setSecurityAlertsCount(secAlerts.total_alerts || 0);
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setIsLoadingStats(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    const secChannel = adminService.subscribeToDeviceSecurityAlerts(() => {
      adminService
        .getSecurityAlerts()
        .then((res) => setSecurityAlertsCount(res.total_alerts || 0))
        .catch(() => {});
    });

    return () => {
      adminService.unsubscribeChannel(secChannel);
    };
  }, [loadStats]);

  useEffect(() => {
    if (activeTab === 'overview' || activeTab === 'devices') {
      loadStats();
    }
  }, [activeTab, loadStats]);

  const handleLogout = useCallback(async () => {
    try {
      if (adminProfile?.id) {
        await adminSecurityService.logActivity({
          adminEmail: adminEmail,
          action: 'LOGOUT',
          targetInfo: 'Sesi ditutup manual oleh administrator',
        });
      }
      adminSecurityService.clearLocalSessionToken();
      await supabase.auth.signOut();
    } finally {
      onLogout();
    }
  }, [adminProfile?.id, adminEmail, onLogout]);

  useAdminSecurity({
    userId: adminProfile?.id,
    onLogout: handleLogout,
    idleTimeoutMinutes: 20,
  });

  const navigateTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    setIsMobileSidebarOpen(false);
    if (typeof window !== 'undefined') {
      const targetUrl = tab === 'overview' ? '/admin' : `/admin/${tab}`;
      if (window.location.pathname !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveTab(resolveAdminTabFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return (
    <div className="admin-uistacks dark min-h-screen bg-bg text-fg flex">
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={navigateTab}
        onLogout={handleLogout}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        adminProfile={adminProfile}
        adminEmail={adminEmail}
        stats={stats}
        securityAlertsCount={securityAlertsCount}
        pendingResetCount={pendingResetCount}
      />

      {/* Mobile Drawer Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[var(--scrim)] backdrop-blur-[2px] lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <div className="flex-1 min-w-0 lg:pl-[260px] flex flex-col min-h-screen">
        <AdminHeader
          activeTab={activeTab}
          adminEmail={adminEmail}
          adminRole={adminRole}
          adminProfile={adminProfile}
          onRefresh={loadStats}
          isRefreshing={isRefreshing}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigateTab={navigateTab}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-7 max-w-[1440px] w-full mx-auto">
          <Suspense fallback={<TabLoadingFallback />}>
            {activeTab === 'overview' && (
              <OverviewTab
                stats={stats}
                isLoading={isLoadingStats}
                securityAlertsCount={securityAlertsCount}
                onNavigateTab={navigateTab}
                onRefresh={loadStats}
                isRefreshing={isRefreshing}
              />
            )}

            {activeTab === 'users' && <UsersManagementTab isActive={true} />}

            {activeTab === 'moderation' && <ContentModerationTab isActive={true} />}

            {activeTab === 'reports' && <ContentReportsTab isActive={true} />}

            {activeTab === 'broadcast' && (
              <BroadcastNotificationTab adminProfile={adminProfile} />
            )}

            {activeTab === 'meeting-points' && <MeetingPointsTab />}

            {activeTab === 'server' && (
              <ServerMonitorTab onNavigateTab={navigateTab} />
            )}

            {activeTab === 'devices' && <DeviceSecurityTab isActive={true} />}

            {activeTab === 'password-resets' && (
              <PasswordResetTab
                isActive={true}
                onPendingCountChange={setPendingResetCount}
              />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
