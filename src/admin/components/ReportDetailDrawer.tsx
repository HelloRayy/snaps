import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  MessageSquareText,
  Shield,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { ContentReportItem } from '../pages/ContentReportsTab';
import type { MarketPostRow, ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { Badge, Button, Card, CopyButton, Drawer } from './uistacks';

interface ReportDetailDrawerProps {
  report: ContentReportItem | null;
  isOpen: boolean;
  onClose: () => void;
  onInspectPost: (post: MarketPostRow & { seller?: ProfileRow | null }) => void;
  onResolve: (reportId: string) => void;
  onDismiss: (reportId: string) => void;
  onRequestTakedown: (report: ContentReportItem) => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  positionLabel?: string;
}

export function getReasonCategoryMeta(reason: string) {
  const r = (reason || '').toLowerCase();
  if (r.includes('ketentuan') || r.includes('sekolah') || r.includes('aturan')) {
    return { label: 'Aturan Sekolah', tone: 'warning' as const, Icon: Shield };
  }
  if (r.includes('kasar') || r.includes('pantas') || r.includes('ujaran') || r.includes('provokatif')) {
    return { label: 'Ujaran Kasar', tone: 'danger' as const, Icon: AlertTriangle };
  }
  if (r.includes('penipuan') || r.includes('palsu') || r.includes('fiktif')) {
    return { label: 'Dugaan Penipuan', tone: 'danger' as const, Icon: ShieldAlert };
  }
  if (r.includes('spam') || r.includes('duplikasi')) {
    return { label: 'Spam / Duplikasi', tone: 'neutral' as const, Icon: Copy };
  }
  return { label: 'Pelanggaran Konten', tone: 'accent' as const, Icon: AlertCircle };
}

export function ReportDetailDrawer({
  report,
  isOpen,
  onClose,
  onInspectPost,
  onResolve,
  onDismiss,
  onRequestTakedown,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  positionLabel,
}: ReportDetailDrawerProps) {
  if (!report) return null;

  const category = getReasonCategoryMeta(report.reason);
  const CategoryIcon = category.Icon;
  const images: string[] = Array.isArray(report.post?.images)
    ? report.post.images.filter(Boolean)
    : typeof report.post?.images === 'string' && report.post.images
    ? [report.post.images]
    : [];

  const postHeadline =
    (report.post?.title && report.post.title.trim()) ||
    (report.post?.caption && report.post.caption.trim()) ||
    'Konten sudah dihapus / tidak tersedia';

  const statusTone =
    report.status === 'pending'
      ? 'warning'
      : report.status === 'resolved'
      ? 'success'
      : 'neutral';
  const statusLabel =
    report.status === 'pending'
      ? 'Menunggu Tinjauan'
      : report.status === 'resolved'
      ? 'Selesai'
      : 'Diabaikan';

  return (
    <Drawer
      open={isOpen}
      onClose={onClose}
      widthClass="max-w-[560px]"
      title="Tinjau Aduan Konten"
      subtitle={`Tiket #${report.id.slice(0, 8)} · ${new Date(report.createdAt).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {onPrev && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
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
                size="xs"
                disabled={!hasNext}
                onClick={onNext}
                trailingIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {report.status === 'pending' ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => onDismiss(report.id)}
                  leadingIcon={<X className="h-3.5 w-3.5" />}
                >
                  Abaikan
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => onResolve(report.id)}
                  leadingIcon={<Check className="h-3.5 w-3.5 text-success-text" />}
                >
                  Selesai
                </Button>
                {report.post && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    onClick={() => onRequestTakedown(report)}
                    leadingIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Takedown
                  </Button>
                )}
              </>
            ) : (
              <Button type="button" variant="secondary" size="xs" onClick={onClose}>
                Tutup
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Status & Ticket Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge tone={statusTone} variant="soft" size="sm">
              {statusLabel}
            </Badge>
            <Badge tone={category.tone} variant="soft" size="sm">
              <CategoryIcon className="h-3 w-3 mr-1 inline" />
              {category.label}
            </Badge>
            {report.reporterCount >= 3 && (
              <Badge tone="danger" variant="solid" size="sm">
                Prioritas ({report.reporterCount} pelapor)
              </Badge>
            )}
          </div>
          <CopyButton value={report.id} label="Salin ID" size="sm" />
        </div>

        {/* Reported Content Preview */}
        <Card variant="subtle" padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-fg-subtle">
              Konten yang Dilaporkan
            </span>
            {report.post && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onInspectPost(report.post!)}
                trailingIcon={<ExternalLink className="h-3 w-3" />}
              >
                Lihat Postingan Penuh
              </Button>
            )}
          </div>

          <div className="flex items-start gap-3">
            <div className="h-14 w-14 shrink-0 rounded-[12px] bg-raised border border-border-soft overflow-hidden flex items-center justify-center">
              {images.length > 0 ? (
                <img
                  src={images[0]}
                  alt={postHeadline}
                  className="h-full w-full object-cover"
                />
              ) : report.post?.post_type === 'thread' ? (
                <MessageSquareText className="h-5 w-5 text-fg-muted" />
              ) : (
                <ImageIcon className="h-5 w-5 text-fg-muted" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[14px] font-medium text-fg leading-snug line-clamp-2">
                {postHeadline}
              </p>
              {report.post?.seller && (
                <div className="flex items-center gap-1.5 text-[12px] text-fg-muted">
                  <UserAvatar
                    avatarUrl={report.post.seller.avatar_url}
                    name={report.post.seller.full_name}
                    size={18}
                    role={report.post.seller.role}
                  />
                  <span className="truncate">
                    {report.post.seller.full_name || 'Siswa'} (@{report.post.seller.username || 'user'})
                  </span>
                </div>
              )}
              {report.post && (
                <div className="text-[12px] text-fg-subtle tabular-nums">
                  {report.post.price && report.post.price > 0
                    ? `Rp ${report.post.price.toLocaleString('id-ID')}`
                    : report.post.category || 'Diskusi'}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Reason Detail */}
        <Card variant="subtle" padding="md" className="space-y-2">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-fg-subtle">
            Alasan Utama Pelaporan
          </div>
          <p className="text-[13.5px] font-medium text-fg">{report.reason}</p>
          {report.details && (
            <p className="text-[12.5px] text-fg-muted leading-relaxed whitespace-pre-wrap">
              {report.details}
            </p>
          )}
        </Card>

        {/* Reporters List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-fg-muted">
              Pelapor ({report.reporterCount})
            </span>
          </div>
          <div className="rounded-[14px] bg-subtle border border-border-soft divide-y divide-border-soft">
            {report.reporters.map((rep, idx) => (
              <div key={`${rep.id}-${idx}`} className="p-3.5 flex items-start gap-3">
                <UserAvatar
                  avatarUrl={rep.avatarUrl}
                  name={rep.fullName}
                  size={32}
                  role={rep.role}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-fg truncate">
                      {rep.fullName}
                    </span>
                    <span className="text-[11px] text-fg-subtle tabular-nums shrink-0">
                      {rep.reportedAt}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-fg-muted">
                    @{rep.username} · {rep.classGroup || 'Siswa SMKN 8'}
                  </div>
                  {rep.note && (
                    <p className="text-[12px] text-fg-muted pt-1 leading-relaxed">
                      "{rep.note}"
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Drawer>
  );
}
