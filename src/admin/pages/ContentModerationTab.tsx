import { AlertTriangle, ChevronLeft, ChevronRight, Circle, Eye, Image, LayoutGrid, List, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { adminService, type MarketPostRow, type ProfileRow } from '../services/adminService';
import { PostDetailModal } from '../components/PostDetailModal';
import { UserAvatar } from '../components/UserAvatar';
import { AdminModalPortal } from '../components/AdminModalPortal';
import { AdminTooltip } from '../components/AdminTooltip';

type PostWithSeller = MarketPostRow & { seller?: ProfileRow | null };

interface ContentModerationTabProps {
  isActive?: boolean;
}

export function ContentModerationTab({ isActive = true }: ContentModerationTabProps) {
  const [posts, setPosts] = useState<PostWithSeller[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [postTypeFilter, setPostTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('grid');

  // Deletion / Takedown State
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [targetPostForDelete, setTargetPostForDelete] = useState<PostWithSeller | null>(null);
  const [selectedPostPreview, setSelectedPostPreview] = useState<PostWithSeller | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPosts = useCallback(async () => {
    setIsLoading(true);
    try {
      const offset = (page - 1) * pageSize;
      const res = await adminService.getMarketPosts({
        search,
        postType: postTypeFilter,
        limit: pageSize,
        offset,
      });
      setPosts(res.data);
      setTotalCount(res.count);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: `Gagal memuat feed: ${e?.message || e}` });
    } finally {
      setIsLoading(false);
    }
  }, [search, postTypeFilter, page, pageSize]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPosts();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchPosts]);

  // Re-fetch saat tab moderasi konten dibuka
  useEffect(() => {
    if (isActive) {
      fetchPosts();
    }
  }, [isActive, fetchPosts]);

  // Realtime subscription untuk postingan baru atau takedown
  useEffect(() => {
    const channel = adminService.subscribeToMarketPosts(() => {
      fetchPosts();
    });
    return () => {
      adminService.unsubscribeChannel(channel);
    };
  }, [fetchPosts]);

  const handleInspectPost = (post: PostWithSeller) => {
    setSelectedPostPreview(post);
    setIsModalOpen(true);
  };

  const confirmTakedown = async () => {
    if (!targetPostForDelete) return;
    const postId = targetPostForDelete.id;
    setDeletingId(postId);

    try {
      await adminService.deleteMarketPost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setTotalCount((prev) => Math.max(0, prev - 1));
      if (selectedPostPreview?.id === postId) {
        setIsModalOpen(false);
        setSelectedPostPreview(null);
      }
      setFeedbackMsg({
        type: 'success',
        text: 'Postingan berhasil di-takedown dari database.',
      });
      setTargetPostForDelete(null);
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: e?.message || `Gagal menghapus postingan: ${e}` });
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  const formatPrice = (price: number | null) => {
    if (price == null || price === 0) return 'Gratis / Diskusi';
    return `Rp ${price.toLocaleString('id-ID')}`;
  };

  return (
    <>
      {/* 1. Page Header (CoolAdmin Source of Truth) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 [&_h1]:text-[22px] [&_h1]:font-medium [&_h1]:tracking-[-0.02em] [&_h1]:text-fg [&_.subtitle]:text-[13px] [&_.subtitle]:text-fg-muted [&_.subtitle]:mt-0.5">
        <div>
          <h1>Moderasi Konten & Feed</h1>
          <p className="subtitle">
            Pantau postingan karya siswa, deteksi pelanggaran norma sekolah, dan lakukan takedown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
            onClick={fetchPosts}
            disabled={isLoading}
            aria-label="Refresh data"
          >
            <RefreshCw className={`w-3.5 h-3.5 inline-block shrink-0 ${isLoading ? "animate-spin" : ""}`} />
            Segarkan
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

      {/* 2. Main Moderation Card */}
      <section className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg">
        {/* Filter Bar Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-border-soft flex flex-wrap items-center justify-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', width: '260px' }}>
              <input
                type="text"
                className="au-input"
                placeholder="Cari judul, konten, seller..."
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

            {/* Filter Post Type */}
            <select
              value={postTypeFilter}
              onChange={(e) => {
                setPostTypeFilter(e.target.value);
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
              <option value="all">Semua Tipe Konten</option>
              <option value="product">Produk & Karya Kejuruan</option>
              <option value="thread">Threads & Diskusi</option>
            </select>

            {/* View Mode Toggle */}
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: '6px', overflow: 'hidden' }}>
              <AdminTooltip content="Tampilan tabel" placement="top">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  style={{
                    height: '34px',
                    padding: '0 12px',
                    border: 0,
                    background: viewMode === 'table' ? 'var(--select-text)' : 'var(--surface)',
                    color: viewMode === 'table' ? 'var(--surface)' : 'var(--fg-muted)',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  <List className="w-3.5 h-3.5 inline-block shrink-0" />
                </button>
              </AdminTooltip>

              <AdminTooltip content="Tampilan kartu" placement="top">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  style={{
                    height: '34px',
                    padding: '0 12px',
                    border: 0,
                    background: viewMode === 'grid' ? 'var(--select-text)' : 'var(--surface)',
                    color: viewMode === 'grid' ? 'var(--surface)' : 'var(--fg-muted)',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  <LayoutGrid className="w-3.5 h-3.5 inline-block shrink-0" />
                </button>
              </AdminTooltip>
            </div>
          </div>

          <div style={{ fontSize: '12.5px', color: 'var(--fg-muted)' }}>
            Total: <b>{totalCount}</b> postingan aktif
          </div>
        </header>

        {/* View Mode 1: Table */}
        {viewMode === 'table' ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px] text-fg tabular-nums [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-[0.04em] [&_th]:text-fg-subtle [&_th]:border-b [&_th]:border-border-soft [&_td]:px-3.5 [&_td]:py-3 [&_td]:border-b [&_td]:border-border-soft">
              <thead>
                <tr>
                  <th style={{ width: '240px' }}>Penulis</th>
                  <th>Konten / Postingan</th>
                  <th style={{ width: '130px' }}>Waktu</th>
                  <th className="num" style={{ width: '96px' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-subtle)' }}>
                      <RefreshCw className="w-3.5 h-3.5 inline-block shrink-0 animate-spin" style={{ marginRight: '8px' }} />
                      Memuat postingan feed...
                    </td>
                  </tr>
                ) : posts.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg-subtle)' }}>
                      Tidak ada postingan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  posts.map((post) => {
                    const images = Array.isArray(post.images) ? post.images : [];
                    const thumbUrl = images.length > 0 ? images[0] : null;
                    const extraCount = images.length > 1 ? images.length - 1 : 0;
                    const mainText = (post.title || post.caption || post.description || '').trim();
                    const rawSub = (post.caption || post.description || '').trim();
                    const subText = rawSub && rawSub !== mainText ? rawSub : null;
                    const timeLabel = post.created_at
                      ? new Date(post.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '-';

                    return (
                    <tr
                      key={post.id}
                      onClick={() => handleInspectPost(post)}
                      className="hover:bg-raised/40 transition-colors cursor-pointer"
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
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
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          {thumbUrl && (
                            <div className="relative w-12 h-12 shrink-0 rounded-lg overflow-hidden border border-border-soft bg-raised">
                              <img
                                src={thumbUrl}
                                alt=""
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                              {extraCount > 0 && (
                                <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded text-[9.5px] font-semibold bg-black/75 text-white tabular-nums">
                                  +{extraCount}
                                </span>
                              )}
                            </div>
                          )}
                          {(mainText || subText || (post.price != null && post.price > 0)) && (
                            <div className="min-w-0 flex-1">
                              {mainText && (
                                <div className="font-medium text-fg line-clamp-2">
                                  {mainText}
                                </div>
                              )}
                              {subText && (
                                <div className="text-[12px] text-fg-muted line-clamp-1 mt-0.5">
                                  {subText}
                                </div>
                              )}
                              {post.price != null && post.price > 0 && (
                                <div className="text-[11.5px] font-medium text-fg-muted mt-0.5 tabular-nums">
                                  {formatPrice(post.price)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="text-[12px] text-fg-muted whitespace-nowrap">
                        {timeLabel}
                      </td>
                      <td className="num" onClick={(e) => e.stopPropagation()}>
                        <div className="table-data-feature">
                          {/* Inspect Modal Button */}
                          <AdminTooltip content="Tinjau detail postingan" placement="top">
                            <button
                              type="button"
                              className="item"
                              onClick={() => handleInspectPost(post)}
                              style={{ border: 0, cursor: 'pointer' }}
                            >
                              <Eye className="w-3.5 h-3.5 inline-block shrink-0" />
                            </button>
                          </AdminTooltip>

                          {/* Takedown Button */}
                          <AdminTooltip content="Takedown postingan" placement="top" variant="danger">
                            <button
                              type="button"
                              className="item"
                              disabled={deletingId === post.id}
                              onClick={() => setTargetPostForDelete(post)}
                              style={{ border: 0, cursor: 'pointer', color: 'var(--danger-text)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                            </button>
                          </AdminTooltip>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* View Mode 2: Masonry Grid (Pinterest-style) */
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4 mt-2">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={`grid-skeleton-${idx}`}
                  className="rounded-xl bg-surface border border-border-soft overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-raised" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-full bg-raised" />
                      <div className="h-3 w-28 rounded bg-raised" />
                    </div>
                    <div className="h-3.5 w-full rounded bg-raised" />
                    <div className="h-3 w-2/3 rounded bg-raised/70" />
                  </div>
                </div>
              ))
            ) : posts.length === 0 ? (
              <div className="col-span-full text-center py-10 text-fg-subtle">
                Tidak ada postingan yang ditemukan.
              </div>
            ) : (
              posts.map((post) => {
                const images = Array.isArray(post.images) ? post.images : [];
                const img = images.length > 0 ? images[0] : null;
                const extraCount = images.length > 1 ? images.length - 1 : 0;
                const mainText = (post.title || post.caption || post.description || '').trim();
                const timeLabel = post.created_at
                  ? new Date(post.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                    })
                  : '';

                return (
                  <div
                    key={post.id}
                    className="break-inside-avoid group rounded-xl bg-surface border border-border-soft overflow-hidden flex flex-col hover:border-border transition-colors"
                  >
                    {img && (
                      <div
                        onClick={() => handleInspectPost(post)}
                        className="w-full bg-raised relative flex items-center justify-center overflow-hidden cursor-pointer"
                      >
                        <img
                          src={img}
                          alt=""
                          loading="lazy"
                          className="w-full h-auto max-h-[420px] object-cover block group-hover:scale-[1.02] transition-transform duration-200"
                        />
                        {extraCount > 0 && (
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/75 text-white backdrop-blur-sm tabular-nums">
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
                        <div className="text-[13px] text-fg whitespace-pre-line break-words flex-1">
                          {mainText}
                        </div>
                      )}

                      {post.price != null && post.price > 0 && (
                        <div className="text-[12px] font-semibold text-fg tabular-nums">
                          {formatPrice(post.price)}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2.5 border-t border-border-soft">
                        <span className="text-[11px] text-fg-subtle">{timeLabel}</span>
                        <div className="flex items-center gap-1.5">
                          <AdminTooltip content="Tinjau detail" placement="top">
                            <button
                              type="button"
                              className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-raised text-fg border border-border-soft hover:bg-track transition-colors cursor-pointer"
                              onClick={() => handleInspectPost(post)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </AdminTooltip>

                          <AdminTooltip content="Takedown postingan" placement="top" variant="danger">
                            <button
                              type="button"
                              className="inline-flex items-center justify-center h-7 w-7 rounded-lg bg-raised border border-border-soft hover:bg-danger/15 transition-colors cursor-pointer"
                              style={{ color: 'var(--danger-text)' }}
                              onClick={() => setTargetPostForDelete(post)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </AdminTooltip>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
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

      {/* Post Detail Inspection Modal */}
      <PostDetailModal
        post={selectedPostPreview}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onRequestTakedown={(post) => {
          setTargetPostForDelete(post);
          setIsModalOpen(false);
        }}
      />

      {/* Confirmation Modal for Takedown */}
      <AdminModalPortal
        isOpen={!!targetPostForDelete}
        onClose={() => setTargetPostForDelete(null)}
      >
        {targetPostForDelete && (
          <div
            style={{
              background: 'var(--surface)',
              borderRadius: '8px',
              padding: '24px',
              maxWidth: '500px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'var(--danger-soft)',
                  color: 'var(--danger-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 inline-block shrink-0" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
                  Konfirmasi Takedown
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                  Tindakan ini permanen dan tidak dapat dibatalkan.
                </span>
              </div>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--fg-muted)', lineHeight: 1.5, margin: '0 0 20px' }}>
              Apakah Anda yakin ingin menghapus postingan <b>"{targetPostForDelete.title || 'Karya Siswa'}"</b> karya <b>{targetPostForDelete.seller?.full_name || 'Siswa'}</b>?
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-raised text-fg border border-border hover:bg-track"
                onClick={() => setTargetPostForDelete(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] hover:opacity-90"
                style={{ background: 'var(--danger-text)', borderColor: 'var(--danger-text)' }}
                disabled={deletingId != null}
                onClick={confirmTakedown}
              >
                {deletingId ? 'Menghapus...' : 'Ya, Takedown Konten'}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>
    </>
  );
}
