import { useState, useMemo } from 'react';
import { ChevronRight, MessageSquareText, ShoppingBag } from 'lucide-react';
import type { MarketPostRow, ProfileRow } from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { Badge, Button, Card, CardHeader, EmptyState, Tabs } from './uistacks';

type PostWithSeller = MarketPostRow & { seller?: ProfileRow | null };

interface RecentPostsCardProps {
  posts: PostWithSeller[];
  periodNote: string;
  formatTime: (dateStr?: string | null) => string;
  onSelectPost: (post: PostWithSeller) => void;
  onOpenModeration: () => void;
}

export function RecentPostsCard({
  posts,
  periodNote,
  formatTime,
  onSelectPost,
  onOpenModeration,
}: RecentPostsCardProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'thread'>('all');

  const counts = useMemo(() => {
    let product = 0;
    let thread = 0;
    for (const p of posts) {
      if (p.post_type === 'thread') thread += 1;
      else product += 1;
    }
    return { all: posts.length, product, thread };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (typeFilter === 'all') return posts;
    if (typeFilter === 'thread') return posts.filter((p) => p.post_type === 'thread');
    return posts.filter((p) => p.post_type !== 'thread');
  }, [posts, typeFilter]);

  return (
    <Card padding="none">
      <div className="p-5 pb-3 space-y-3">
        <CardHeader
          title="Postingan & Karya Terbaru"
          description={`Aktivitas feed marketplace dan etalase karya (${periodNote}).`}
          action={
            <Button type="button" variant="ghost" size="xs" onClick={onOpenModeration}>
              Buka Moderasi
            </Button>
          }
          className="mb-0"
        />

        <Tabs
          variant="pill"
          size="sm"
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}
          items={[
            { value: 'all', label: 'Semua', count: counts.all },
            { value: 'product', label: 'Produk', count: counts.product },
            { value: 'thread', label: 'Utas', count: counts.thread },
          ]}
        />
      </div>

      {filteredPosts.length === 0 ? (
        <div className="px-5 pb-6">
          <EmptyState
            title="Belum ada postingan di filter ini"
            description="Ubah filter tipe atau rentang waktu untuk melihat postingan lainnya."
          />
        </div>
      ) : (
        <div className="divide-y divide-border-soft">
          {filteredPosts.map((post) => {
            const images: string[] = Array.isArray(post.images)
              ? post.images.filter(Boolean)
              : typeof post.images === 'string' && post.images
              ? [post.images]
              : [];
            const isThread = post.post_type === 'thread';
            const headline =
              (post.title && post.title.trim()) ||
              (post.caption && post.caption.trim()) ||
              (post.description && post.description.trim()) ||
              'Postingan tanpa teks';
            const sellerHandle = post.seller?.username
              ? `@${post.seller.username}`
              : post.seller?.full_name || 'Siswa';
            const priceText =
              post.price && post.price > 0
                ? `Rp ${post.price.toLocaleString('id-ID')}`
                : post.category || (isThread ? 'Utas Komunitas' : 'Gratis / Diskusi');

            return (
              <button
                key={post.id}
                type="button"
                onClick={() => onSelectPost(post)}
                className="group w-full px-5 py-3.5 flex items-center justify-between gap-3.5 text-left hover:bg-raised/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--select)]"
              >
                {/* Left: Media Thumbnail or Type Icon */}
                <div className="relative h-11 w-11 shrink-0 rounded-[12px] bg-raised border border-border-soft overflow-hidden flex items-center justify-center">
                  {images.length > 0 ? (
                    <>
                      <img
                        src={images[0]}
                        alt={headline}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      {images.length > 1 && (
                        <span className="absolute bottom-0.5 right-0.5 rounded-[5px] bg-black/75 px-1 py-0.2 text-[9.5px] font-medium text-white tabular-nums">
                          +{images.length - 1}
                        </span>
                      )}
                    </>
                  ) : isThread ? (
                    <MessageSquareText className="h-4 w-4 text-fg-muted" />
                  ) : (
                    <ShoppingBag className="h-4 w-4 text-fg-muted" />
                  )}
                </div>

                {/* Center: Actual Content + Author & Price/Category */}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[13.5px] font-medium text-fg truncate leading-snug">
                    {headline}
                  </p>
                  <div className="flex items-center gap-2 text-[12px] text-fg-muted min-w-0">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <UserAvatar
                        avatarUrl={post.seller?.avatar_url}
                        name={post.seller?.full_name}
                        size={18}
                        role={post.seller?.role}
                      />
                      <span className="truncate">{sellerHandle}</span>
                    </span>
                    <span className="text-fg-subtle shrink-0">·</span>
                    <span
                      className={`truncate tabular-nums ${
                        post.price && post.price > 0 ? 'font-medium text-fg' : 'text-fg-muted'
                      }`}
                    >
                      {priceText}
                    </span>
                  </div>
                </div>

                {/* Right: Type Badge + Time + Chevron */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      tone={isThread ? 'neutral' : 'accent'}
                      variant="soft"
                      size="sm"
                    >
                      {isThread ? 'Utas' : 'Produk'}
                    </Badge>
                    <span className="text-[11px] text-fg-subtle tabular-nums">
                      {formatTime(post.created_at)}
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-fg-subtle opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
