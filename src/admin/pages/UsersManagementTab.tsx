import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, BadgeCheck, Ban, Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Eye, FileUp, Info, Loader2, Lock, LockOpen, MoreHorizontal, RefreshCw, Search, Shield, Trash2, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { supabase } from '../../services/api/supabase';
import { adminService, type ProfileRow } from '../services/adminService';
import { UserDetailModal } from '../components/UserDetailModal';
import { UserAvatar } from '../components/UserAvatar';
import { AdminModalPortal } from '../components/AdminModalPortal';
import { AppVersionBadge } from '../components/AppVersionBadge';
import { Badge, Button, Checkbox, Popover } from '../components/uistacks';
import { getEffectiveLatestVersion } from '../utils/versionUtils';

// Daftar pilihan standar SMKN 8 Semarang
const SMKN8_GRADES = ['X', 'XI', 'XII'] as const;
const SMKN8_MAJORS = ['PPLG', 'TJKT', 'DKV', 'PS', 'LK'] as const;
const SMKN8_CLASS_NUMS = ['1', '2', '3'] as const;

interface UsersManagementTabProps {
  isActive?: boolean;
}

export function UsersManagementTab({ isActive = true }: UsersManagementTabProps) {
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [verifFilter, setVerifFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'last_app_version'>('created_at');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkVerifying, setIsBulkVerifying] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [latestAppVersion, setLatestAppVersion] = useState<string | null>(null);

  // Inspector Modal
  const [selectedStudent, setSelectedStudent] = useState<ProfileRow | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modal Konfirmasi Verifikasi Siswa (Anti-Miss Click)
  const [pendingVerifyTarget, setPendingVerifyTarget] = useState<{
    user: ProfileRow;
    newStatus: boolean;
  } | null>(null);

  // Modal Suspend Akun (Anti-Miss Click & Form Durasi/Alasan)
  const [pendingSuspendTarget, setPendingSuspendTarget] = useState<ProfileRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendDurationHours, setSuspendDurationHours] = useState<number | null>(72); // Default 3 hari (72 jam)

  // Modal Unsuspend / Pulihkan Akun
  const [pendingUnsuspendTarget, setPendingUnsuspendTarget] = useState<ProfileRow | null>(null);

  // Modal Hapus Akun Permanen (Anti-Miss Click)
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<ProfileRow | null>(null);

  // Modal Tambah Siswa Baru (Pre-Register NIS ke Buku Induk)
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [newStudentNis, setNewStudentNis] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGrade, setNewStudentGrade] = useState<'X' | 'XI' | 'XII'>('XI');
  const [newStudentMajor, setNewStudentMajor] = useState<string>('PPLG');
  const [newStudentClassNum, setNewStudentClassNum] = useState<string>('2');
  const [isCustomClass, setIsCustomClass] = useState(false);
  const [customClassText, setCustomClassText] = useState('');
  const [isSubmittingStudent, setIsSubmittingStudent] = useState(false);

  // Modal Impor Massal
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const offset = (page - 1) * pageSize;
      const res = await adminService.getProfiles({
        search,
        classFilter,
        verification: verifFilter,
        status: statusFilter,
        sortBy,
        limit: pageSize,
        offset,
      });
      setUsers(res.data.map((u) => ({ ...u, can_use_mascot: u.can_use_mascot ?? true })));
      setTotalCount(res.count);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal memuat siswa: ${e?.message || e}` });
    } finally {
      setIsLoading(false);
    }
  }, [search, classFilter, verifFilter, statusFilter, sortBy, page, pageSize]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  // Re-fetch saat tab pengguna dibuka
  useEffect(() => {
    if (isActive) {
      fetchUsers();
    }
  }, [isActive, fetchUsers]);

  // Muat versi rilis aplikasi aktif dari database Supabase
  useEffect(() => {
    let isMounted = true;
    async function loadLatestVersion() {
      try {
        const ver = await adminService.getLatestAppVersion();
        if (isMounted && ver?.raw) {
          setLatestAppVersion(ver.raw);
        }
      } catch (err) {
        console.warn('Could not load latest app version:', err);
      }
    }
    loadLatestVersion();
    return () => {
      isMounted = false;
    };
  }, []);

  const effectiveLatestVersion = getEffectiveLatestVersion(
    latestAppVersion,
    users.map((u) => u.last_app_version)
  );

  const handleRowClick = (user: ProfileRow) => {
    setSelectedStudent(user);
    setIsModalOpen(true);
  };

  const handleToggleVerify = async (userId: string, currentStatus: boolean) => {
    setUpdatingId(userId);
    try {
      await adminService.toggleVerification(userId, !currentStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, is_verified: !currentStatus } : u))
      );
      setHighlightedId(userId);
      setTimeout(() => setHighlightedId((prev) => (prev === userId ? null : prev)), 900);
      if (selectedStudent?.id === userId) {
        setSelectedStudent((prev) => (prev ? { ...prev, is_verified: !currentStatus } : null));
      }
      setFeedbackMsg({
        type: 'success',
        text: !currentStatus ? 'Siswa berhasil diverifikasi.' : 'Status verifikasi dicabut.',
      });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal update: ${e?.message || e}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateNis = async (userId: string, newNis: string | null, oldNis?: string | null) => {
    setUpdatingId(userId);
    try {
      await adminService.updateStudentNis(userId, newNis, oldNis);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, nis: newNis } : u))
      );
      if (selectedStudent?.id === userId) {
        setSelectedStudent((prev) => (prev ? { ...prev, nis: newNis } : null));
      }
      setFeedbackMsg({
        type: 'success',
        text: newNis ? `NIS siswa berhasil diperbarui ke ${newNis}.` : 'Tautan NIS siswa berhasil dilepas.',
      });
      setTimeout(() => setFeedbackMsg(null), 3500);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal update NIS: ${e?.message || e}` });
      throw e;
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleMascotAccess = async (userId: string, currentStatus: boolean) => {
    setUpdatingId(userId);
    const nextStatus = !currentStatus;
    try {
      await adminService.toggleMascotAccess(userId, nextStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, can_use_mascot: nextStatus } : u))
      );
      if (selectedStudent?.id === userId) {
        setSelectedStudent((prev) => (prev ? { ...prev, can_use_mascot: nextStatus } : null));
      }
      setFeedbackMsg({
        type: 'success',
        text: nextStatus ? 'Akses maskot berhasil diaktifkan.' : 'Akses maskot dicabut.',
      });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : String(e);
      setFeedbackMsg({ type: 'error', text: `Gagal mengubah akses maskot: ${err}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!pendingSuspendTarget) return;
    const trimmed = suspendReason.trim();
    if (!trimmed) {
      setFeedbackMsg({ type: 'error', text: 'Alasan penangguhan akun wajib diisi.' });
      return;
    }
    const target = pendingSuspendTarget;
    setUpdatingId(target.id);
    try {
      await adminService.suspendUser(target.id, trimmed, suspendDurationHours);
      const untilDate =
        suspendDurationHours && suspendDurationHours > 0
          ? new Date(Date.now() + suspendDurationHours * 3600 * 1000).toISOString()
          : null;

      const updated = {
        is_suspended: true,
        suspended_at: new Date().toISOString(),
        suspended_until: untilDate,
        suspend_reason: trimmed,
      };

      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, ...updated } : u))
      );

      if (selectedStudent?.id === target.id) {
        setSelectedStudent((prev) => (prev ? { ...prev, ...updated } : null));
      }

      setPendingSuspendTarget(null);
      setSuspendReason('');
      setFeedbackMsg({
        type: 'success',
        text: `Akun "${target.full_name || target.username}" berhasil ditangguhkan.`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal menangguhkan akun: ${e?.message || e}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmUnsuspend = async () => {
    if (!pendingUnsuspendTarget) return;
    const target = pendingUnsuspendTarget;
    setUpdatingId(target.id);
    try {
      await adminService.unsuspendUser(target.id);
      const updated = {
        is_suspended: false,
        suspended_at: null,
        suspended_until: null,
        suspend_reason: null,
      };

      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, ...updated } : u))
      );

      if (selectedStudent?.id === target.id) {
        setSelectedStudent((prev) => (prev ? { ...prev, ...updated } : null));
      }

      setPendingUnsuspendTarget(null);
      setFeedbackMsg({
        type: 'success',
        text: `Akun "${target.full_name || target.username}" telah dipulihkan dan aktif kembali.`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal memulihkan akun: ${e?.message || e}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteTarget) return;
    const target = pendingDeleteTarget;
    setUpdatingId(target.id);
    try {
      await adminService.deleteUser(target.id);
      setRemovingId(target.id);
      setTimeout(() => {
        setUsers((prev) => prev.filter((u) => u.id !== target.id));
        setRemovingId((prev) => (prev === target.id ? null : prev));
      }, 220);
      setTotalCount((prev) => Math.max(0, prev - 1));
      if (selectedStudent?.id === target.id) {
        setSelectedStudent(null);
        setIsModalOpen(false);
      }
      setPendingDeleteTarget(null);
      setFeedbackMsg({
        type: 'success',
        text: `Akun "${target.full_name || target.username}" dan seluruh postingannya berhasil dihapus permanen.`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal menghapus akun: ${e?.message || e}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRoleChange = async (user: ProfileRow, newRole: 'user' | 'admin' | 'buyer' | 'seller') => {
    // Pencegahan lockout: jika admin mendowngrade akunnya sendiri
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (currentUser?.id === user.id && newRole !== 'admin') {
      const confirmSelfDemote = window.confirm(
        'PERINGATAN: Anda sedang mengubah role akun Anda sendiri menjadi Siswa/User. Anda akan kehilangan akses dashboard admin setelah ini. Lanjutkan?'
      );
      if (!confirmSelfDemote) return;
    }

    setUpdatingId(user.id);
    try {
      await adminService.updateProfileRole(user.id, newRole);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: newRole } : u))
      );
      if (selectedStudent?.id === user.id) {
        setSelectedStudent((prev) => (prev ? { ...prev, role: newRole } : null));
      }
      setFeedbackMsg({ type: 'success', text: `Role diubah menjadi ${newRole}.` });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal ubah role: ${e?.message || e}` });
    } finally {
      setUpdatingId(null);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  return (
    <>
      {/* 1. Page Header (CoolAdmin Source of Truth) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 [&_h1]:text-[22px] [&_h1]:font-medium [&_h1]:tracking-[-0.02em] [&_h1]:text-fg [&_.subtitle]:text-[13px] [&_.subtitle]:text-fg-muted [&_.subtitle]:mt-0.5">
        <div>
          <h1>Direktori Siswa & Otorisasi</h1>
          <p className="subtitle">
            Kelola data siswa SMKN 8 Semarang, status verifikasi NIS, dan otorisasi hak akses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 flex items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
            onClick={fetchUsers}
            disabled={isLoading}
            aria-label="Refresh data siswa"
          >
            <RefreshCw className={`w-3.5 h-3.5 inline-block shrink-0 ${isLoading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
            onClick={() => setIsBulkImportOpen(true)}
          >
            <FileUp className="w-3.5 h-3.5 inline-block shrink-0" />
            Impor Massal
          </button>
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
            onClick={() => {
              setNewStudentNis('');
              setNewStudentName('');
              setNewStudentGrade('XI');
              setNewStudentMajor('PPLG');
              setNewStudentClassNum('2');
              setIsCustomClass(false);
              setCustomClassText('');
              setIsAddStudentOpen(true);
            }}
          >
            <UserPlus className="w-3.5 h-3.5 inline-block shrink-0" />
            Tambah Siswa (NIS)
          </button>
        </div>
      </div>

      {/* Feedback banner if any */}
      {feedbackMsg && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '6px',
            background: feedbackMsg.type === 'success' ? '#e0f3f1' : '#fce7f3',
            color: feedbackMsg.type === 'success' ? '#11998e' : '#ec4899',
            fontSize: '13px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Circle className="w-3.5 h-3.5 inline-block shrink-0" />
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* 2. Main Data Card with Filter and Table */}
      <section className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg">
        {/* Filter Bar Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-border-soft flex flex-wrap items-center justify-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', width: '260px' }}>
              <input
                type="text"
                className="au-input"
                placeholder="Cari nama, NIS, username..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                style={{
                  width: '100%',
                  height: '36px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  padding: '0 12px 0 34px',
                  fontSize: '13px',
                }}
              />
              <Search className="w-3.5 h-3.5 inline-block shrink-0" style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--fg-subtle)',
                  fontSize: '12px',
                }} />
            </div>

            {/* Filter Per Kelas */}
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(1);
              }}
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value="all">Semua Kelas</option>
              <optgroup label="Per Tingkat">
                {SMKN8_GRADES.map((g) => (
                  <option key={g} value={`grade:${g}`}>
                    Kelas {g}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Per Jurusan">
                {SMKN8_MAJORS.map((m) => (
                  <option key={m} value={m}>
                    Jurusan {m}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Kelas Spesifik">
                {SMKN8_GRADES.flatMap((g) =>
                  SMKN8_MAJORS.flatMap((m) =>
                    SMKN8_CLASS_NUMS.map((num) => {
                      const label = `${g} ${m} ${num}`;
                      return (
                        <option key={label} value={label}>
                          {label}
                        </option>
                      );
                    })
                  )
                )}
              </optgroup>
            </select>

            {/* Filter Verifikasi */}
            <select
              value={verifFilter}
              onChange={(e) => {
                setVerifFilter(e.target.value as any);
                setPage(1);
              }}
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value="all">Semua Verifikasi</option>
              <option value="verified">Terverifikasi</option>
              <option value="unverified">Belum Verifikasi</option>
            </select>

            {/* Filter Status Akun */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setPage(1);
              }}
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value="all">Semua Status Akun</option>
              <option value="active">Akun Normal / Aktif</option>
              <option value="suspended">Ditangguhkan (Suspen)</option>
            </select>

            {/* Urutkan / Kategori Latest Update */}
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'created_at' | 'last_app_version');
                setPage(1);
              }}
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value="created_at">Urutkan: Terbaru Daftar</option>
              <option value="last_app_version">Urutkan: Update Versi App</option>
            </select>

            {/* Jumlah Baris per Halaman */}
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{
                height: '36px',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '0 10px',
                fontSize: '13px',
                color: 'var(--fg-muted)',
                background: 'var(--surface)',
              }}
            >
              <option value={10}>10 / hal</option>
              <option value={25}>25 / hal</option>
              <option value={50}>50 / hal</option>
              <option value={100}>100 / hal</option>
            </select>
          </div>

          <div style={{ fontSize: '12.5px', color: 'var(--fg-muted)' }}>
            Total: <b>{totalCount}</b> siswa terdaftar
          </div>
        </header>

        {/* Data Table (CoolAdmin w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft) */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <Checkbox
                    aria-label="Pilih semua siswa di halaman ini"
                    checked={
                      users.length > 0 && selectedIds.length === users.length
                        ? true
                        : selectedIds.length > 0
                          ? 'mixed'
                          : false
                    }
                    onCheckedChange={(checked) => {
                      setSelectedIds(checked ? users.map((u) => u.id) : []);
                    }}
                  />
                </th>
                <th>Siswa</th>
                <th>Jurusan / Kelas</th>
                <th>
                  <span>Versi App</span>
                  {effectiveLatestVersion && (
                    <span
                      style={{
                        marginLeft: '6px',
                        fontSize: '9.5px',
                        fontWeight: 600,
                        padding: '1px 5px',
                        borderRadius: '3px',
                        background: 'var(--raised)',
                        color: 'var(--fg-muted)',
                        border: '1px solid var(--border)',
                        textTransform: 'none',
                      }}
                      title={`Rilis terbaru aktif: ${effectiveLatestVersion}`}
                    >
                      {effectiveLatestVersion}
                    </span>
                  )}
                </th>
                <th>Status Verifikasi</th>
                <th>Status Akun</th>
                <th className="num">Aksi</th>
              </tr>
            </thead>
            <tbody className={`transition-opacity duration-150 ${isLoading && users.length > 0 ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
              {isLoading && users.length === 0 ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="h-[62px] animate-pulse">
                    <td>
                      <div className="h-4 w-4 rounded bg-raised" />
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-full bg-raised shrink-0" />
                        <div className="space-y-1.5 flex-1">
                          <div className="h-3.5 w-36 rounded bg-raised" />
                          <div className="h-2.5 w-24 rounded bg-raised/70" />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="h-3.5 w-20 rounded bg-raised" />
                    </td>
                    <td>
                      <div className="h-5 w-20 rounded-md bg-raised" />
                    </td>
                    <td>
                      <div className="h-5 w-20 rounded-full bg-raised" />
                    </td>
                    <td>
                      <div className="h-5 w-16 rounded-full bg-raised" />
                    </td>
                    <td className="num">
                      <div className="flex justify-end gap-1.5">
                        <div className="h-7 w-7 rounded-md bg-raised" />
                        <div className="h-7 w-7 rounded-md bg-raised" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-subtle)' }}>
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.id}
                    className={`transition-all duration-300 ${
                      removingId === u.id
                        ? 'opacity-0 scale-[0.98] bg-danger/10'
                        : highlightedId === u.id
                          ? 'bg-success/10'
                          : 'hover:bg-raised/40'
                    }`}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={`Pilih ${u.real_name || u.full_name || 'siswa'}`}
                        checked={selectedIds.includes(u.id)}
                        onCheckedChange={(checked) => {
                          setSelectedIds((prev) =>
                            checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                          );
                        }}
                      />
                    </td>
                    <td>
                      <div className="flex items-center cursor-pointer" onClick={() => handleRowClick(u)}>
                        <UserAvatar
                          avatarUrl={u.avatar_url}
                          name={u.real_name || u.full_name}
                          size={36}
                          role={u.role}
                          style={{ marginRight: '10px' }}
                        />
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--fg)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span>{u.real_name || u.full_name || 'Siswa SMKN 8'}</span>
                            {u.is_verified && (
                              <span title="Akun Terverifikasi" style={{ display: 'inline-flex' }}>
                                <BadgeCheck
                                  size={14}
                                  fill="var(--select-text)"
                                  color="var(--surface)"
                                  className="shrink-0"
                                />
                              </span>
                            )}
                            {u.role === 'admin' && (
                              <Badge tone="accent" variant="soft" size="sm">
                                admin
                              </Badge>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                            @{u.username || 'user'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--fg-muted)', fontSize: '13px' }}>
                      <div style={{ fontWeight: 500 }}>{u.class_group || 'Kelas Siswa'}</div>
                    </td>
                    <td>
                      <AppVersionBadge
                        version={u.last_app_version}
                        latestVersion={effectiveLatestVersion}
                      />
                    </td>
                    <td>
                      {u.is_verified ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5.5px',
                            padding: '3px 9px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: 600,
                            background: 'var(--select-soft)',
                            color: 'var(--select-text)',
                            border: '1px solid var(--select-line)',
                          }}
                        >
                          <BadgeCheck
                            size={14}
                            fill="var(--select-text)"
                            color="var(--surface)"
                            className="shrink-0"
                          />
                          Verified
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: 500,
                            background: 'var(--subtle)',
                            color: 'var(--fg-subtle)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <Circle className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10px' }} />
                          Belum Verif
                        </span>
                      )}
                    </td>
                    <td>
                      {Boolean(u.is_suspended && (!u.suspended_until || new Date(u.suspended_until) > new Date())) ? (
                        <div
                          style={{
                            display: 'inline-flex',
                            flexDirection: 'column',
                            gap: '2px',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              background: 'var(--danger-soft)',
                              color: 'var(--danger-text)',
                            }}
                            title={u.suspend_reason || 'Akun ditangguhkan'}
                          >
                            <Lock className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10px' }} />
                            Ditangguhkan
                          </span>
                          <span
                            style={{
                              fontSize: '10.5px',
                              color: 'var(--fg-subtle)',
                              maxWidth: '120px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {u.suspended_until
                              ? new Date(u.suspended_until).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                })
                              : 'Permanen'}
                          </span>
                        </div>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '2px 8px',
                            borderRadius: '12px',
                            fontSize: '11.5px',
                            fontWeight: 500,
                            background: 'var(--success-soft)',
                            color: 'var(--success-text)',
                          }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10px' }} />
                          Aktif
                        </span>
                      )}
                    </td>
                    <td className="num">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant={u.is_verified ? 'ghost' : 'secondary'}
                          size="xs"
                          disabled={updatingId === u.id}
                          onClick={() =>
                            setPendingVerifyTarget({
                              user: u,
                              newStatus: !u.is_verified,
                            })
                          }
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
                                  handleRowClick(u);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-fg hover:bg-raised transition-colors cursor-pointer text-left"
                              >
                                <Eye className="w-3.5 h-3.5 text-fg-muted" />
                                <span>Lihat Detail Siswa</span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === u.id || u.role === 'admin'}
                                onClick={() => {
                                  close();
                                  if (
                                    Boolean(
                                      u.is_suspended &&
                                        (!u.suspended_until ||
                                          new Date(u.suspended_until) > new Date())
                                    )
                                  ) {
                                    setPendingUnsuspendTarget(u);
                                  } else {
                                    setPendingSuspendTarget(u);
                                  }
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-warning-text hover:bg-warning-soft transition-colors cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>
                                  {Boolean(
                                    u.is_suspended &&
                                      (!u.suspended_until ||
                                        new Date(u.suspended_until) > new Date())
                                  )
                                    ? 'Pulihkan Akun'
                                    : 'Suspend Akun'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === u.id || u.role === 'admin'}
                                onClick={() => {
                                  close();
                                  setPendingDeleteTarget(u);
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
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Floating Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-full bg-surface px-4 py-2.5 shadow-[var(--shadow-overlay)] border border-border animate-in fade-in slide-in-from-bottom-4 duration-200">
            <span className="text-[13px] font-medium text-fg tabular-nums">
              {selectedIds.length} siswa dipilih
            </span>
            <Button
              type="button"
              variant="primary"
              size="xs"
              loading={isBulkVerifying}
              onClick={async () => {
                setIsBulkVerifying(true);
                try {
                  await Promise.all(
                    selectedIds.map((id) => adminService.toggleVerification(id, true))
                  );
                  setFeedbackMsg({
                    type: 'success',
                    text: `${selectedIds.length} siswa berhasil diverifikasi.`,
                  });
                  setSelectedIds([]);
                  await fetchUsers();
                } catch (err) {
                  console.error('Bulk verify failed:', err);
                  setFeedbackMsg({
                    type: 'error',
                    text: 'Sebagian akun gagal diverifikasi.',
                  });
                } finally {
                  setIsBulkVerifying(false);
                }
              }}
              leadingIcon={<UserCheck className="w-3.5 h-3.5" />}
            >
              Verifikasi Semua
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setSelectedIds([])}
              leadingIcon={<X className="w-3.5 h-3.5" />}
            >
              Batal
            </Button>
          </div>
        )}

        {/* Pagination Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: '16px',
            marginTop: '8px',
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: '12.5px', color: 'var(--fg-subtle)' }}>
            Halaman {page} dari {totalPages}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}
            >
              <ChevronLeft className="w-3.5 h-3.5 inline-block shrink-0" />
              Sebelumnya
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}
            >
              Selanjutnya
              <ChevronRight className="w-3.5 h-3.5 inline-block shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* User Detail Modal */}
      <UserDetailModal
        user={selectedStudent}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onToggleVerify={async (_userId, currentStatus) => {
          if (selectedStudent) {
            setPendingVerifyTarget({
              user: selectedStudent,
              newStatus: !currentStatus,
            });
          }
        }}
        onToggleMascotAccess={handleToggleMascotAccess}
        onChangeRole={handleRoleChange}
        onRequestSuspend={(user) => {
          setPendingSuspendTarget(user);
        }}
        onRequestUnsuspend={(user) => {
          setPendingUnsuspendTarget(user);
        }}
        onRequestDelete={(user) => {
          setPendingDeleteTarget(user);
        }}
        onUpdateNis={handleUpdateNis}
        isUpdating={updatingId === selectedStudent?.id}
        latestVersion={effectiveLatestVersion}
      />

      {/* Modal Popup Konfirmasi Verifikasi Siswa (Mencegah Miss-Click) */}
      <AdminModalPortal
        isOpen={!!pendingVerifyTarget}
        onClose={() => setPendingVerifyTarget(null)}
      >
        {pendingVerifyTarget && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '10px',
              padding: '24px',
              maxWidth: '460px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  background: pendingVerifyTarget.newStatus ? 'var(--select-soft)' : 'var(--danger-soft)',
                  color: pendingVerifyTarget.newStatus ? 'var(--select-text)' : 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
                  {pendingVerifyTarget.newStatus
                    ? 'Verifikasi Akun Siswa'
                    : 'Cabut Verifikasi Akun'}
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Konfirmasi aksi otoritas admin
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--fg-muted)', lineHeight: 1.5, margin: '0 0 16px' }}>
              Apakah Anda yakin ingin{' '}
              <b>
                {pendingVerifyTarget.newStatus
                  ? 'memberikan lencana verified biru ke'
                  : 'mencabut lencana verified biru dari'}
              </b>{' '}
              akun siswa <b>"{pendingVerifyTarget.user.full_name || 'Siswa'}"</b> (
              <i>@{pendingVerifyTarget.user.username || 'username'}</i>)?
            </p>

            <div
              style={{
                background: 'var(--select-soft)',
                border: '1px solid var(--select-line)',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '12px',
                color: 'var(--select-text)',
                marginBottom: '20px',
              }}
            >
              <Info className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginRight: '6px', color: 'var(--select-text)' }} />
              {pendingVerifyTarget.newStatus
                ? 'Akun terverifikasi akan mendapatkan lencana verified biru resmi dan diizinkan bertransaksi penuh di marketplace.'
                : 'Pencabutan status akan menurunkan kepercayaan akun dan menghapus lencana verified biru di seluruh aplikasi.'}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setPendingVerifyTarget(null)}
                disabled={updatingId === pendingVerifyTarget.user.id}
                style={{ height: '36px', padding: '0 16px', fontSize: '13px' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                disabled={updatingId === pendingVerifyTarget.user.id}
                onClick={async () => {
                  const target = pendingVerifyTarget;
                  await handleToggleVerify(target.user.id, !target.newStatus);
                  setPendingVerifyTarget(null);
                }}
                style={{
                  height: '36px',
                  padding: '0 16px',
                  fontSize: '13px',
                  background: pendingVerifyTarget.newStatus ? 'var(--select-text)' : 'var(--danger-text)',
                  color: 'var(--surface)',
                  border: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {updatingId === pendingVerifyTarget.user.id && (
                  <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" />
                )}
                {pendingVerifyTarget.newStatus ? 'Ya, Verifikasi' : 'Ya, Cabut Verifikasi'}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>

      {/* Modal Popup Suspend / Penangguhan Akun Siswa */}
      <AdminModalPortal
        isOpen={!!pendingSuspendTarget}
        onClose={() => {
          if (!updatingId) {
            setPendingSuspendTarget(null);
            setSuspendReason('');
          }
        }}
      >
        {pendingSuspendTarget && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '500px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            {/* Header Modal */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  background: 'var(--danger-soft)',
                  color: 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  flexShrink: 0,
                }}
              >
                <UserX className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--danger-text)' }}>
                  Tangguhkan Akun Siswa
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Penegakan aturan komunitas SMKN 8 Semarang
                </span>
              </div>
            </div>

            {/* Target Profile Snippet */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 14px',
                background: 'var(--subtle)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                marginBottom: '16px',
              }}
            >
              <UserAvatar
                avatarUrl={pendingSuspendTarget.avatar_url}
                name={pendingSuspendTarget.full_name}
                size={38}
                role={pendingSuspendTarget.role}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--fg)' }}>
                  {pendingSuspendTarget.full_name || 'Siswa SMKN 8'}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--fg-muted)' }}>
                  @{pendingSuspendTarget.username || 'user'} • {pendingSuspendTarget.class_group || 'Umum'}
                </div>
              </div>
            </div>

            {/* Durasi Penangguhan */}
            <div style={{ marginBottom: '14px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--fg)',
                  marginBottom: '6px',
                }}
              >
                Durasi Penangguhan
              </label>
              <select
                value={suspendDurationHours === null ? 'perm' : suspendDurationHours}
                onChange={(e) => {
                  const val = e.target.value;
                  setSuspendDurationHours(val === 'perm' ? null : Number(val));
                }}
                disabled={!!updatingId}
                style={{
                  width: '100%',
                  height: '38px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  padding: '0 10px',
                  fontSize: '13px',
                  color: 'var(--fg)',
                  background: 'var(--surface)',
                }}
              >
                <option value={24}>1 Hari (24 Jam)</option>
                <option value={72}>3 Hari (72 Jam) — Standar</option>
                <option value={168}>7 Hari (1 Minggu)</option>
                <option value={720}>30 Hari (1 Bulan)</option>
                <option value="perm">Permanen (Selamanya / Tanpa Batas)</option>
              </select>
            </div>

            {/* Input Alasan Suspend */}
            <div style={{ marginBottom: '16px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--fg)',
                  marginBottom: '6px',
                }}
              >
                Alasan Penangguhan <span style={{ color: 'var(--danger-text)' }}>*</span>
              </label>
              <textarea
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Contoh: Mengunggah postingan terlarang, transaksi fiktif, atau kata-kata kasar di feed."
                disabled={!!updatingId}
                style={{
                  width: '100%',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  padding: '8px 12px',
                  fontSize: '12.5px',
                  lineHeight: 1.45,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Warning Box */}
            <div
              style={{
                background: '#fff1f2',
                border: '1px solid #fecdd3',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '11.5px',
                color: 'var(--danger-text)',
                lineHeight: 1.4,
                marginBottom: '20px',
                display: 'flex',
                gap: '8px',
              }}
            >
              <Shield className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginTop: '2px', flexShrink: 0 }} />
              <span>
                Akun yang ditangguhkan akan langsung diblokir secara instan dari aplikasi mobile dan web. Pengguna tidak akan dapat memposting produk, berkomentar, menyukai postingan, atau mengirim pesan.
              </span>
            </div>

            {/* Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => {
                  setPendingSuspendTarget(null);
                  setSuspendReason('');
                }}
                disabled={!!updatingId}
                style={{ height: '36px', padding: '0 16px', fontSize: '13px' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                disabled={!!updatingId || !suspendReason.trim()}
                onClick={handleConfirmSuspend}
                style={{
                  height: '36px',
                  padding: '0 18px',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: 'var(--danger-text)',
                  color: 'var(--surface)',
                  border: 0,
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: updatingId || !suspendReason.trim() ? 'not-allowed' : 'pointer',
                  opacity: updatingId || !suspendReason.trim() ? 0.6 : 1,
                  boxShadow: '0 2px 6px rgba(220, 38, 38, 0.35)',
                }}
              >
                {updatingId === pendingSuspendTarget.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5 inline-block shrink-0" />
                    Tangguhkan Akun Sekarang
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>

      {/* Modal Popup Konfirmasi Pulihkan (Unsuspend) Akun Siswa */}
      <AdminModalPortal
        isOpen={!!pendingUnsuspendTarget}
        onClose={() => {
          if (!updatingId) setPendingUnsuspendTarget(null);
        }}
      >
        {pendingUnsuspendTarget && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '460px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  background: 'var(--success-soft)',
                  color: 'var(--success-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  flexShrink: 0,
                }}
              >
                <LockOpen className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--success-text)' }}>
                  Pulihkan Akun Siswa
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Buka blokir dan normalkan kembali hak akses
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--fg-muted)', lineHeight: 1.5, margin: '0 0 14px' }}>
              Apakah Anda yakin ingin memulihkan dan mengaktifkan kembali akun siswa{' '}
              <b>"{pendingUnsuspendTarget.full_name || 'Siswa'}"</b> (
              <i>@{pendingUnsuspendTarget.username || 'user'}</i>)?
            </p>

            {pendingUnsuspendTarget.suspend_reason && (
              <div
                style={{
                  background: 'var(--danger-soft)',
                  border: '1px solid var(--danger-soft)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  fontSize: '12px',
                  color: 'var(--danger-text)',
                  marginBottom: '16px',
                }}
              >
                <b>Alasan penangguhan sebelumnya:</b> {pendingUnsuspendTarget.suspend_reason}
              </div>
            )}

            <div
              style={{
                background: 'var(--success-soft)',
                border: '1px solid var(--success-soft)',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '12px',
                color: 'var(--success-text)',
                marginBottom: '20px',
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginRight: '6px', color: 'var(--success-text)' }} />
              Setelah dipulihkan, siswa dapat langsung login dan menggunakan seluruh fitur aplikasi seperti biasa.
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setPendingUnsuspendTarget(null)}
                disabled={!!updatingId}
                style={{ height: '36px', padding: '0 16px', fontSize: '13px' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                disabled={!!updatingId}
                onClick={handleConfirmUnsuspend}
                style={{
                  height: '36px',
                  padding: '0 18px',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: 'var(--success-text)',
                  color: 'var(--surface)',
                  border: 0,
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: updatingId ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 6px rgba(22, 163, 74, 0.35)',
                }}
              >
                {updatingId === pendingUnsuspendTarget.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 inline-block shrink-0" />
                    Ya, Pulihkan Akun
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>

      {/* Modal Popup Konfirmasi Hapus Akun Permanen (Anti-Miss Click) */}
      <AdminModalPortal
        isOpen={!!pendingDeleteTarget}
        onClose={() => {
          if (!updatingId) setPendingDeleteTarget(null);
        }}
      >
        {pendingDeleteTarget && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '490px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            {/* Header Modal */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'var(--danger-soft)',
                  color: 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                  flexShrink: 0,
                }}
              >
                <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--danger-text)' }}>
                  Hapus Akun Pengguna Secara Permanen
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Tindakan destruktif ini tidak dapat dibatalkan
                </span>
              </div>
            </div>

            {/* Target Profile Snippet */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 14px',
                background: 'var(--subtle)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                marginBottom: '16px',
              }}
            >
              <UserAvatar
                avatarUrl={pendingDeleteTarget.avatar_url}
                name={pendingDeleteTarget.full_name}
                size={40}
                role={pendingDeleteTarget.role}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--fg)' }}>
                  {pendingDeleteTarget.full_name || 'Pengguna'}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--fg-muted)' }}>
                  @{pendingDeleteTarget.username || 'user'} • {pendingDeleteTarget.class_group || 'Umum'}
                  {pendingDeleteTarget.nis ? ` • NIS: ${pendingDeleteTarget.nis}` : ''}
                </div>
              </div>
            </div>

            {/* Penjelasan Dampak Penghapusan Akun */}
            <div
              style={{
                background: '#fff1f2',
                border: '1px solid #fecdd3',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '18px',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '12.5px', color: 'var(--danger-text)', marginBottom: '8px' }}>
                <AlertTriangle className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginRight: '6px' }} />
                Konsekuensi penghapusan akun:
              </div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  fontSize: '12px',
                  color: 'var(--danger-text)',
                  lineHeight: 1.55,
                }}
              >
                <li>
                  <b>Semua postingan pasar & utas sosial</b> milik pengguna ini akan dihapus permanen.
                </li>
                <li>
                  <b>Username (@{pendingDeleteTarget.username})</b> dan <b>nomor NIS</b> akan dibebaskan kembali sehingga pengguna lain dapat mendaftar dengan identitas tersebut.
                </li>
                <li>
                  Semua interaksi sosial (pesanan COD, pesan obrolan, suka, dan komentar) akan dibersihkan.
                </li>
              </ul>
            </div>

            {/* Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setPendingDeleteTarget(null)}
                disabled={!!updatingId}
                style={{ height: '36px', padding: '0 16px', fontSize: '13px' }}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                disabled={!!updatingId}
                onClick={handleConfirmDelete}
                style={{
                  height: '36px',
                  padding: '0 18px',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: 'var(--danger-text)',
                  color: 'var(--surface)',
                  border: 0,
                  borderRadius: '6px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: updatingId ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 6px rgba(220, 38, 38, 0.35)',
                }}
              >
                {updatingId === pendingDeleteTarget.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" />
                    Menghapus Akun...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                    Ya, Hapus Akun Permanen
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>

      {/* MODAL TAMBAH SISWA BARU (NIS) */}
      <AdminModalPortal
        isOpen={isAddStudentOpen}
        onClose={() => {
          if (!isSubmittingStudent) setIsAddStudentOpen(false);
        }}
      >
        <div
          style={{
            background: 'var(--surface)',
            borderRadius: '14px',
            padding: '24px',
            maxWidth: '480px',
            width: '100%',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          }}
        >
          {/* Header Modal */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'var(--select-soft)',
                color: 'var(--select-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '19px',
                flexShrink: 0,
              }}
            >
              <UserPlus className="w-3.5 h-3.5 inline-block shrink-0" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--fg)' }}>
                Tambah Siswa Baru
              </h3>
              <span style={{ fontSize: '12.5px', color: 'var(--fg-muted)' }}>
                Daftarkan NIS agar siswa dapat membuat akun di aplikasi
              </span>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const finalClass = isCustomClass
                ? customClassText.trim()
                : `${newStudentGrade} ${newStudentMajor} ${newStudentClassNum}`.trim();

              if (!newStudentNis.trim() || !newStudentName.trim() || !finalClass) {
                setFeedbackMsg({ type: 'error', text: 'Semua kolom wajib diisi.' });
                return;
              }

              setIsSubmittingStudent(true);
              try {
                await adminService.addStudent({
                  nis: newStudentNis.trim(),
                  full_name: newStudentName.trim(),
                  class_group: finalClass,
                });
                setFeedbackMsg({
                  type: 'success',
                  text: `NIS ${newStudentNis} (${newStudentName} - ${finalClass}) berhasil didaftarkan. Siswa kini bisa mendaftar di aplikasi.`,
                });
                setIsAddStudentOpen(false);
                setNewStudentNis('');
                setNewStudentName('');
                setTimeout(() => setFeedbackMsg(null), 5000);
              } catch (err: any) {
                setFeedbackMsg({ type: 'error', text: err?.message || 'Gagal menambahkan data siswa.' });
              } finally {
                setIsSubmittingStudent(false);
              }
            }}
          >
            {/* NIS Input */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--fg)', marginBottom: '6px' }}>
                Nomor Induk Siswa (NIS)
              </label>
              <input
                type="text"
                className="au-input"
                placeholder="Contoh: 11816"
                value={newStudentNis}
                onChange={(e) => setNewStudentNis(e.target.value)}
                disabled={isSubmittingStudent}
                required
                style={{
                  width: '100%',
                  height: '40px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  padding: '0 14px',
                  fontSize: '13.5px',
                  fontFamily: 'inherit',
                  color: 'var(--fg)',
                  background: 'var(--surface)',
                }}
              />
            </div>

            {/* Nama Lengkap Input */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--fg)', marginBottom: '6px' }}>
                Nama Lengkap Siswa
              </label>
              <input
                type="text"
                className="au-input"
                placeholder="Contoh: Raditya Rayhan Yogiswara"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                disabled={isSubmittingStudent}
                required
                style={{
                  width: '100%',
                  height: '40px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  padding: '0 14px',
                  fontSize: '13.5px',
                  fontFamily: 'inherit',
                  color: 'var(--fg)',
                  background: 'var(--surface)',
                }}
              />
            </div>

            {/* Kelas & Jurusan Selection */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--fg)', margin: 0 }}>
                  Kelas & Jurusan
                </label>
                <button
                  type="button"
                  onClick={() => setIsCustomClass(!isCustomClass)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--select-text)',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isCustomClass ? 'Gunakan Pilihan Jurusan' : '+ Ketik Kustom'}
                </button>
              </div>

              {isCustomClass ? (
                <input
                  type="text"
                  className="au-input"
                  placeholder="Ketik kelas kustom (misal: XII Animasi 1)"
                  value={customClassText}
                  onChange={(e) => setCustomClassText(e.target.value)}
                  disabled={isSubmittingStudent}
                  required
                  style={{
                    width: '100%',
                    height: '40px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    padding: '0 14px',
                    fontSize: '13.5px',
                    fontFamily: 'inherit',
                  }}
                />
              ) : (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: '85px 1fr 75px', gap: '8px' }}>
                    {/* Tingkat */}
                    <select
                      value={newStudentGrade}
                      onChange={(e) => setNewStudentGrade(e.target.value as any)}
                      disabled={isSubmittingStudent}
                      style={{
                        height: '40px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        padding: '0 10px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--fg)',
                        background: 'var(--surface)',
                      }}
                    >
                      {SMKN8_GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    {/* Jurusan Combobox: PPLG, TJKT, DKV, PS, LK */}
                    <select
                      value={newStudentMajor}
                      onChange={(e) => setNewStudentMajor(e.target.value)}
                      disabled={isSubmittingStudent}
                      style={{
                        height: '40px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        padding: '0 12px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--select-text)',
                        background: 'var(--subtle)',
                      }}
                    >
                      {SMKN8_MAJORS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    {/* Nomor Rombel */}
                    <select
                      value={newStudentClassNum}
                      onChange={(e) => setNewStudentClassNum(e.target.value)}
                      disabled={isSubmittingStudent}
                      style={{
                        height: '40px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        padding: '0 10px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--fg)',
                        background: 'var(--surface)',
                      }}
                    >
                      {SMKN8_CLASS_NUMS.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--fg-muted)' }}>
                    <span>Format kelas:</span>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '5px',
                        background: 'var(--select-soft)',
                        color: 'var(--select-text)',
                        fontWeight: 700,
                        fontSize: '12px',
                        border: '1px solid var(--select-soft)',
                      }}
                    >
                      {newStudentGrade} {newStudentMajor} {newStudentClassNum}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setIsAddStudentOpen(false)}
                disabled={isSubmittingStudent}
                style={{ height: '38px', padding: '0 16px', borderRadius: '8px' }}
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
                disabled={isSubmittingStudent}
                style={{ height: '38px', padding: '0 18px', borderRadius: '8px' }}
              >
                {isSubmittingStudent ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" /> Mendaftarkan...
                  </>
                ) : (
                  'Daftarkan Siswa'
                )}
              </button>
            </div>
          </form>
        </div>
      </AdminModalPortal>

      {/* MODAL IMPOR MASSAL SISWA */}
      <AdminModalPortal
        isOpen={isBulkImportOpen}
        onClose={() => {
          if (!isSubmittingBulk) setIsBulkImportOpen(false);
        }}
      >
        <div
          style={{
            background: 'var(--surface)',
            borderRadius: '12px',
            padding: '24px',
            maxWidth: '560px',
            width: '100%',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          }}
        >
          {/* Header Modal */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                background: 'var(--select-soft)',
                color: 'var(--select-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                flexShrink: 0,
              }}
            >
              <FileUp className="w-3.5 h-3.5 inline-block shrink-0" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
                Impor Massal NIS Siswa ke Buku Induk
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                Masukkan data siswa sekelas sekaligus (format CSV / baris teks)
              </span>
            </div>
          </div>

          <p style={{ fontSize: '12.5px', color: 'var(--fg-muted)', marginBottom: '10px' }}>
            Tempel data siswa dengan format:{' '}
            <code style={{ background: 'var(--raised)', padding: '2px 5px', borderRadius: '4px', color: 'var(--fg)' }}>
              NIS, Nama Lengkap, Kelas
            </code>
          </p>

          <div style={{ marginBottom: '16px' }}>
            <textarea
              rows={7}
              placeholder={`11816, AIDA DWI RIANA PUTRI, XI PPLG 2\n11817, ALAIS LUTFI NAFISAH, XI PPLG 2\n11818, ALFIAN DZAKY RAMADHAN, XI PPLG 2`}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              disabled={isSubmittingBulk}
              style={{
                width: '100%',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                padding: '10px 12px',
                fontSize: '12.5px',
                fontFamily: 'SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
              onClick={() => setIsBulkImportOpen(false)}
              disabled={isSubmittingBulk}
            >
              Batal
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
              disabled={isSubmittingBulk || !bulkText.trim()}
              onClick={async () => {
                if (!bulkText.trim()) return;
                const lines = bulkText.split('\n');
                const rows: Array<{ nis: string; full_name: string; class_group: string }> = [];

                for (const rawLine of lines) {
                  const line = rawLine.trim();
                  if (!line || line.startsWith('#') || line.toLowerCase().startsWith('nis')) continue;
                  let parts: string[] = [];
                  if (line.includes('\t')) parts = line.split('\t');
                  else if (line.includes(',')) parts = line.split(',');
                  else if (line.includes(';')) parts = line.split(';');

                  if (parts.length >= 3) {
                    const nis = parts[0].trim();
                    const full_name = parts[1].trim();
                    const class_group = parts[2].trim();
                    if (nis && full_name && class_group) {
                      rows.push({ nis, full_name, class_group });
                    }
                  }
                }

                if (rows.length === 0) {
                  setFeedbackMsg({
                    type: 'error',
                    text: 'Tidak ada baris data valid yang terdeteksi. Pastikan format: NIS, Nama Lengkap, Kelas',
                  });
                  return;
                }

                setIsSubmittingBulk(true);
                try {
                  const res = await adminService.batchAddStudents(rows);
                  setFeedbackMsg({
                    type: 'success',
                    text: `Berhasil mengimpor ${res.inserted} siswa ke buku induk.`,
                  });
                  setIsBulkImportOpen(false);
                  setBulkText('');
                  setTimeout(() => setFeedbackMsg(null), 5000);
                } catch (err: any) {
                  setFeedbackMsg({ type: 'error', text: err?.message || 'Gagal mengimpor siswa.' });
                } finally {
                  setIsSubmittingBulk(false);
                }
              }}
            >
              {isSubmittingBulk ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" /> Mengimpor...
                </>
              ) : (
                'Mulai Impor Siswa'
              )}
            </button>
          </div>
        </div>
      </AdminModalPortal>
    </>
  );
}
