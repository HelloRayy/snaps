import { useState, useRef, useEffect } from 'react';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';
import type { ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { Badge } from './uistacks';

interface AdminAccountDropdownProps {
  adminEmail: string;
  adminRole: string;
  adminProfile?: ProfileRow | null;
  onLogout?: () => void;
}

export function AdminAccountDropdown({
  adminEmail,
  adminRole,
  adminProfile,
  onLogout,
}: AdminAccountDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName = adminProfile?.full_name || adminEmail.split('@')[0] || 'Administrator';
  const displayUsername = adminProfile?.username ? `@${adminProfile.username}` : adminEmail;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-[12px] px-2 py-1.5 text-left hover:bg-raised transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)]"
        aria-expanded={isOpen}
      >
        <UserAvatar
          avatarUrl={adminProfile?.avatar_url}
          name={displayName}
          size={30}
          role={adminRole}
        />
        <div className="hidden sm:block min-w-0 text-left">
          <div className="text-[13px] font-medium text-fg leading-tight max-w-[120px] truncate">
            {displayName}
          </div>
          <div className="text-[11px] text-fg-muted leading-tight capitalize">{adminRole}</div>
        </div>
        <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-fg-muted" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 rounded-[var(--r-panel,16px)] bg-surface text-fg shadow-[var(--shadow-overlay)] border border-border-soft overflow-hidden">
          <div className="px-4 py-3 bg-subtle/70 border-b border-border-soft">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-fg truncate">{displayName}</span>
              <Badge tone="neutral" variant="soft" size="sm">
                {adminRole}
              </Badge>
            </div>
            <div className="mt-0.5 text-[11.5px] text-fg-muted truncate">{displayUsername}</div>
          </div>

          <div className="p-1.5">
            <div className="flex items-center gap-2 px-2.5 py-2 text-[12px] text-fg-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              <span>Sesi Admin Terverifikasi</span>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[10px] text-[13px] font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar dari Admin</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
