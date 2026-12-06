import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  MessageSquareText,
  MoreHorizontal,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { adminService, type MarketPostRow, type ProfileRow } from '../services/adminService';
import { UserAvatar } from '../components/UserAvatar';
import { PostDetailModal } from '../components/PostDetailModal';
import { ReportDetailDrawer, getReasonCategoryMeta } from '../components/ReportDetailDrawer';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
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
} from '../components/uistacks';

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

  const [selectedReport, setSelectedReport] = useState<ContentReportItem | null>(null);
  const [inspectingPost, setInspectingPost] = useState<(MarketPostRow & { seller?: ProfileRow | null }) | null>(null);
  const [confirmTakedownTarget, setConfirmTakedownTarget] = useState<ContentReportItem | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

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

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    try {
      const reportsData = await adminService.getContentReports();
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedbackMsg({ type: 'error', text: `Gagal memuat laporan: ${msg}` });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActive) {
      fetchReports();
    }
  }, [isActive, fetchReports]);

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

  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  const totalCount = reports.length;
  const pendingCount = useMemo(() => reports.filter((r) => r.status === 'pending').length, [reports]);
  const resolvedCount = useMemo(() => reports.filter((r) => r.status === 'resolved').length, [reports]);
  const dismissedCount = useMemo(() => reports.filter((r) => r.status === 'dismissed').length, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchReason = r.reason.toLowerCase().includes(q);
        const matchDetails = (r.details || '').toLowerCase().includes(q);
        const matchTarget = (r.post?.title || r.post?.caption || '').toLowerCase().includes(q);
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
  const paginatedReports = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, page, pageSize]);

  const selectedIndex = selectedReport
    ? filteredReports.findIndex((r) => r.id === selectedReport.id)
    : -1;

  const handleResolve = async (reportId: string) => {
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
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setFeedbackMsg({ type: 'error', text: `Gagal update status: ${msg}` });
      fetchReports();
    }
  };

  const handleDismiss = async (reportId: string) => {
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
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setFeedbackMsg({ type: 'error', text: `Gagal update status: ${msg}` });
      fetchReports();
    }
  };

  const executeTakedown = async () => {
    if (!confirmTakedownTarget) return;
    const target = confirmTakedownTarget;
    setIsProcessing(true);
    setConfirmTakedownTarget(null);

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
        // Cascade deleted
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setFeedbackMsg({ type: 'error', text: `Gagal takedown konten: ${msg}` });
      fetchReports();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-medium tracking-[-0.02em] text-fg">
              Laporan Konten
            </h1>
            {pendingCount > 0 && (
              <Badge tone="warning" variant="soft" size="sm">
                <span className="tabular-nums">{pendingCount} menunggu</span>
              </Badge>
            )}
          </div>
          <p className="text-[13px] text-fg-muted mt-0.5">
            Tinjau aduan pelanggaran konten, teks, atau postingan mencurigakan dari siswa SMKN 8.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={fetchReports}
          disabled={isLoading}
          leadingIcon={<RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
        >
          Segarkan
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <AlertBanner
          variant={feedbackMsg.type === 'success' ? 'success' : 'danger'}
          title={feedbackMsg.type === 'success' ? 'Berhasil' : 'Terjadi Kesalahan'}
          dismissible
          onOpenChange={(open) => {
            if (!open) setFeedbackMsg(null);
          }}
        >
          {feedbackMsg.text}
        </AlertBanner>
      )}

      {/* Main Card */}
      <Card padding="none">
        {/* Toolbar */}
        <div className="p-4 border-b border-border-soft flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <Tabs
            variant="pill"
            size="sm"
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
            items={[
              { value: 'all', label: 'Semua', count: totalCount },
              { value: 'pending', label: 'Menunggu', count: pendingCount },
              { value: 'resolved', label: 'Selesai', count: resolvedCount },
              { value: 'dismissed', label: 'Diabaikan', count: dismissedCount },
            ]}
          />

          <div className="w-full md:w-72">
            <Input
              type="search"
              size="sm"
              value={search}
              onValueChange={setSearch}
              placeholder="Cari alasan, konten, atau pelapor..."
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              clearable
              onClear={() => setSearch('')}
            />
          </div>
        </div>

        {/* Table Content */}
        {isLoading && reports.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-1.5">
                <div className="flex items-center gap-3 flex-1">
                  <Skeleton shape="block" width={40} height={40} radius={10} delay={i * 0.04} />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton shape="line" width="42%" height={13} delay={i * 0.04} />
                    <Skeleton shape="line" width="28%" height={11} delay={i * 0.04} />
                  </div>
                </div>
                <Skeleton shape="block" width={92} height={24} radius={999} delay={i * 0.04} />
              </div>
            ))}
          </div>
        ) : paginatedReports.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="Tidak ada aduan konten"
              description={
                search || statusFilter !== 'all'
                  ? 'Coba ubah filter status atau kata kunci pencarian.'
                  : 'Semua postingan dan diskusi siswa terpantau aman.'
              }
            />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Konten Dilaporkan</TableHeaderCell>
                <TableHeaderCell>Kategori & Alasan</TableHeaderCell>
                <TableHeaderCell>Pelapor</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell className="text-right">Aksi</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedReports.map((report) => {
                const category = getReasonCategoryMeta(report.reason);
                const CategoryIcon = category.Icon;
                const images: string[] = Array.isArray(report.post?.images)
                  ? report.post.images.filter(Boolean)
                  : typeof report.post?.images === 'string' && report.post.images
                  ? [report.post.images]
                  : [];
                const headline =
                  (report.post?.title && report.post.title.trim()) ||
                  (report.post?.caption && report.post.caption.trim()) ||
                  'Konten tidak tersedia';
                const firstReporter = report.reporters[0];

                return (
                  <TableRow
                    key={report.id}
                    onClick={() => setSelectedReport(report)}
                    className="cursor-pointer"
                  >
                    <TableCell>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 shrink-0 rounded-[10px] bg-raised border border-border-soft overflow-hidden flex items-center justify-center">
                          {images.length > 0 ? (
                            <img
                              src={images[0]}
                              alt={headline}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : report.post?.post_type === 'thread' ? (
                            <MessageSquareText className="h-4 w-4 text-fg-muted" />
                          ) : (
                            <ImageIcon className="h-4 w-4 text-fg-muted" />
                          )}
                        </div>
                        <div className="min-w-0 max-w-[240px]">
                          <div className="font-medium text-fg truncate">{headline}</div>
                          <div className="text-[11.5px] text-fg-muted truncate">
                            @{report.post?.seller?.username || 'penjual'} ·{' '}
                            {formatRelativeTime(report.createdAt)}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-1 max-w-[240px]">
                        <Badge tone={category.tone} variant="soft" size="sm">
                          <CategoryIcon className="h-3 w-3 mr-1 inline" />
                          {category.label}
                        </Badge>
                        <p className="text-[12px] text-fg-muted truncate">{report.reason}</p>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          avatarUrl={firstReporter?.avatarUrl}
                          name={firstReporter?.fullName}
                          size={26}
                          role={firstReporter?.role}
                        />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-fg truncate max-w-[120px]">
                            {firstReporter?.fullName || 'Siswa'}
                          </div>
                          {report.reporterCount > 1 && (
                            <Badge
                              tone={report.reporterCount >= 3 ? 'danger' : 'neutral'}
                              variant="soft"
                              size="sm"
                            >
                              +{report.reporterCount - 1} lainnya
                            </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        tone={
                          report.status === 'pending'
                            ? 'warning'
                            : report.status === 'resolved'
                            ? 'success'
                            : 'neutral'
                        }
                        variant="soft"
                        size="sm"
                      >
                        {report.status === 'pending'
                          ? 'Menunggu'
                          : report.status === 'resolved'
                          ? 'Selesai'
                          : 'Diabaikan'}
                      </Badge>
                    </TableCell>

                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => setSelectedReport(report)}
                          leadingIcon={<Eye className="h-3.5 w-3.5" />}
                        >
                          Tinjau
                        </Button>

                        <Popover
                          align="end"
                          width={190}
                          trigger={
                            <button
                              type="button"
                              aria-label="Opsi aduan"
                              className="grid h-7 w-7 place-items-center rounded-[8px] text-fg-muted hover:bg-raised hover:text-fg transition-colors cursor-pointer"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          }
                        >
                          {({ close }) => (
                            <div className="space-y-0.5">
                              {report.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      close();
                                      handleResolve(report.id);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-success-text hover:bg-success-soft transition-colors cursor-pointer text-left"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Tandai Selesai</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      close();
                                      handleDismiss(report.id);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-fg-muted hover:bg-raised hover:text-fg transition-colors cursor-pointer text-left"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    <span>Abaikan Aduan</span>
                                  </button>
                                </>
                              )}
                              {report.post && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    close();
                                    setConfirmTakedownTarget(report);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] text-danger-text hover:bg-danger-soft transition-colors cursor-pointer text-left"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Takedown Konten</span>
                                </button>
                              )}
                            </div>
                          )}
                        </Popover>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {/* Pagination Footer */}
        {filteredReports.length > 0 && (
          <div className="px-5 py-3.5 border-t border-border-soft flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12.5px] text-fg-muted tabular-nums">
              Halaman <strong className="text-fg">{page}</strong> dari {totalPages} ·{' '}
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredReports.length)} dari{' '}
              {filteredReports.length} aduan
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="xs"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leadingIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="xs"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                trailingIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Selanjutnya
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Slide-Over Report Detail Drawer */}
      <ReportDetailDrawer
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        onInspectPost={(post) => setInspectingPost(post)}
        onResolve={handleResolve}
        onDismiss={handleDismiss}
        onRequestTakedown={(rep) => setConfirmTakedownTarget(rep)}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredReports.length - 1}
        positionLabel={
          selectedIndex >= 0 ? `${selectedIndex + 1} / ${filteredReports.length}` : undefined
        }
        onPrev={() => {
          if (selectedIndex > 0) setSelectedReport(filteredReports[selectedIndex - 1]);
        }}
        onNext={() => {
          if (selectedIndex >= 0 && selectedIndex < filteredReports.length - 1) {
            setSelectedReport(filteredReports[selectedIndex + 1]);
          }
        }}
      />

      {/* Full Post Inspector Modal */}
      <PostDetailModal
        post={inspectingPost}
        isOpen={Boolean(inspectingPost)}
        onClose={() => setInspectingPost(null)}
        onRequestTakedown={(post) => {
          const matched = reports.find((r) => r.post?.id === post.id);
          setInspectingPost(null);
          if (matched) setConfirmTakedownTarget(matched);
        }}
      />

      {/* Confirm Takedown Modal */}
      <Modal
        open={Boolean(confirmTakedownTarget)}
        onClose={() => setConfirmTakedownTarget(null)}
        size="sm"
        title="Konfirmasi Takedown Konten"
        description="Postingan yang melanggar akan dihapus permanen dari feed dan seluruh laporan terkait akan diselesaikan."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmTakedownTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={isProcessing}
              onClick={executeTakedown}
              leadingIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Hapus Permanen
            </Button>
          </>
        }
      >
        {confirmTakedownTarget && (
          <div className="rounded-[12px] bg-subtle p-3.5 border border-border-soft space-y-1">
            <div className="text-[13.5px] font-medium text-fg">
              {confirmTakedownTarget.post?.title ||
                confirmTakedownTarget.post?.caption ||
                'Postingan Siswa'}
            </div>
            <div className="text-[12px] text-fg-muted">
              Alasan: {confirmTakedownTarget.reason} ({confirmTakedownTarget.reporterCount} pelapor)
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
