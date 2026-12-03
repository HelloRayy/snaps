import { useState } from 'react';
import {
  BadgeCheck,
  XCircle,
  Copy,
  ShieldCheck,
  GraduationCap,
  ShoppingBag,
  TrendingUp,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { SlideOverDrawer } from './SlideOverDrawer';
import { UserAvatar } from './UserAvatar';
import { AppVersionBadge } from './AppVersionBadge';
import type { ProfileRow } from '../services/adminService';

interface UserDetailDrawerProps {
  user: ProfileRow | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleVerify: (userId: string, currentStatus: boolean) => Promise<void>;
  onChangeRole: (user: ProfileRow, newRole: 'user' | 'admin' | 'buyer' | 'seller') => void;
  onToggleMascotAccess?: (userId: string, currentStatus: boolean) => Promise<void>;
  isUpdating: boolean;
  latestVersion?: string | null;
}

export function UserDetailDrawer({
  user,
  isOpen,
  onClose,
  onToggleVerify,
  onChangeRole,
  isUpdating,
  onToggleMascotAccess,
  latestVersion,
}: UserDetailDrawerProps) {
  const [copiedId, setCopiedId] = useState(false);

  if (!user) return null;

  const handleCopyId = () => {
    navigator.clipboard.writeText(user.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Inspeksi Akun Siswa"
      subtitle={`Terdaftar sejak ${new Date(user.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`}
    >
      {/* 1. Student Hero Profile */}
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-subtle border border-border-soft">
        <UserAvatar
          avatarUrl={user.avatar_url}
          name={user.full_name}
          size={64}
          borderRadius="16px"
          role={user.role}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="text-base font-bold text-fg truncate">
              {user.full_name || 'Tanpa Nama Lengkap'}
            </h3>
            {user.is_verified && (
              <BadgeCheck className="h-4 w-4 text-white fill-[var(--select-text)] shrink-0" />
            )}
          </div>
          <p className="text-xs text-fg-muted font-medium">@{user.username || 'username'}</p>
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider border ${
                user.role === 'admin'
                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              {user.role === 'admin' ? 'Staff Admin' : 'Siswa / Warga'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                user.is_verified
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {user.is_verified ? (
                <>
                  <BadgeCheck className="h-3 w-3 text-white fill-[var(--select-text)] shrink-0" />
                  Siswa Terverifikasi
                </>
              ) : (
                'Menunggu Verifikasi'
              )}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Academic & Identification Information */}
      <div className="space-y-3">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Data Akademik & Marketplace
        </h4>
        <div className="rounded-2xl border border-border-soft bg-surface p-4 space-y-3 text-xs shadow-2xs">
          <div className="flex items-center justify-between py-1 border-b border-border-soft">
            <span className="text-fg-muted flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-fg-subtle" /> Kelas & Jurusan
            </span>
            <span className="font-semibold text-fg">
              {user.class_group || 'Umum'}
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border-soft">
            <span className="text-fg-muted flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-fg-subtle" /> Versi Aplikasi di HP
            </span>
            <span className="font-semibold text-fg">
              <AppVersionBadge
                version={user.last_app_version}
                latestVersion={latestVersion}
                emptyLabel="Belum Tersinkron"
                size="md"
              />
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border-soft">
            <span className="text-fg-muted flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-fg-subtle" /> Transaksi Terverifikasi
            </span>
            <span className="font-semibold text-fg tabular-nums">
              {user.verified_sales_count || 0} transaksi
            </span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border-soft">
            <span className="text-fg-muted flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-fg-subtle" /> Total Perputaran COD
            </span>
            <span className="font-semibold text-fg tabular-nums">
              Rp {(user.total_revenue_idr || 0).toLocaleString('id-ID')}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-fg-muted flex items-center gap-2">
              <Copy className="h-4 w-4 text-fg-subtle" /> User UUID
            </span>
            <button
              onClick={handleCopyId}
              className="font-mono text-[11px] text-[var(--select-text)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              {user.id.slice(0, 12)}...
              <span className="text-[10px] bg-raised px-1 py-0.2 rounded border border-border">
                {copiedId ? 'Disalin!' : 'Salin'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Role & Permissions Action Control */}
      <div className="space-y-3">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Ubah Hak Otorisasi (RBAC)
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'user', label: 'Siswa (Warga Sekolah)', desc: 'Beli, Jual C2C, Utas' },
            { id: 'admin', label: 'Staff Admin', desc: 'Panel Admin & Moderasi' },
          ].map((item) => {
            const isSelected =
              user.role === item.id ||
              (item.id === 'user' && (user.role === 'buyer' || user.role === 'seller'));
            return (
              <button
                key={item.id}
                disabled={isUpdating}
                onClick={() => onChangeRole(user, item.id as any)}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                  isSelected
                    ? 'bg-[var(--select-soft)] text-[var(--select-text)] border-[var(--select-line)] shadow-2xs ring-1 ring-[var(--select-text)]/20'
                    : 'bg-surface text-fg-muted border-border hover:bg-subtle hover:text-fg'
                }`}
              >
                <div>{item.label}</div>
                <div className="text-[10px] font-normal text-fg-subtle mt-0.5">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Verification Toggle Action Button */}
      <div className="pt-2">
        <button
          disabled={isUpdating}
          onClick={() => onToggleVerify(user.id, user.is_verified)}
          className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
            user.is_verified
              ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              : 'bg-[var(--select-text)] text-white hover:bg-[#312BD9] shadow-[0_2px_8px_rgba(61,56,245,0.25)]'
          }`}
        >
          {user.is_verified ? (
            <>
              <XCircle className="h-4 w-4" />
              <span>Cabut Lencana Verified Biru</span>
            </>
          ) : (
            <>
              <BadgeCheck className="h-4 w-4 text-white fill-white/20" />
              <span>Beri Lencana Verified Biru</span>
            </>
          )}
        </button>
      </div>

      {/* 5. Mascot Access Toggle Action Card & Button */}
      <div className="pt-2">
        <div
          className={`p-3 rounded-xl border mb-2 flex flex-col gap-1.5 ${
            (user.can_use_mascot ?? true)
              ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800'
              : 'bg-subtle border-border text-fg-muted'
          }`}
        >
          <div className="flex items-center gap-2">
            <Sparkles
              className={`h-4 w-4 shrink-0 ${
                (user.can_use_mascot ?? true) ? 'text-emerald-600' : 'text-fg-subtle'
              }`}
            />
            <span className="text-xs font-bold">
              {(user.can_use_mascot ?? true) ? 'Akses Maskot Aktif' : 'Akses Maskot Dicabut'}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-fg-muted">
            {(user.can_use_mascot ?? true)
              ? 'Siswa diizinkan memilih lencana maskot profil & postingan.'
              : 'Fitur maskot dinonaktifkan untuk akun siswa ini.'}
          </p>
        </div>
        <button
          disabled={isUpdating}
          onClick={() => onToggleMascotAccess?.(user.id, user.can_use_mascot ?? true)}
          className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer ${
            (user.can_use_mascot ?? true)
              ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-[0_2px_8px_rgba(16,185,129,0.25)]'
          }`}
        >
          {(user.can_use_mascot ?? true) ? (
            <>
              <XCircle className="h-4 w-4" />
              <span>Cabut Akses Maskot</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Beri Akses Maskot</span>
            </>
          )}
        </button>
      </div>
    </SlideOverDrawer>
  );
}
