import { memo } from 'react';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Circle,
  Eye,
  MoreHorizontal,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { AppVersionBadge } from './AppVersionBadge';
import { Badge, Button, Checkbox, Popover } from './uistacks';

interface UserTableRowProps {
  user: ProfileRow;
  isSelected: boolean;
  isUpdating: boolean;
  isHighlighted: boolean;
  isRemoving: boolean;
  effectiveLatestVersion: string | null;
  onToggleSelect: (userId: string, checked: boolean) => void;
  onRowClick: (user: ProfileRow) => void;
  onRequestVerify: (user: ProfileRow, newStatus: boolean) => void;
  onRequestSuspend: (user: ProfileRow) => void;
  onRequestUnsuspend: (user: ProfileRow) => void;
  onRequestDelete: (user: ProfileRow) => void;
}

export const UserTableRow = memo(function UserTableRow({
  user: u,
  isSelected,
  isUpdating,
  isHighlighted,
  isRemoving,
  effectiveLatestVersion,
  onToggleSelect,
  onRowClick,
  onRequestVerify,
  onRequestSuspend,
  onRequestUnsuspend,
  onRequestDelete,
}: UserTableRowProps) {
  const isSuspended = Boolean(
    u.is_suspended && (!u.suspended_until || new Date(u.suspended_until) > new Date())
  );
  const isAdmin = u.role === 'admin';

  return (
    <tr
      className={`transition-colors ${
        isRemoving
          ? 'opacity-40 pointer-events-none'
          : isHighlighted
          ? 'bg-select-soft/40'
          : 'hover:bg-raised/40'
      }`}
    >
      <td onClick={(e) => e.stopPropagation()}>
        <Checkbox
          aria-label={`Pilih ${u.real_name || u.full_name || 'siswa'}`}
          checked={isSelected}
          onCheckedChange={(checked) => onToggleSelect(u.id, checked)}
        />
      </td>
      <td>
        <div
          className="flex items-center cursor-pointer"
          onClick={() => onRowClick(u)}
        >
          <UserAvatar
            avatarUrl={u.avatar_url}
            name={u.real_name || u.full_name}
            size={36}
            role={u.role}
            style={{ marginRight: '10px' }}
          />
          <div className="min-w-0">
            <div className="font-medium text-fg flex items-center gap-1.5 truncate">
              <span className="truncate">{u.real_name || u.full_name || 'Siswa SMKN 8'}</span>
              {u.is_verified && (
                <BadgeCheck className="h-3.5 w-3.5 text-select-text shrink-0" />
              )}
              {isAdmin && (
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
      </td>
      <td className="text-fg-muted text-[13px]">
        <div className="font-medium text-fg">{u.class_group || 'Kelas Siswa'}</div>
      </td>
      <td>
        <AppVersionBadge
          version={u.last_app_version}
          latestVersion={effectiveLatestVersion}
        />
      </td>
      <td>
        {u.is_verified ? (
          <Badge tone="accent" variant="soft" size="sm">
            <BadgeCheck className="h-3 w-3 mr-1 inline" />
            Verified
          </Badge>
        ) : (
          <Badge tone="neutral" variant="outline" size="sm">
            <Circle className="h-2.5 w-2.5 mr-1 inline" />
            Belum Verif
          </Badge>
        )}
      </td>
      <td>
        {isSuspended ? (
          <Badge tone="danger" variant="soft" size="sm">
            <Ban className="h-3 w-3 mr-1 inline" />
            Suspended
          </Badge>
        ) : (
          <Badge tone="success" variant="soft" size="sm">
            <CheckCircle2 className="h-3 w-3 mr-1 inline" />
            Aktif
          </Badge>
        )}
      </td>
      <td className="num">
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant={u.is_verified ? 'ghost' : 'secondary'}
            size="xs"
            disabled={isUpdating}
            onClick={() => onRequestVerify(u, !u.is_verified)}
            leadingIcon={
              u.is_verified ? (
                <BadgeCheck className="w-3.5 h-3.5 text-select-text" />
              ) : (
                <UserCheck className="w-3.5 h-3.5" />
              )
            }
          >
            {u.is_verified ? 'Cabut' : 'Verifikasi'}
          </Button>

          <Popover
            align="end"
            width={196}
            trigger={
              <button
                type="button"
                aria-label="Opsi lainnya"
                className="grid h-7 w-7 place-items-center rounded-[8px] text-fg-muted hover:bg-raised hover:text-fg transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            }
          >
            {({ close }) => (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onRowClick(u);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-fg hover:bg-raised transition-colors cursor-pointer text-left"
                >
                  <Eye className="w-3.5 h-3.5 text-fg-muted" />
                  <span>Lihat Detail Siswa</span>
                </button>
                <button
                  type="button"
                  disabled={isUpdating || isAdmin}
                  onClick={() => {
                    close();
                    if (isSuspended) onRequestUnsuspend(u);
                    else onRequestSuspend(u);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-warning-text hover:bg-warning-soft transition-colors cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>{isSuspended ? 'Pulihkan Akun' : 'Suspend Akun'}</span>
                </button>
                <button
                  type="button"
                  disabled={isUpdating || isAdmin}
                  onClick={() => {
                    close();
                    onRequestDelete(u);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-danger-text hover:bg-danger-soft transition-colors cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Akun</span>
                </button>
              </div>
            )}
          </Popover>
        </div>
      </td>
    </tr>
  );
});
