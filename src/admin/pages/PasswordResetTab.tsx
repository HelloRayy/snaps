import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Info,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { supabase } from '../../services/api/supabase';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CopyButton,
  EmptyState,
  Input,
  Modal,
  Popover,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Textarea,
} from '../components/uistacks';

interface PasswordResetRequest {
  id: string;
  nis: string;
  full_name: string;
  class_group: string;
  notes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  device_fcm_token: string | null;
  device_name: string | null;
  temp_password: string | null;
  admin_note: string | null;
  created_at: string;
  isKnownDevice?: boolean;
  knownTokenPreview?: string | null;
}

interface PasswordResetTabProps {
  isActive?: boolean;
  onPendingCountChange?: (count: number) => void;
}

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

function formatRequestTime(iso: string) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PasswordResetTab({
  isActive = true,
  onPendingCountChange,
}: PasswordResetTabProps) {
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    req: PasswordResetRequest;
    action: 'approve' | 'reject';
    note: string;
  } | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from('password_reset_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const rows = data as PasswordResetRequest[];
        const nisList = [...new Set(rows.map((r) => r.nis).filter(Boolean))];
        const knownTokensByNis: Record<string, Set<string>> = {};

        if (nisList.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, nis')
            .in('nis', nisList);

          if (profiles && profiles.length > 0) {
            const userIds = profiles.map((p: { id: string }) => p.id);
            const { data: tokens } = await (supabase as any)
              .from('user_fcm_tokens')
              .select('user_id, fcm_token')
              .in('user_id', userIds);

            const nisByUserId: Record<string, string> = {};
            for (const p of profiles as { id: string; nis: string }[]) {
              nisByUserId[p.id] = p.nis;
            }
            for (const t of (tokens || []) as { user_id: string; fcm_token: string }[]) {
              const nis = nisByUserId[t.user_id];
              if (nis) {
                knownTokensByNis[nis] ??= new Set<string>();
                knownTokensByNis[nis].add(t.fcm_token);
              }
            }
          }
        }

        setRequests(
          rows.map((r) => {
            const knownSet = knownTokensByNis[r.nis];
            const firstKnown = knownSet ? Array.from(knownSet)[0] : null;
            return {
              ...r,
              isKnownDevice: Boolean(r.device_fcm_token && knownSet?.has(r.device_fcm_token)),
              knownTokenPreview: firstKnown ? `${firstKnown.slice(0, 12)}...` : null,
            };
          })
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActive) loadRequests();
  }, [isActive, loadRequests]);

  useEffect(() => {
    const channel = supabase
      .channel('admin_password_reset_requests')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'password_reset_requests' },
        () => {
          loadRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadRequests]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === 'pending') pending++;
      else if (r.status === 'approved') approved++;
      else if (r.status === 'rejected') rejected++;
    }
    return { pending, approved, rejected };
  }, [requests]);

  useEffect(() => {
    onPendingCountChange?.(counts.pending);
  }, [counts.pending, onPendingCountChange]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.full_name?.toLowerCase().includes(q) ||
        r.nis?.toLowerCase().includes(q) ||
        r.class_group?.toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q)
      );
    });
  }, [requests, filter, search]);

  const handleAction = async (
    requestId: string,
    action: 'approve' | 'reject',
    adminNote?: string
  ) => {
    setProcessingId(requestId);
    setMessage(null);
    const { data, error } = await supabase.functions.invoke('admin-reset-password', {
      body: { requestId, action, adminNote },
    });

    if (error || data?.error) {
      setMessage({ text: `Gagal: ${error?.message || data?.error}`, isError: true });
    } else {
      setMessage({
        text:
          action === 'approve'
            ? `Permintaan disetujui. Sandi sementara: ${data.tempPassword}`
            : 'Permintaan reset sandi ditolak.',
      });
      await loadRequests();
    }
    setProcessingId(null);
  };

  const isInitialLoading = loading && requests.length === 0;
  const isRefetching = loading && requests.length > 0;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-medium tracking-[-0.02em] text-fg">
            Antrean Reset Kata Sandi
          </h1>
          <p className="text-[13px] text-fg-muted mt-0.5">
            Verifikasi NIS, nama siswa, dan perangkat sebelum menyetujui pemulihan kata sandi.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={loadRequests}
          leadingIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
        >
          Segarkan
        </Button>
      </div>

      {/* Clickable KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setFilter(filter === 'pending' ? 'all' : 'pending')}
          className={`text-left rounded-[16px] bg-surface border p-4 transition-colors cursor-pointer ${
            filter === 'pending'
              ? 'border-warning/60 ring-1 ring-warning/30'
              : 'border-border-soft hover:border-border'
          }`}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-fg-muted">
            <span>Menunggu Verifikasi</span>
            <Clock className="w-3.5 h-3.5 text-warning-text" />
          </div>
          <div className="text-[24px] font-semibold text-warning-text tabular-nums mt-1">
            {counts.pending}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'approved' ? 'all' : 'approved')}
          className={`text-left rounded-[16px] bg-surface border p-4 transition-colors cursor-pointer ${
            filter === 'approved'
              ? 'border-success/60 ring-1 ring-success/30'
              : 'border-border-soft hover:border-border'
          }`}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-fg-muted">
            <span>Disetujui</span>
            <ShieldCheck className="w-3.5 h-3.5 text-success-text" />
          </div>
          <div className="text-[24px] font-semibold text-success-text tabular-nums mt-1">
            {counts.approved}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter(filter === 'rejected' ? 'all' : 'rejected')}
          className={`text-left rounded-[16px] bg-surface border p-4 transition-colors cursor-pointer ${
            filter === 'rejected'
              ? 'border-danger/60 ring-1 ring-danger/30'
              : 'border-border-soft hover:border-border'
          }`}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-fg-muted">
            <span>Ditolak</span>
            <ShieldAlert className="w-3.5 h-3.5 text-danger-text" />
          </div>
          <div className="text-[24px] font-semibold text-danger-text tabular-nums mt-1">
            {counts.rejected}
          </div>
        </button>
      </div>

      {/* Feedback Banner */}
      {message && (
        <AlertBanner
          variant={message.isError ? 'danger' : 'success'}
          title={message.text}
          dismissible
          onOpenChange={(open) => {
            if (!open) setMessage(null);
          }}
        />
      )}

      {/* Main Queue Card */}
      <Card padding="md" className="space-y-4">
        {/* Filter Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-soft">
          <Tabs
            variant="pill"
            value={filter}
            onValueChange={(val) => setFilter(val as StatusFilter)}
            items={[
              { value: 'all', label: `Semua (${requests.length})` },
              { value: 'pending', label: `Menunggu (${counts.pending})` },
              { value: 'approved', label: `Disetujui (${counts.approved})` },
              { value: 'rejected', label: `Ditolak (${counts.rejected})` },
            ]}
          />

          <div className="w-full sm:w-[250px]">
            <Input
              size="sm"
              placeholder="Cari nama, NIS, kelas..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leadingIcon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
        </div>

        {/* Table */}
        <div
          className={`transition-opacity duration-150 ${
            isRefetching ? 'opacity-50 pointer-events-none' : 'opacity-100'
          }`}
        >
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Siswa & NIS</TableHeaderCell>
                <TableHeaderCell>Perangkat</TableHeaderCell>
                <TableHeaderCell>Catatan & Waktu</TableHeaderCell>
                <TableHeaderCell>Status & Sandi</TableHeaderCell>
                <TableHeaderCell align="right">Aksi</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isInitialLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`pr-skel-${i}`}>
                    <TableCell>
                      <div className="space-y-1.5">
                        <Skeleton shape="line" width="70%" height={12} delay={i * 0.05} />
                        <Skeleton shape="line" width="45%" height={10} delay={i * 0.05} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton shape="block" width={118} height={22} radius={999} delay={i * 0.05} />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <Skeleton shape="line" width="80%" height={11} delay={i * 0.05} />
                        <Skeleton shape="line" width="40%" height={10} delay={i * 0.05} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton shape="block" width={84} height={22} radius={999} delay={i * 0.05} />
                    </TableCell>
                    <TableCell align="right">
                      <div className="inline-flex gap-1.5">
                        <Skeleton shape="block" width={68} height={28} radius={8} delay={i * 0.05} />
                        <Skeleton shape="block" width={58} height={28} radius={8} delay={i * 0.05} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredRequests.length === 0 ? (
                <TableRow>
                  <td colSpan={5} className="py-10">
                    <EmptyState
                      title="Tidak ada permintaan reset sandi"
                      description="Antrean untuk filter atau pencarian saat ini kosong."
                    />
                  </td>
                </TableRow>
              ) : (
                filteredRequests.map((req) => (
                  <TableRow key={req.id} className="hover:bg-raised/40 transition-colors">
                    {/* Siswa & NIS */}
                    <TableCell>
                      <div className="min-w-0">
                        <div className="font-semibold text-fg truncate">{req.full_name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-fg-muted">
                          <span className="font-mono tabular-nums">{req.nis}</span>
                          <span>·</span>
                          <span className="truncate">{req.class_group}</span>
                          <CopyButton value={req.nis} size="sm" />
                        </div>
                      </div>
                    </TableCell>

                    {/* Perangkat */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          tone={req.isKnownDevice ? 'success' : 'warning'}
                          size="sm"
                          icon={
                            req.isKnownDevice ? undefined : (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )
                          }
                        >
                          {req.isKnownDevice ? 'Perangkat Dikenal' : 'Perangkat Berbeda'}
                        </Badge>
                        <Popover
                          trigger={
                            <button
                              type="button"
                              aria-label="Detail perangkat"
                              className="inline-flex items-center justify-center w-6 h-6 rounded-md text-fg-subtle hover:text-fg hover:bg-raised transition-colors cursor-pointer"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          }
                        >
                          <div className="w-60 p-2 space-y-2 text-[12px]">
                            <div className="flex items-center gap-1.5 font-medium text-fg pb-1.5 border-b border-border-soft">
                              <Smartphone className="w-3.5 h-3.5 text-fg-muted" />
                              Detail Perangkat
                            </div>
                            <div className="space-y-1 text-fg-muted">
                              <div>
                                <span className="text-fg-subtle">Device Awal: </span>
                                <span className="font-mono text-fg">
                                  {req.knownTokenPreview || 'Belum ada riwayat'}
                                </span>
                              </div>
                              <div>
                                <span className="text-fg-subtle">Device Pengaju: </span>
                                <span className="text-fg break-all">
                                  {req.device_name ||
                                    (req.device_fcm_token
                                      ? `${req.device_fcm_token.slice(0, 14)}...`
                                      : 'Tidak tersedia')}
                                </span>
                              </div>
                            </div>
                          </div>
                        </Popover>
                      </div>
                    </TableCell>

                    {/* Catatan & Waktu */}
                    <TableCell>
                      <div className="max-w-[240px]">
                        <div className="text-[12.5px] text-fg line-clamp-2">
                          {req.notes || <span className="text-fg-subtle">Tanpa catatan</span>}
                        </div>
                        <div className="text-[11px] text-fg-subtle mt-0.5 tabular-nums">
                          {formatRequestTime(req.created_at)}
                        </div>
                      </div>
                    </TableCell>

                    {/* Status & Temp Password */}
                    <TableCell>
                      <div className="flex flex-col items-start gap-1.5">
                        <Badge
                          tone={
                            req.status === 'approved'
                              ? 'success'
                              : req.status === 'rejected'
                                ? 'danger'
                                : 'warning'
                          }
                          size="sm"
                        >
                          {req.status === 'approved'
                            ? 'Disetujui'
                            : req.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu'}
                        </Badge>
                        {req.temp_password && (
                          <div className="inline-flex items-center gap-1.5 rounded-md bg-raised border border-border-soft px-2 py-0.5">
                            <KeyRound className="w-3 h-3 text-success-text shrink-0" />
                            <span className="font-mono text-[12px] font-semibold text-success-text select-all">
                              {req.temp_password}
                            </span>
                            <CopyButton value={req.temp_password} size="sm" />
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Aksi */}
                    <TableCell align="right">
                      {req.status === 'pending' ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="primary"
                            size="xs"
                            disabled={processingId === req.id}
                            onClick={() => setConfirmModal({ req, action: 'approve', note: '' })}
                            leadingIcon={<Check className="w-3.5 h-3.5" />}
                          >
                            Setujui
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={processingId === req.id}
                            className="text-danger-text hover:bg-danger/15"
                            onClick={() => setConfirmModal({ req, action: 'reject', note: '' })}
                            leadingIcon={<X className="w-3.5 h-3.5" />}
                          >
                            Tolak
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[12px] text-fg-subtle">
                          {req.admin_note ? `Catatan: ${req.admin_note}` : 'Selesai'}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Confirmation Modal */}
      <Modal
        open={!!confirmModal}
        onClose={() => setConfirmModal(null)}
        title={
          confirmModal?.action === 'approve'
            ? 'Konfirmasi Setujui Reset Sandi'
            : 'Konfirmasi Tolak Permintaan'
        }
        description={
          confirmModal?.action === 'approve'
            ? 'Sistem akan membuat kata sandi sementara baru dan mengirimkannya ke akun siswa.'
            : 'Permintaan ini akan ditandai ditolak dan tidak ada perubahan kata sandi.'
        }
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmModal(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={confirmModal?.action === 'approve' ? 'primary' : 'destructive'}
              size="sm"
              onClick={() => {
                if (!confirmModal) return;
                const { req, action, note } = confirmModal;
                setConfirmModal(null);
                handleAction(req.id, action, note.trim() || undefined);
              }}
            >
              {confirmModal?.action === 'approve' ? 'Ya, Setujui' : 'Ya, Tolak'}
            </Button>
          </div>
        }
      >
        {confirmModal && (
          <div className="space-y-4">
            <div className="rounded-xl bg-subtle border border-border-soft p-3.5 space-y-1.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-fg-muted">NIS</span>
                <strong className="font-mono text-fg">{confirmModal.req.nis}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-fg-muted">Nama</span>
                <strong className="text-fg text-right">{confirmModal.req.full_name}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-fg-muted">Kelas</span>
                <strong className="text-fg">{confirmModal.req.class_group}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-fg-muted">Perangkat</span>
                <Badge
                  tone={confirmModal.req.isKnownDevice ? 'success' : 'warning'}
                  size="sm"
                  icon={
                    confirmModal.req.isKnownDevice ? undefined : (
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                    )
                  }
                >
                  {confirmModal.req.isKnownDevice ? 'Perangkat Dikenal' : 'Perangkat Berbeda'}
                </Badge>
              </div>
              {confirmModal.req.device_name && (
                <div className="flex justify-between gap-2">
                  <span className="text-fg-muted">Model HP</span>
                  <strong className="text-fg text-right">{confirmModal.req.device_name}</strong>
                </div>
              )}
            </div>

            {!confirmModal.req.isKnownDevice && (
              <AlertBanner
                variant="warning"
                title="Perangkat berbeda dari riwayat login"
              >
                Pastikan identitas siswa sudah diverifikasi langsung sebelum menyetujui reset sandi.
              </AlertBanner>
            )}

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-fg">
                Catatan Admin (Opsional)
              </label>
              <Textarea
                rows={2}
                value={confirmModal.note}
                onChange={(e) => setConfirmModal({ ...confirmModal, note: e.target.value })}
                placeholder="Tulis catatan singkat jika diperlukan..."
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
