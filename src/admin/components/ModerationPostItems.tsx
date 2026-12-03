import { memo } from 'react';
import { Eye, Trash2 } from 'lucide-react';
import type { MarketPostRow, ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import {
  Badge,
  IconButton,
  Skeleton,
  TableCell,
  TableRow,
  Tooltip,
} from './uistacks';

export type PostWithSeller = MarketPostRow & { seller?: ProfileRow | null };

function formatPrice(price: number | null) {
  if (price == null || price === 0) return null;
  return `Rp ${price.toLocaleString('id-ID')}`;
}

interface ModerationItemProps {
  post: PostWithSeller;
  isDeleting: boolean;
  onInspect: (post: PostWithSeller) => void;
  onRequestDelete: (post: PostWithSeller) => void;
}

export const ModerationPostRow = memo(function ModerationPostRow({
  post,
  isDeleting,
  onInspect,
  onRequestDelete,
}: ModerationItemProps) {
  const images = Array.isArray(post.images) ? post.images : [];
  const thumbUrl = images.length > 0 ? images[0] : null;
  const extraCount = images.length > 1 ? images.length - 1 : 0;
  const mainText = (post.title || post.caption || post.description || '').trim();
  const rawSub = (post.caption || post.description || '').trim();
  const subText = rawSub && rawSub !== mainText ? rawSub : null;
  const priceLabel = formatPrice(post.price);
  const timeLabel = post.created_at
    ? new Date(post.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  return (
    <TableRow
      onClick={() => onInspect(post)}
      className="cursor-pointer hover:bg-raised/40 transition-colors"
    >
      <TableCell>
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar
            avatarUrl={post.seller?.avatar_url}
            name={post.seller?.real_name || post.seller?.full_name}
            size={34}
            role={post.seller?.role}
          />
          <div className="min-w-0">
            <div className="font-semibold text-fg truncate">
              {post.seller?.real_name || post.seller?.full_name || 'Siswa'}
            </div>
            <div className="text-[11.5px] text-fg-muted truncate">
              @{post.seller?.username || 'user'}
              {post.seller?.class_group ? ` · ${post.seller.class_group}` : ''}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell>
        <div className="flex items-center gap-3 min-w-0">
          {thumbUrl && (
            <div className="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden border border-border-soft bg-raised">
              <img
                src={thumbUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              {extraCount > 0 && (
                <span className="absolute bottom-0.5 right-0.5 px-1 rounded text-[9.5px] font-semibold bg-black/75 text-white tabular-nums">
                  +{extraCount}
                </span>
              )}
            </div>
          )}
          <div className="min-w-0 flex-1">
            {mainText && (
              <div className="font-medium text-fg line-clamp-2">{mainText}</div>
            )}
            {subText && (
              <div className="text-[12px] text-fg-muted line-clamp-1 mt-0.5">
                {subText}
              </div>
            )}
            <div className="flex items-center gap-2 mt-1">
              <Badge tone="neutral" size="sm">
                {post.post_type === 'product' ? 'Produk' : 'Utas'}
              </Badge>
              {priceLabel && (
                <span className="text-[11.5px] font-medium text-fg-muted tabular-nums">
                  {priceLabel}
                </span>
              )}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell className="text-[12px] text-fg-muted whitespace-nowrap">
        {timeLabel}
      </TableCell>

      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
        <div className="inline-flex items-center justify-end gap-1.5">
          <Tooltip content="Tinjau detail" placement="top">
            <IconButton
              aria-label="Tinjau detail postingan"
              variant="ghost"
              size="sm"
              onClick={() => onInspect(post)}
            >
              <Eye className="w-3.5 h-3.5" />
            </IconButton>
          </Tooltip>
          <Tooltip content="Takedown postingan" placement="top">
            <IconButton
              aria-label="Takedown postingan"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              className="text-danger-text hover:bg-danger/15"
              onClick={() => onRequestDelete(post)}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </IconButton>
          </Tooltip>
        </div>
      </TableCell>
    </TableRow>
  );
});

export const ModerationPostCard = memo(function ModerationPostCard({
  post,
  isDeleting,
  onInspect,
  onRequestDelete,
}: ModerationItemProps) {
  const images = Array.isArray(post.images) ? post.images : [];
  const img = images.length > 0 ? images[0] : null;
  const extraCount = images.length > 1 ? images.length - 1 : 0;
  const mainText = (post.title || post.caption || post.description || '').trim();
  const priceLabel = formatPrice(post.price);
  const timeLabel = post.created_at
    ? new Date(post.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      })
    : '';

  return (
    <article className="break-inside-avoid group rounded-xl bg-surface border border-border-soft overflow-hidden flex flex-col hover:border-border transition-colors">
      {img && (
        <div
          onClick={() => onInspect(post)}
          className="w-full bg-raised relative flex items-center justify-center overflow-hidden cursor-pointer"
        >
          <img
            src={img}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-auto max-h-[420px] object-cover block group-hover:scale-[1.02] transition-transform duration-200"
          />
          {extraCount > 0 && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/75 text-white tabular-nums">
              +{extraCount}
            </span>
          )}
        </div>
      )}

      <div className="p-3.5 flex-1 flex flex-col gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <UserAvatar
            avatarUrl={post.seller?.avatar_url}
            name={post.seller?.real_name || post.seller?.full_name}
            size={28}
            role={post.seller?.role}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-semibold text-fg truncate">
              {post.seller?.real_name || post.seller?.full_name || 'Siswa'}
            </div>
            <div className="text-[11px] text-fg-muted truncate">
              @{post.seller?.username || 'user'}
              {post.seller?.class_group ? ` · ${post.seller.class_group}` : ''}
            </div>
          </div>
        </div>

        {mainText && (
          <div
            onClick={() => onInspect(post)}
            className="text-[13px] text-fg whitespace-pre-line break-words flex-1 cursor-pointer line-clamp-5"
          >
            {mainText}
          </div>
        )}

        {priceLabel && (
          <div className="text-[12px] font-semibold text-fg tabular-nums">
            {priceLabel}
          </div>
        )}

        <div className="flex items-center justify-between pt-2.5 border-t border-border-soft">
          <span className="text-[11px] text-fg-subtle">{timeLabel}</span>
          <div className="flex items-center gap-1">
            <Tooltip content="Tinjau detail" placement="top">
              <IconButton
                aria-label="Tinjau detail postingan"
                variant="ghost"
                size="sm"
                onClick={() => onInspect(post)}
              >
                <Eye className="w-3.5 h-3.5" />
              </IconButton>
            </Tooltip>
            <Tooltip content="Takedown postingan" placement="top">
              <IconButton
                aria-label="Takedown postingan"
                variant="ghost"
                size="sm"
                disabled={isDeleting}
                className="text-danger-text hover:bg-danger/15"
                onClick={() => onRequestDelete(post)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      </div>
    </article>
  );
});

export function ModerationTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={`mod-row-skel-${i}`}>
          <TableCell>
            <div className="flex items-center gap-2.5">
              <Skeleton shape="circle" width={34} height={34} delay={i * 0.05} />
              <div className="flex flex-col gap-1.5 flex-1">
                <Skeleton shape="line" width="70%" height={12} delay={i * 0.05} />
                <Skeleton shape="line" width="48%" height={10} delay={i * 0.05} />
              </div>
            </div>
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton shape="block" width={48} height={48} radius={8} delay={i * 0.05} />
              <div className="flex flex-col gap-1.5 flex-1">
                <Skeleton shape="line" width="85%" height={12} delay={i * 0.05} />
                <Skeleton shape="line" width="55%" height={10} delay={i * 0.05} />
              </div>
            </div>
          </TableCell>
          <TableCell>
            <Skeleton shape="line" width={76} height={11} delay={i * 0.05} />
          </TableCell>
          <TableCell align="right">
            <div className="inline-flex items-center gap-1.5">
              <Skeleton shape="block" width={28} height={28} radius={8} delay={i * 0.05} />
              <Skeleton shape="block" width={28} height={28} radius={8} delay={i * 0.05} />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

const GRID_SKELETON_HEIGHTS = [180, 140, 210, 160, 150, 195, 135, 175];

export function ModerationGridSkeleton() {
  return (
    <div
      role="status"
      aria-label="Memuat postingan"
      className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4 mt-2"
    >
      {GRID_SKELETON_HEIGHTS.map((imgH, idx) => (
        <div
          key={`mod-grid-skel-${idx}`}
          className="break-inside-avoid rounded-xl bg-surface border border-border-soft overflow-hidden"
        >
          <Skeleton shape="block" height={imgH} radius={0} delay={idx * 0.06} />
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Skeleton shape="circle" width={28} height={28} delay={idx * 0.06} />
              <div className="flex-1 space-y-1.5">
                <Skeleton shape="line" width="62%" height={11} delay={idx * 0.06} />
                <Skeleton shape="line" width="40%" height={9} delay={idx * 0.06} />
              </div>
            </div>
            <Skeleton shape="line" width="95%" height={12} delay={idx * 0.06} />
            <Skeleton shape="line" width="72%" height={11} delay={idx * 0.06} />
            <div className="flex items-center justify-between pt-2 border-t border-border-soft">
              <Skeleton shape="line" width={48} height={10} delay={idx * 0.06} />
              <div className="flex items-center gap-1.5">
                <Skeleton shape="block" width={26} height={26} radius={8} delay={idx * 0.06} />
                <Skeleton shape="block" width={26} height={26} radius={8} delay={idx * 0.06} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
