import { useState, useEffect } from 'react';
import {
  BadgeCheck,
  Ban,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  History,
  IdCard,
  LockOpen,
  Mail,
  Shield,
  ShoppingBag,
  Smartphone,
  Sparkles,
  SquarePen,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { adminService, type ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { RoleSelectDropdown, type UserRole } from './RoleSelectDropdown';
import { AppVersionBadge } from './AppVersionBadge';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CopyButton,
  Drawer,
  Input,
  Tabs,
} from './uistacks';

interface UserDetailModalProps {
  user: ProfileRow | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleVerify: (userId: string, currentStatus: boolean) => Promise<void>;
  onChangeRole: (user: ProfileRow, newRole: UserRole) => void;
  onToggleMascotAccess?: (userId: string, currentStatus: boolean) => Promise<void>;
  onRequestSuspend?: (user: ProfileRow) => void;
  onRequestUnsuspend?: (user: ProfileRow) => void;
  onRequestDelete?: (user: ProfileRow) => void;
  onUpdateNis?: (userId: string, newNis: string | null, oldNis?: string | null) => Promise<void>;
  isUpdating: boolean;
  latestVersion?: string | null;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  positionLabel?: string;
}

export function UserDetailModal({
  user,
  isOpen,
  onClose,
  onToggleVerify,
  onChangeRole,
  onToggleMascotAccess,
  onRequestSuspend,
  onRequestUnsuspend,
  onRequestDelete,
  onUpdateNis,
  isUpdating,
  latestVersion,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  positionLabel,
}: UserDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'akademik' | 'akses' | 'keamanan'>('akademik');
  const [isEditingNis, setIsEditingNis] = useState(false);
  const [inputNis, setInputNis] = useState('');
  const [isSavingNis, setIsSavingNis] = useState(false);
  const [nisErrorMsg, setNisErrorMsg] = useState<string | null>(null);
  const [registryInfo, setRegistryInfo] = useState<{
    nis: string;
    full_name: string;
    class_group: string;
    claimed_at?: string | null;
  } | null>(null);
  const [isLoadingRegistry, setIsLoadingRegistry] = useState(false);

  useEffect(() => {
    if (!isOpen || !user) return;
    setActiveTab('akademik');
    setIsEditingNis(false);
    setInputNis(user.nis || '');
    setNisErrorMsg(null);

    if (user.nis) {
      setIsLoadingRegistry(true);
      adminService
        .getStudentRegistry({ search: user.nis, limit: 1 })
        .then((res) => setRegistryInfo(res.data?.[0] ?? null))
        .catch(() => setRegistryInfo(null))
        .finally(() => setIsLoadingRegistry(false));
    } else {
      setRegistryInfo(null);
    }
  }, [isOpen, user]);

  if (!user) return null;

  const isSuspended = Boolean(
    user.is_suspended &&
      (!user.suspended_until || new Date(user.suspended_until) > new Date())
  );
  const isAdmin = user.role === 'admin';
  const hasMascotAccess = Boolean(user.can_use_mascot ?? true);
  const displayName = user.real_name || user.full_name || 'Siswa SMKN 8';
  const authEmail = user.nis ? `${user.nis}@snapan.id` : '-';

  const handleSaveNis = async () => {
    if (!onUpdateNis) return;
    const trimmed = inputNis.trim();
    if (trimmed && !/^\d{4,12}$/.test(trimmed)) {
      setNisErrorMsg('NIS harus berupa 4–12 digit angka.');
      return;
    }
    setIsSavingNis(true);
    setNisErrorMsg(null);
    try {
      await onUpdateNis(user.id, trimmed || null, user.nis);
      setIsEditingNis(false);
    } catch (err: unknown) {
      setNisErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan NIS.');
    } finally {
      setIsSavingNis(false);
    }
  };

  return (
    <Drawer
      open={isOpen}
      onClose={onClose}
      widthClass="max-w-[540px]"
      title="Inspeksi Profil Siswa"
      subtitle={`Bergabung sejak ${new Date(user.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`}
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {onPrev && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!hasPrev}
                onClick={onPrev}
                leadingIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Prev
              </Button>
            )}
            {positionLabel && (
              <span className="text-[12px] text-fg-subtle tabular-nums px-1.5">
                {positionLabel}
              </span>
            )}
            {onNext && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!hasNext}
                onClick={onNext}
                trailingIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            )}
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Selesai
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Hero Identity Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-subtle p-4 border border-border-soft">
          <div className="flex items-center gap-3.5 min-w-0">
            <UserAvatar
              avatarUrl={user.avatar_url}
              name={displayName}
              size={52}
              borderRadius="14px"
              role={user.role}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-[16px] font-medium text-fg truncate">{displayName}</h3>
                {user.is_verified && (
                  <BadgeCheck className="h-4 w-4 text-select-text shrink-0" />
                )}
                {isAdmin && (
                  <Badge tone="accent" variant="soft" size="sm">
                    admin
                  </Badge>
                )}
              </div>
              <p className="text-[12.5px] text-fg-muted truncate">
                @{user.username || 'username'} · {user.class_group || 'Kelas Siswa'}
              </p>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <Badge tone={user.is_verified ? 'accent' : 'neutral'} variant="soft" size="sm">
                  {user.is_verified ? 'Terverifikasi' : 'Belum Verifikasi'}
                </Badge>
                <Badge tone={isSuspended ? 'danger' : 'success'} variant="soft" size="sm">
                  {isSuspended ? 'Ditangguhkan' : 'Akun Aktif'}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-[10px] bg-surface px-2.5 py-1.5 border border-border-soft">
            <span className="font-mono text-[11.5px] text-fg-muted tabular-nums">
              {user.id.slice(0, 8)}...
            </span>
            <CopyButton value={user.id} label="Salin UUID" size="sm" />
          </div>
        </div>

        {/* Navigation Tabs */}
        <Tabs
          variant="underline"
          size="sm"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          items={[
            { value: 'akademik', label: 'Profil & Akademik' },
            { value: 'akses', label: 'Akses & Verifikasi' },
            { value: 'keamanan', label: 'Keamanan & Zona Bahaya' },
          ]}
        />

        {/* Tab 1: Profil & Akademik */}
        {activeTab === 'akademik' && (
          <div className="rounded-[16px] bg-subtle border border-border-soft divide-y divide-border-soft">
            {/* NIS Row with Inline Edit */}
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <IdCard className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Nomor Induk Siswa (NIS)</span>
              </div>
              {isEditingNis ? (
                <div className="flex items-center gap-2">
                  <Input
                    value={inputNis}
                    onValueChange={setInputNis}
                    placeholder="Masukkan NIS"
                    size="sm"
                    error={nisErrorMsg || undefined}
                    className="w-36"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="xs"
                    loading={isSavingNis}
                    onClick={handleSaveNis}
                  >
                    Simpan
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setIsEditingNis(false);
                      setNisErrorMsg(null);
                    }}
                  >
                    Batal
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-medium text-fg tabular-nums">
                    {user.nis || 'Belum ditautkan'}
                  </span>
                  {user.nis && <CopyButton value={user.nis} label="Salin NIS" size="sm" />}
                  {onUpdateNis && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setIsEditingNis(true)}
                      leadingIcon={<SquarePen className="h-3.5 w-3.5" />}
                    >
                      Ubah
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Buku Induk */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <BookMarked className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Status Buku Induk</span>
              </div>
              {isLoadingRegistry ? (
                <span className="text-[12.5px] text-fg-subtle">Memeriksa...</span>
              ) : registryInfo ? (
                <Badge tone="success" variant="soft" size="sm">
                  Terdaftar ({registryInfo.class_group})
                </Badge>
              ) : (
                <Badge tone="neutral" variant="soft" size="sm">
                  Belum terhubung
                </Badge>
              )}
            </div>

            {/* Waktu Klaim */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <History className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Waktu Klaim NIS</span>
              </div>
              <span className="text-[13px] text-fg tabular-nums">
                {registryInfo?.claimed_at
                  ? new Date(registryInfo.claimed_at).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '-'}
              </span>
            </div>

            {/* Email Sintetis */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <Mail className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Email Autentikasi</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12.5px] text-fg">{authEmail}</span>
                {user.nis && <CopyButton value={authEmail} label="Salin email" size="sm" />}
              </div>
            </div>

            {/* Kelas & Jurusan */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <GraduationCap className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Kelas & Jurusan</span>
              </div>
              <span className="text-[13px] font-medium text-fg">
                {user.class_group || 'Belum diisi'}
              </span>
            </div>

            {/* Versi App */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <Smartphone className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Versi Aplikasi di HP</span>
              </div>
              <AppVersionBadge
                version={user.last_app_version}
                latestVersion={latestVersion}
                size="md"
              />
            </div>

            {/* Transaksi & Perputaran */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <ShoppingBag className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Transaksi COD</span>
              </div>
              <span className="text-[13px] font-medium text-fg tabular-nums">
                {user.verified_sales_count ?? 0} order
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] text-fg-muted">
                <TrendingUp className="h-4 w-4 text-fg-subtle shrink-0" />
                <span>Total Perputaran</span>
              </div>
              <span className="text-[13px] font-medium text-fg tabular-nums">
                Rp {(user.total_revenue_idr ?? 0).toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        )}

        {/* Tab 2: Akses & Verifikasi */}
        {activeTab === 'akses' && (
          <div className="space-y-4">
            <Card variant="subtle" padding="md" className="space-y-2.5">
              <div className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-fg-muted">
                Otorisasi Hak Akses (RBAC)
              </div>
              <RoleSelectDropdown
                currentRole={(user.role as UserRole) || 'user'}
                onChangeRole={(newRole) => onChangeRole(user, newRole)}
                disabled={isUpdating}
              />
              <p className="text-[12px] text-fg-subtle">
                Perubahan hak akses diterapkan langsung ke basis data akun.
              </p>
            </Card>

            <Card variant="subtle" padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-select-text" />
                  <span className="text-[14px] font-medium text-fg">
                    {user.is_verified ? 'Lencana Verified Aktif' : 'Belum Terverifikasi'}
                  </span>
                </div>
                <p className="text-[12.5px] text-fg-muted">
                  {user.is_verified
                    ? 'Akun ini menampilkan lencana biru resmi di profil dan feed.'
                    : 'Berikan lencana verified biru resmi setelah memeriksa identitas siswa.'}
                </p>
              </div>
              <Button
                type="button"
                variant={user.is_verified ? 'secondary' : 'primary'}
                size="sm"
                loading={isUpdating}
                onClick={() => onToggleVerify(user.id, Boolean(user.is_verified))}
                className="shrink-0"
              >
                {user.is_verified ? 'Cabut Verified' : 'Beri Lencana Verified'}
              </Button>
            </Card>

            {onToggleMascotAccess && (
              <Card variant="subtle" padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-success-text" />
                    <span className="text-[14px] font-medium text-fg">
                      Akses Ikon Maskot
                    </span>
                    <Badge
                      tone={hasMascotAccess ? 'success' : 'neutral'}
                      variant="soft"
                      size="sm"
                    >
                      {hasMascotAccess ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  <p className="text-[12.5px] text-fg-muted">
                    Izinkan siswa memilih dan menampilkan lencana maskot di profil dan postingan.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={isUpdating}
                  onClick={() => onToggleMascotAccess(user.id, hasMascotAccess)}
                  className="shrink-0"
                >
                  {hasMascotAccess ? 'Cabut Maskot' : 'Aktifkan Maskot'}
                </Button>
              </Card>
            )}
          </div>
        )}

        {/* Tab 3: Keamanan & Zona Bahaya */}
        {activeTab === 'keamanan' && (
          <div className="space-y-4">
            <Card variant="subtle" padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${isSuspended ? 'text-danger-text' : 'text-success-text'}`} />
                  <span className="text-[14px] font-medium text-fg">
                    {isSuspended ? 'Akun Sedang Ditangguhkan' : 'Status Akun Normal'}
                  </span>
                </div>
                <Badge tone={isSuspended ? 'danger' : 'success'} variant="soft" size="sm">
                  {isSuspended ? 'Suspended' : 'Aktif'}
                </Badge>
              </div>
              <p className="text-[12.5px] text-fg-muted">
                {isSuspended
                  ? 'Siswa tidak dapat login, mempublikasikan postingan, atau bertransaksi COD.'
                  : 'Pengguna bebas beraktivitas, mempublikasikan postingan, dan bertransaksi di marketplace.'}
              </p>
              {isAdmin ? (
                <AlertBanner variant="info" title="Akun Dilindungi" dismissible={false}>
                  Akun dengan role Admin tidak dapat ditangguhkan atau dihapus dari panel ini.
                </AlertBanner>
              ) : (
                <div className="pt-1">
                  {isSuspended ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isUpdating}
                      onClick={() => onRequestUnsuspend?.(user)}
                      leadingIcon={<LockOpen className="h-3.5 w-3.5" />}
                    >
                      Pulihkan Akun Siswa
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUpdating}
                      onClick={() => onRequestSuspend?.(user)}
                      leadingIcon={<Ban className="h-3.5 w-3.5 text-warning-text" />}
                    >
                      Tangguhkan / Suspen Akun
                    </Button>
                  )}
                </div>
              )}
            </Card>

            {!isAdmin && onRequestDelete && (
              <Card variant="subtle" padding="md" className="border border-danger/25 space-y-3">
                <div className="space-y-1">
                  <div className="text-[13.5px] font-medium text-danger-text">
                    Zona Bahaya: Hapus Akun Permanen
                  </div>
                  <p className="text-[12.5px] text-fg-muted">
                    Menghapus akun akan menghilangkan profil, riwayat postingan, dan klaim NIS secara permanen.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isUpdating}
                  onClick={() => onRequestDelete(user)}
                  leadingIcon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Hapus Akun Permanen
                </Button>
              </Card>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}
