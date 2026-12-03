import { AlertCircle, AlertTriangle, Check, ChevronLeft, ChevronRight, Circle, Copy, ExternalLink, Eye, Image, Loader2, RefreshCw, Search, Shield, ShieldAlert, Trash2, X } from 'lucide-react';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { adminService, type MarketPostRow, type ProfileRow } from '../services/adminService';
import { UserAvatar } from '../components/UserAvatar';
import { AdminModalPortal } from '../components/AdminModalPortal';
import { PostDetailModal } from '../components/PostDetailModal';
import { AdminTooltip } from '../components/AdminTooltip';

export interface ContentReportItem {
  id: string;
  targetType: 'post' | 'comment' | 'profile';
  targetId: string;
  reason: string;
  details?: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
  reporterCount: number;
  reporters: {
    id: string;
    fullName: string;
    username: string;
    avatarUrl?: string | null;
    role: string;
    classGroup?: string;
    reportedAt: string;
    note: string;
  }[];
  post?: (MarketPostRow & { seller?: ProfileRow | null }) | null;
}

interface ContentReportsTabProps {
  isActive?: boolean;
}

export function ContentReportsTab({ isActive = true }: ContentReportsTabProps) {
  const [reports, setReports] = useState<ContentReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved' | 'dismissed'>('all');
  const [search, setSearch] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Inspector & Action States
  const [selectedReport, setSelectedReport] = useState<ContentReportItem | null>(null);
  const [inspectingPost, setInspectingPost] = useState<(MarketPostRow & { seller?: ProfileRow | null }) | null>(null);
  const [confirmTakedownTarget, setConfirmTakedownTarget] = useState<ContentReportItem | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Helper format relative time
  const formatRelativeTime = (dateStr?: string | null): string => {
    if (!dateStr) return 'Terkini';
    try {
      const date = new Date(dateStr);
      const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);
      if (diffMinutes < 1) return 'Baru saja';
      if (diffMinutes < 60) return `${diffMinutes}m lalu`;
      const diffHours = Math.floor(diffMinutes / 60);
      if (diffHours < 24) return `${diffHours}j lalu`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) return `${diffDays}h lalu`;
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    } catch {
      return 'Terkini';
    }
  };

  // Helper categorize violation reason
  const getReasonCategoryBadge = (reason: string) => {
    const r = (reason || '').toLowerCase();
    if (r.includes('ketentuan') || r.includes('sekolah') || r.includes('aturan')) {
      return {
        label: 'Aturan Sekolah',
        Icon: Shield,
        bg: 'var(--warning-soft)',
        color: 'var(--warning-text)',
      };
    }
    if (r.includes('kasar') || r.includes('pantas') || r.includes('ujaran') || r.includes('provokatif')) {
      return {
        label: 'Ujaran Kasar',
        Icon: AlertTriangle,
        bg: 'var(--danger-soft)',
        color: 'var(--danger-text)',
      };
    }
    if (r.includes('penipuan') || r.includes('palsu') || r.includes('fiktif')) {
      return {
        label: 'Dugaan Penipuan',
        Icon: ShieldAlert,
        bg: 'var(--danger-soft)',
        color: 'var(--danger-text)',
      };
    }
    if (r.includes('spam') || r.includes('duplikasi')) {
      return {
        label: 'Spam / Duplikasi',
        Icon: Copy,
        bg: 'var(--raised)',
        color: 'var(--fg-muted)',
      };
    }
    return {
      label: 'Pelanggaran Konten',
      Icon: AlertCircle,
      bg: 'var(--select-soft)',
      color: 'var(--select-text)',
    };
  };

  // Fetch reports from real Supabase DB
  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    try {
      const reportsData = await adminService.getContentReports();

      // Group reports by post_id
      const groupedMap = new Map<string, ContentReportItem>();

      reportsData.forEach((rep) => {
        const postId = rep.post_id || rep.id;
        const existing = groupedMap.get(postId);

        const reporterObj = {
          id: rep.reporter?.id || rep.reporter_id || 'anon',
          fullName: rep.reporter?.full_name || 'Siswa SMKN 8',
          username:
            rep.reporter?.username ||
            (rep.reporter?.full_name
              ? rep.reporter.full_name.toLowerCase().replace(/\s+/g, '')
              : 'siswa'),
          avatarUrl: rep.reporter?.avatar_url || null,
          role: rep.reporter?.role || 'buyer',
          classGroup: rep.reporter?.class_group || 'Siswa Snapan',
          reportedAt: formatRelativeTime(rep.created_at),
          note: rep.details || rep.reason,
        };

        if (!existing) {
          groupedMap.set(postId, {
            id: rep.id,
            targetType: 'post',
            targetId: postId,
            reason: rep.reason,
            details: rep.details || 'Laporan pelanggaran konten oleh siswa SMKN 8.',
            status: rep.status,
            createdAt: rep.created_at,
            reporterCount: 1,
            reporters: [reporterObj],
            post: rep.post,
          });
        } else {
          existing.reporterCount += 1;
          existing.reporters.push(reporterObj);
          if (rep.status === 'pending') {
            existing.status = 'pending';
          }
        }
      });

      setReports(Array.from(groupedMap.values()));
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal memuat laporan: ${err?.message || err}` });
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Re-fetch otomatis saat tab dibuka (misal hasil klik notifikasi di navbar/header)
  useEffect(() => {
    if (isActive) {
      fetchReports();
    }
  }, [isActive, fetchReports]);

  // Subscribe ke event realtime Supabase untuk update otomatis tanpa refresh manual
  useEffect(() => {
    const reportChannel = adminService.subscribeToContentReports(() => {
      fetchReports();
    });

    const postChannel = adminService.subscribeToMarketPosts((payload) => {
      if (payload.eventType === 'DELETE') {
        fetchReports();
      }
    });

    return () => {
      adminService.unsubscribeChannel(reportChannel);
      adminService.unsubscribeChannel(postChannel);
    };
  }, [fetchReports]);

  // Pagination state (Super-light client pagination)
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Auto reset page ke 1 saat filter atau kata kunci pencarian berubah
  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  // Counts for tabs (Memoized to prevent unnecessary recomputations)
  const totalCount = reports.length;
  const pendingCount = useMemo(() => reports.filter((r) => r.status === 'pending').length, [reports]);
  const resolvedCount = useMemo(() => reports.filter((r) => r.status === 'resolved').length, [reports]);
  const dismissedCount = useMemo(() => reports.filter((r) => r.status === 'dismissed').length, [reports]);

  // Filtered reports (Memoized calculation)
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchReason = r.reason.toLowerCase().includes(q);
        const matchDetails = (r.details || '').toLowerCase().includes(q);
        const matchTarget = (r.post?.title || '').toLowerCase().includes(q);
        const matchReporter = r.reporters.some(
          (rep) =>
            rep.fullName.toLowerCase().includes(q) ||
            rep.username.toLowerCase().includes(q) ||
            (rep.classGroup || '').toLowerCase().includes(q)
        );
        if (!matchReason && !matchDetails && !matchTarget && !matchReporter) return false;
      }
      return true;
    });
  }, [reports, statusFilter, search]);

  const totalPages = Math.ceil(filteredReports.length / pageSize) || 1;

  // Paginated items for instantaneous DOM rendering
  const paginatedReports = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, page, pageSize]);

  const handleCopyTicket = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResolve = async (reportId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    // Optimistic UI update (Instant responsiveness)
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'resolved' as const } : r))
    );
    if (selectedReport?.id === reportId) {
      setSelectedReport((prev) => (prev ? { ...prev, status: 'resolved' } : null));
    }
    setFeedbackMsg({ type: 'success', text: 'Laporan berhasil ditandai selesai.' });
    setTimeout(() => setFeedbackMsg(null), 3000);

    try {
      await adminService.updateReportStatus(reportId, 'resolved');
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal update status: ${e?.message || e}` });
      fetchReports();
    }
  };

  const handleDismiss = async (reportId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    // Optimistic UI update (Instant responsiveness)
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'dismissed' as const } : r))
    );
    if (selectedReport?.id === reportId) {
      setSelectedReport((prev) => (prev ? { ...prev, status: 'dismissed' } : null));
    }
    setFeedbackMsg({ type: 'success', text: 'Laporan berhasil diabaikan.' });
    setTimeout(() => setFeedbackMsg(null), 3000);

    try {
      await adminService.updateReportStatus(reportId, 'dismissed');
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal update status: ${e?.message || e}` });
      fetchReports();
    }
  };

  const executeTakedown = async () => {
    if (!confirmTakedownTarget) return;
    const target = confirmTakedownTarget;
    setIsProcessing(true);
    setConfirmTakedownTarget(null);

    // Optimistic UI update: Langsung singkirkan laporan terkait dari list karena postingan musnah
    setReports((prev) =>
      prev.filter((r) => r.id !== target.id && r.targetId !== target.targetId)
    );
    if (selectedReport?.id === target.id) {
      setSelectedReport(null);
    }
    setFeedbackMsg({
      type: 'success',
      text: 'Konten berhasil di-takedown dan laporan dibersihkan.',
    });
    setTimeout(() => setFeedbackMsg(null), 3500);

    try {
      if (target.post?.id) {
        await adminService.deleteMarketPost(target.post.id);
      }
      try {
        await adminService.updateReportStatus(target.id, 'resolved');
      } catch {
        // Abaikan jika sudah terhapus otomatis via on delete cascade di database
      }
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal takedown konten: ${err?.message || err}` });
      fetchReports();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      <style>{`
        /* CoolAdmin Tab Switcher & Clean Header */
        .reports-tab-switch {
          display: inline-flex;
          align-items: center;
          background: var(--raised);
          padding: 3px;
          border-radius: var(--m-radius-sm, 6px);
          gap: 2px;
        }
        .reports-tab-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 30px;
          padding: 0 12px;
          border-radius: 4px;
          font-size: 13px;
          font-weight: 500;
          color: var(--ads-neutral-text, #44546f);
          background: transparent;
          border: 0;
          cursor: pointer;
          transition: all 120ms ease;
        }
        .reports-tab-item:hover {
          color: var(--ads-text, var(--fg));
          background: var(--ads-surface-hovered, var(--subtle));
        }
        .reports-tab-item.active {
          background: var(--surface);
          color: var(--ads-brand, var(--select-text));
          font-weight: 600;
          box-shadow: 0 1px 2px rgba(9, 30, 66, 0.08);
        }
        .reports-tab-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 3px;
          font-size: 11px;
          font-weight: 700;
          background: var(--subtle);
          color: #44546f;
          line-height: 1;
        }
        .reports-tab-item.active .reports-tab-badge {
          background: var(--select-soft);
          color: var(--select-text);
        }

        /* CoolAdmin Native Table Data Feature & Row Alignments */
        body.app .w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft th {
          padding: 10px 14px;
        }
        body.app .w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft td {
          padding: 12px 14px;
        }
      `}</style>

      {/* 1. Page Header (CoolAdmin Pattern) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 [&_h1]:text-[22px] [&_h1]:font-medium [&_h1]:tracking-[-0.02em] [&_h1]:text-fg [&_.subtitle]:text-[13px] [&_.subtitle]:text-fg-muted [&_.subtitle]:mt-0.5 flex flex-wrap items-center justify-between mb-4">
        <div className="text-[22px] font-medium tracking-[-0.02em] text-fg">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--m-text, var(--fg))', margin: 0 }}>
              Laporan Konten
            </h2>
            {pendingCount > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: '20px',
                  padding: '0 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 600,
                  background: 'var(--warning-soft)',
                  color: 'var(--warning-text)', // Contrast ratio > 5.5:1 (WCAG AA pass)
                  border: '1px solid #fde68a',
                  lineHeight: 1,
                }}
              >
                {pendingCount} aduan
              </span>
            )}
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--fg-muted)' }}>
            Tinjau aduan pelanggaran konten, teks, atau postingan mencurigakan dari siswa SMKN 8
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
            onClick={fetchReports}
            disabled={isLoading}
            style={{
              height: '36px',
              padding: '0 12px',
              fontSize: '12.5px',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 inline-block shrink-0 ${isLoading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: 'var(--m-radius-sm, 6px)',
            background: feedbackMsg.type === 'success' ? 'var(--m-success-soft, var(--success-soft))' : 'var(--m-danger-soft, var(--danger-soft))',
            color: feedbackMsg.type === 'success' ? 'var(--m-success, #10b981)' : 'var(--m-danger, var(--danger-text))',
            border: `1px solid ${feedbackMsg.type === 'success' ? 'var(--success-soft)' : '#fecdd3'}`,
            fontSize: '12.5px',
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

      {/* 2. Main Data Card (CoolAdmin rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg) */}
      <section className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg">
        {/* Header Toolbar */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-border-soft flex flex-wrap items-center justify-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', width: '260px' }}>
              <input
                type="text"
                className="au-input"
                placeholder="Cari alasan, pelapor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  height: '36px',
                  borderRadius: 'var(--m-radius-sm, 6px)',
                  border: '1px solid var(--m-border, var(--border))',
                  padding: '0 28px 0 32px',
                  fontSize: '12.5px',
                  color: 'var(--m-text, var(--fg))',
                  background: 'var(--surface)',
                }}
              />
              <Search className="w-3.5 h-3.5 inline-block shrink-0" style={{
                  position: 'absolute',
                  left: '11px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--fg-muted)',
                  fontSize: '12px',
                }} />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 0,
                    color: 'var(--fg-muted)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    padding: '2px',
                  }}
                  title="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5 inline-block shrink-0" />
                </button>
              )}
            </div>

            {/* CoolAdmin Consistent Tab Switcher */}
            <div className="reports-tab-switch">
              <button
                type="button"
                className={`reports-tab-item ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Semua
                <span className="reports-tab-badge">{totalCount}</span>
              </button>
              <button
                type="button"
                className={`reports-tab-item ${statusFilter === 'pending' ? 'active' : ''}`}
                onClick={() => setStatusFilter('pending')}
              >
                Perlu Tindakan
                <span className="reports-tab-badge">{pendingCount}</span>
              </button>
              <button
                type="button"
                className={`reports-tab-item ${statusFilter === 'resolved' ? 'active' : ''}`}
                onClick={() => setStatusFilter('resolved')}
              >
                Selesai
                <span className="reports-tab-badge">{resolvedCount}</span>
              </button>
              <button
                type="button"
                className={`reports-tab-item ${statusFilter === 'dismissed' ? 'active' : ''}`}
                onClick={() => setStatusFilter('dismissed')}
              >
                Diabaikan
                <span className="reports-tab-badge">{dismissedCount}</span>
              </button>
            </div>
          </div>

          <div style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
            Total: <b>{filteredReports.length}</b> dari {totalCount} aduan
          </div>
        </header>

        {/* Data Table (CoolAdmin w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft) */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>Tiket</th>
                <th style={{ minWidth: '240px' }}>Konten / Objek</th>
                <th style={{ minWidth: '220px' }}>Alasan Aduan</th>
                <th style={{ minWidth: '180px' }}>Pelapor</th>
                <th style={{ minWidth: '130px' }}>Status</th>
                <th className="num" style={{ minWidth: '110px' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '36px 0', color: 'var(--fg-muted)' }}>
                    <RefreshCw className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" style={{ marginRight: '8px' }} />
                    Memuat data aduan...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg-muted)' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--m-text, var(--fg))' }}>
                      Tidak Ada Laporan Ditemukan
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--fg-muted)', marginTop: '4px' }}>
                      {search
                        ? `Tidak ada laporan yang cocok dengan kata kunci "${search}"`
                        : 'Semua konten aman pada filter ini.'}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedReports.map((report, idx) => {
                  const categoryBadge = getReasonCategoryBadge(report.reason);
                  const postImages = report.post?.images;
                  const thumb =
                    Array.isArray(postImages) && postImages.length > 0
                      ? postImages[0]
                      : typeof postImages === 'string' && postImages
                      ? postImages
                      : null;
                  const ticketNumber = (page - 1) * pageSize + idx + 1;

                  return (
                    <tr key={report.id}>
                      {/* Col 1: Tiket # */}
                      <td>
                        <AdminTooltip content={copiedId === report.id ? 'ID tersalin!' : 'Salin ID tiket'} placement="right">
                          <button
                            type="button"
                            onClick={(e) => handleCopyTicket(report.id, e)}
                            style={{
                              background: 'var(--m-surface-2, var(--subtle))',
                              border: '1px solid var(--m-border, var(--border))',
                              borderRadius: '4px',
                              padding: '1px 6px',
                              fontSize: '11px',
                              fontWeight: 600,
                              fontFamily: 'monospace',
                              color: 'var(--m-text, var(--fg))',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <span>#{ticketNumber}</span>
                            <Check className="w-3.5 h-3.5 inline-block shrink-0" />
                          </button>
                        </AdminTooltip>
                        <div style={{ fontSize: '11px', color: 'var(--fg-muted)', marginTop: '2px' }}>
                          {formatRelativeTime(report.createdAt)}
                        </div>
                      </td>

                      {/* Col 2: Konten / Objek */}
                      <td>
                        {report.post ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '6px',
                                background: 'var(--m-surface-2, var(--subtle))',
                                border: '1px solid var(--m-border, var(--border))',
                                overflow: 'hidden',
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  onError={(e) => (e.currentTarget.style.display = 'none')}
                                />
                              ) : (
                                <Image className="w-3.5 h-3.5 inline-block shrink-0" style={{ color: 'var(--fg-muted)', fontSize: '14px' }} />
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: '13px',
                                  fontWeight: 600,
                                  color: 'var(--m-text, var(--fg))',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  maxWidth: '220px',
                                }}
                                title={report.post.title || 'Postingan'}
                              >
                                {report.post.title || 'Postingan Tanpa Judul'}
                              </div>
                              <div style={{ fontSize: '11.5px', color: 'var(--fg-muted)', marginTop: '1px' }}>
                                Seller: @{report.post.seller?.username || 'user'}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: '12px', color: 'var(--fg-muted)', fontStyle: 'italic' }}>
                            Konten sudah dihapus
                          </div>
                        )}
                      </td>

                      {/* Col 3: Alasan Aduan */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 600,
                              background: categoryBadge.bg,
                              color: categoryBadge.color,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              width: 'fit-content',
                              lineHeight: 1.2,
                            }}
                          >
                            <categoryBadge.Icon className="w-3 h-3 shrink-0" />
                            {categoryBadge.label}
                          </span>
                          <div
                            style={{
                              fontSize: '12px',
                              color: 'var(--m-text-muted, var(--fg-muted))',
                              lineHeight: 1.35,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                            title={report.details || report.reason}
                          >
                            &ldquo;{report.details || report.reason}&rdquo;
                          </div>
                        </div>
                      </td>

                      {/* Col 4: Pelapor */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <UserAvatar
                            avatarUrl={report.reporters[0]?.avatarUrl}
                            name={report.reporters[0]?.fullName}
                            size={28}
                            role={report.reporters[0]?.role}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--m-text, var(--fg))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {report.reporters[0]?.fullName}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                              @{report.reporters[0]?.username}
                              {report.reporterCount > 1 && (
                                <span style={{ marginLeft: '4px', color: 'var(--warning-text)', fontWeight: 600 }}>
                                  (+{report.reporterCount - 1})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Col 5: Status (Atlassian Lozenges) */}
                      <td>
                        {report.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-warning-soft text-warning-text">
                            Perlu Tindakan
                          </span>
                        ) : report.status === 'resolved' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-success-soft text-success-text">
                            Selesai
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-raised text-fg-muted">
                            Diabaikan
                          </span>
                        )}
                      </td>

                      {/* Col 6: Aksi (Consistent CoolAdmin .table-data-feature) */}
                      <td className="num">
                        <div className="table-data-feature">
                          {/* Tinjau / Detail */}
                          <AdminTooltip content="Tinjau laporan" placement="top">
                            <button
                              type="button"
                              className="item"
                              onClick={() => setSelectedReport(report)}
                            >
                              <Eye className="w-3.5 h-3.5 inline-block shrink-0" />
                            </button>
                          </AdminTooltip>

                          {/* Quick Selesai if Pending */}
                          {report.status === 'pending' && (
                            <AdminTooltip content="Tandai selesai" placement="top">
                              <button
                                type="button"
                                className="item"
                                onClick={(e) => handleResolve(report.id, e)}
                                style={{ color: 'var(--m-success, #10b981)' }}
                              >
                                <Check className="w-3.5 h-3.5 inline-block shrink-0" />
                              </button>
                            </AdminTooltip>
                          )}

                          {/* Quick Takedown if Pending & Post exists */}
                          {report.status === 'pending' && report.post && (
                            <AdminTooltip content="Takedown postingan" placement="top" variant="danger">
                              <button
                                type="button"
                                className="item"
                                onClick={() => setConfirmTakedownTarget(report)}
                                style={{ color: 'var(--m-danger, var(--danger-text))' }}
                              >
                                <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                              </button>
                            </AdminTooltip>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {filteredReports.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '16px',
              marginTop: '8px',
              borderTop: '1px solid var(--raised)',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '12.5px', color: 'var(--fg-muted)' }}>
              Halaman {page} dari {totalPages} &bull; Menampilkan{' '}
              <b>
                {paginatedReports.length > 0 ? (page - 1) * pageSize + 1 : 0} -{' '}
                {(page - 1) * pageSize + paginatedReports.length}
              </b>{' '}
              dari {filteredReports.length} aduan
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}
              >
                <ChevronLeft className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginRight: '6px' }} />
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
                <ChevronRight className="w-3.5 h-3.5 inline-block shrink-0" style={{ marginLeft: '6px' }} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal Detail Pelapor & Laporan */}
      <AdminModalPortal isOpen={!!selectedReport} onClose={() => setSelectedReport(null)}>
        {selectedReport && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: 'var(--m-radius, 10px)',
              padding: '22px',
              maxWidth: '600px',
              width: '100%',
              boxShadow: 'var(--m-shadow-lg, 0 12px 32px rgba(15, 23, 42, 0.1))',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            {/* Header Modal */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--m-divider, var(--raised))',
                paddingBottom: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--m-text, var(--fg))' }}>
                    Tinjau Laporan Konten
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      selectedReport.status === 'pending'
                        ? 'bg-warning-soft text-warning-text'
                        : selectedReport.status === 'resolved'
                        ? 'bg-success-soft text-success-text'
                        : 'bg-raised text-fg-muted'
                    }`}
                  >
                    {selectedReport.status === 'pending'
                      ? 'Perlu Tindakan'
                      : selectedReport.status === 'resolved'
                      ? 'Selesai'
                      : 'Diabaikan'}
                  </span>
                </div>
                <span style={{ fontSize: '11.5px', color: 'var(--fg-muted)', marginTop: '2px', display: 'block' }}>
                  ID Tiket: <code>{selectedReport.id}</code> &bull; Total {selectedReport.reporterCount} siswa melapor
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                style={{
                  background: 'transparent',
                  border: 0,
                  fontSize: '16px',
                  color: 'var(--fg-muted)',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X className="w-3.5 h-3.5 inline-block shrink-0" />
              </button>
            </div>

            {/* Informasi Alasan Aduan */}
            <div
              style={{
                background: 'var(--m-danger-soft, var(--danger-soft))',
                border: '1px solid #fecdd3',
                borderRadius: '6px',
                padding: '12px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 inline-block shrink-0" />
                {selectedReport.reason}
              </div>
              <div style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '4px', lineHeight: 1.45 }}>
                {selectedReport.details}
              </div>
            </div>

            {/* Objek Dilaporkan Preview Card */}
            {selectedReport.post && (
              <div
                style={{
                  background: 'var(--m-surface-2, var(--subtle))',
                  border: '1px solid var(--m-border, var(--border))',
                  borderRadius: '6px',
                  padding: '12px',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'var(--fg-muted)',
                    marginBottom: '6px',
                  }}
                >
                  Postingan yang Dilaporkan
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--m-text, var(--fg))' }}>
                      {selectedReport.post.title || 'Postingan Tanpa Judul'}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--m-text-muted, var(--fg-muted))', marginTop: '2px' }}>
                      Seller: @{selectedReport.post.seller?.username || 'user'} &bull; Kategori:{' '}
                      {selectedReport.post.category || 'Umum'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                    onClick={() => setInspectingPost(selectedReport.post!)}
                    style={{ height: '30px', fontSize: '11.5px', padding: '0 10px', flexShrink: 0 }}
                  >
                    <ExternalLink className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10px', marginRight: '4px' }} />
                    Preview
                  </button>
                </div>
              </div>
            )}

            {/* Daftar Siapa yang Melaporkan */}
            <div style={{ marginBottom: '18px' }}>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: 'var(--fg-muted)',
                  marginBottom: '8px',
                  letterSpacing: '0.04em',
                }}
              >
                Daftar Pelapor ({selectedReport.reporters.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {selectedReport.reporters.map((rep) => (
                  <div
                    key={rep.id}
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--m-border, var(--border))',
                      borderRadius: '6px',
                      padding: '10px 12px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <UserAvatar
                          avatarUrl={rep.avatarUrl}
                          name={rep.fullName}
                          size={28}
                          role={rep.role}
                        />
                        <div>
                          <div
                            style={{
                              fontSize: '12.5px',
                              fontWeight: 600,
                              color: 'var(--m-text, var(--fg))',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <span>{rep.fullName}</span>
                            {rep.classGroup && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  color: 'var(--select-text)',
                                  background: 'var(--select-soft)',
                                  padding: '1px 5px',
                                  borderRadius: '3px',
                                  fontWeight: 600,
                                }}
                              >
                                {rep.classGroup}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                            @{rep.username}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>{rep.reportedAt}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--m-text-muted, var(--fg-muted))',
                        background: 'var(--m-surface-2, var(--subtle))',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        marginTop: '4px',
                      }}
                    >
                      &ldquo;{rep.note}&rdquo;
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Decision Actions */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--m-divider, var(--raised))',
                paddingTop: '14px',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', gap: '6px' }}>
                {selectedReport.status === 'pending' && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                    onClick={() => handleDismiss(selectedReport.id)}
                    style={{ height: '34px', fontSize: '12px' }}
                  >
                    Abaikan
                  </button>
                )}
                {selectedReport.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={() => handleResolve(selectedReport.id)}
                    style={{
                      height: '34px',
                      padding: '0 14px',
                      fontSize: '12px',
                      fontWeight: 600,
                      background: 'var(--m-success, #10b981)',
                      color: 'var(--surface)',
                      border: 0,
                      borderRadius: 'var(--m-radius-sm, 6px)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Check className="w-3.5 h-3.5 inline-block shrink-0" />
                    Tandai Selesai
                  </button>
                )}
              </div>

              {selectedReport.post && selectedReport.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => setConfirmTakedownTarget(selectedReport)}
                  style={{
                    height: '34px',
                    padding: '0 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    background: 'var(--m-danger, var(--danger-text))',
                    color: 'var(--surface)',
                    border: 0,
                    borderRadius: 'var(--m-radius-sm, 6px)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                  Takedown Konten
                </button>
              )}
            </div>
          </div>
        )}
      </AdminModalPortal>

      {/* Post Detail Preview Modal */}
      <PostDetailModal
        post={inspectingPost}
        isOpen={!!inspectingPost}
        onClose={() => setInspectingPost(null)}
        onRequestTakedown={() => {
          if (inspectingPost) {
            const foundReport = reports.find((r) => r.post?.id === inspectingPost.id);
            if (foundReport) {
              setConfirmTakedownTarget(foundReport);
            }
            setInspectingPost(null);
          }
        }}
      />

      {/* Modal Konfirmasi Takedown Konten */}
      <AdminModalPortal
        isOpen={!!confirmTakedownTarget}
        onClose={() => setConfirmTakedownTarget(null)}
      >
        {confirmTakedownTarget && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: 'var(--m-radius, 10px)',
              padding: '22px',
              maxWidth: '460px',
              width: '100%',
              boxShadow: 'var(--m-shadow-lg, 0 12px 32px rgba(15, 23, 42, 0.1))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'var(--m-danger-soft, var(--danger-soft))',
                  color: 'var(--m-danger, var(--danger-text))',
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
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--m-text, var(--fg))' }}>
                  Konfirmasi Takedown Konten
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Aksi penghapusan postingan permanen dari feed
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--m-surface-2, var(--subtle))',
                border: '1px solid var(--m-border, var(--border))',
                borderRadius: '6px',
                padding: '10px 12px',
                marginBottom: '14px',
              }}
            >
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--m-text, var(--fg))' }}>
                {confirmTakedownTarget.post?.title || 'Postingan Tanpa Judul'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--fg-muted)', marginTop: '2px' }}>
                Seller: @{confirmTakedownTarget.post?.seller?.username || 'user'}
              </div>
            </div>

            <p style={{ fontSize: '12.5px', color: 'var(--m-text-muted, var(--fg-muted))', lineHeight: 1.45, margin: '0 0 18px' }}>
              Apakah Anda yakin ingin menghapus postingan ini? Postingan akan{' '}
              <strong style={{ color: 'var(--danger-text)' }}>dihapus permanen</strong> dan tiket laporan
              akan ditandai selesai.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setConfirmTakedownTarget(null)}
                disabled={isProcessing}
                style={{ height: '34px', fontSize: '12px' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeTakedown}
                disabled={isProcessing}
                style={{
                  height: '34px',
                  padding: '0 14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  background: 'var(--m-danger, var(--danger-text))',
                  color: 'var(--surface)',
                  border: 0,
                  borderRadius: 'var(--m-radius-sm, 6px)',
                  cursor: isProcessing ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                    Ya, Hapus Postingan
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>
    </>
  );
}
