import {
  LayoutDashboard,
  Users,
  ShieldAlert,
  Flag,
  Megaphone,
  Smartphone,
  KeyRound,
  MapPin,
  Server,
  LogOut,
  X,
} from 'lucide-react';
import type { ProfileRow, AdminStats } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { Badge, Button } from './uistacks';
import { cn } from '@/utils/cn';

export type AdminTab =
  | 'overview'
  | 'users'
  | 'moderation'
  | 'reports'
  | 'broadcast'
  | 'devices'
  | 'password-resets'
  | 'meeting-points'
  | 'server';

interface AdminSidebarProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onLogout: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  adminProfile?: ProfileRow | null;
  adminEmail?: string;
  stats?: AdminStats | null;
  securityAlertsCount?: number;
  pendingResetCount?: number;
}

export function AdminSidebar({
  activeTab,
  onTabChange,
  onLogout,
  isOpenMobile = false,
  onCloseMobile,
  adminProfile,
  adminEmail = 'admin@snapan.id',
  stats,
  securityAlertsCount,
  pendingResetCount,
}: AdminSidebarProps) {
  const displayName = adminProfile?.full_name || adminEmail.split('@')[0] || 'Administrator';
  const displayUsername = adminProfile?.username ? `@${adminProfile.username}` : adminEmail;

  const handleNav = (tab: AdminTab) => {
    onTabChange(tab);
    onCloseMobile?.();
  };

  const mainGroups: {
    label: string;
    items: {
      id: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      count?: number;
      tone?: 'neutral' | 'danger' | 'success';
      live?: boolean;
    }[];
  }[] = [
    {
      label: 'Ringkasan',
      items: [{ id: 'overview', label: 'Ringkasan', icon: LayoutDashboard }],
    },
    {
      label: 'Siswa & Konten',
      items: [
        { id: 'users', label: 'Data Siswa', icon: Users, count: stats?.totalUsers },
        { id: 'moderation', label: 'Moderasi Feed', icon: ShieldAlert, count: stats?.totalPosts },
        { id: 'reports', label: 'Laporan Konten', icon: Flag },
        { id: 'broadcast', label: 'Broadcast Notif', icon: Megaphone },
        {
          id: 'devices',
          label: 'Keamanan Device',
          icon: Smartphone,
          count: securityAlertsCount,
          tone: 'danger',
        },
        {
          id: 'password-resets',
          label: 'Reset Sandi',
          icon: KeyRound,
          count: pendingResetCount,
          tone: 'danger',
        },
      ],
    },
    {
      label: 'Operasional',
      items: [
        {
          id: 'meeting-points',
          label: 'Titik COD',
          icon: MapPin,
          count: stats?.totalMeetingPoints,
        },
        { id: 'server', label: 'Status Server', icon: Server, live: true },
      ],
    },
  ];

  return (
    <aside
      id="main-sidebar"
      className={cn(
        'fixed inset-y-0 left-0 z-40 w-[260px] bg-subtle border-r border-border-soft flex flex-col transition-transform duration-200 ease-out lg:translate-x-0',
        isOpenMobile ? 'translate-x-0' : '-translate-x-full'
      )}
    >
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-border-soft shrink-0">
        <a
          href="#/admin"
          onClick={(e) => {
            e.preventDefault();
            handleNav('overview');
          }}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="h-8 w-8 rounded-[10px] bg-surface shadow-[var(--shadow-control)] flex items-center justify-center shrink-0">
            <img
              src="/snaps-logo-clean.svg"
              alt="Snaps"
              className="h-4 w-auto object-contain"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/assets/logo/snaps-logo-clean.svg';
              }}
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13.5px] font-medium text-fg leading-tight truncate">
              Snaps Admin
            </div>
            <div className="text-[11px] text-fg-subtle leading-tight truncate">
              SMKN 8 Semarang
            </div>
          </div>
        </a>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup navigasi"
            className="lg:hidden grid h-8 w-8 place-items-center rounded-[10px] text-fg-muted hover:bg-raised hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {mainGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-2.5 pb-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-fg-subtle">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors cursor-pointer text-left',
                        isActive
                          ? 'bg-raised text-fg shadow-[var(--shadow-hairline)]'
                          : 'text-fg-muted hover:bg-surface/80 hover:text-fg'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-fg' : 'text-fg-subtle'
                        )}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.count != null && item.count > 0 && (
                        <Badge
                          tone={item.tone === 'danger' ? 'danger' : 'neutral'}
                          variant={item.tone === 'danger' ? 'soft' : 'outline'}
                          size="sm"
                        >
                          {item.count}
                        </Badge>
                      )}
                      {item.live && (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-success">
                          <span className="h-1.5 w-1.5 rounded-full bg-success inline-block" />
                          LIVE
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-border-soft space-y-2.5 shrink-0">
        <div className="flex items-center gap-2.5 rounded-[12px] bg-surface p-2.5 shadow-[var(--shadow-hairline)]">
          <UserAvatar
            avatarUrl={adminProfile?.avatar_url}
            name={displayName}
            size={34}
            role={adminProfile?.role || 'admin'}
          />
          <div className="flex-1 min-w-0">
            <div className="text-[12.5px] font-medium text-fg truncate">{displayName}</div>
            <div className="text-[11px] text-fg-muted truncate">{displayUsername}</div>
          </div>
          <Badge tone="neutral" variant="soft" size="sm">
            Admin
          </Badge>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onLogout}
          leadingIcon={<LogOut className="h-3.5 w-3.5 text-danger" />}
          className="w-full justify-start text-danger hover:bg-danger-soft"
        >
          Keluar dari Admin
        </Button>
      </div>
    </aside>
  );
}
