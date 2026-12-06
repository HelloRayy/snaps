import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { PostDetailModal } from '../components/PostDetailModal';
import {
  ModerationGridSkeleton,
  ModerationPostCard,
  ModerationPostRow,
  ModerationTableSkeleton,
  type PostWithSeller,
} from '../components/ModerationPostItems';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  Modal,
  Table,
  TableBody,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Tooltip,
} from '../components/uistacks';

interface ContentModerationTabProps {
  isActive?: boolean;
}

interface CacheEntry {
  data: PostWithSeller[];
  count: number;
  ts: number;
}

const PAGE_SIZE = 12;
const CACHE_TTL_MS = 30_000;

export function ContentModerationTab({ isActive = true }: ContentModerationTabProps) {
  const [posts, setPosts] = useState<PostWithSeller[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [postTypeFilter, setPostTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('grid');

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [targetPostForDelete, setTargetPostForDelete] = useState<PostWithSeller | null>(null);
  const [selectedPostPreview, setSelectedPostPreview] = useState<PostWithSeller | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const requestIdRef = useRef(0);
  const pageCacheRef = useRef<Map<string, CacheEntry>>(new Map());
  const topAnchorRef = useRef<HTMLDivElement>(null);

  // Debounce search only (250ms); filter & pagination stay 0ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const makeCacheKey = useCallback(
    (s: string, pt: string, p: number) => `${pt}|${p}|${s}`,
    []
  );

  const prefetchPage = useCallback(
    (targetPage: number, s: string, pt: string) => {
      if (targetPage < 1) return;
      const key = makeCacheKey(s, pt, targetPage);
      const cached = pageCacheRef.current.get(key);
      if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return;

      const offset = (targetPage - 1) * PAGE_SIZE;
      adminService
        .getMarketPosts({
          search: s,
          postType: pt,
          limit: PAGE_SIZE,
          offset,
        })
        .then((res) => {
          pageCacheRef.current.set(key, {
            data: res.data,
            count: res.count,
            ts: Date.now(),
          });
        })
        .catch(() => {
          // Silent background prefetch failure
        });
    },
    [makeCacheKey]
  );

  const fetchPosts = useCallback(
    async (opts?: { force?: boolean; silent?: boolean }) => {
      const key = makeCacheKey(debouncedSearch, postTypeFilter, page);
      const cached = !opts?.force ? pageCacheRef.current.get(key) : undefined;

      if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
        setPosts(cached.data);
        setTotalCount(cached.count);
        setIsLoading(false);
        const maxPages = Math.ceil(cached.count / PAGE_SIZE) || 1;
        if (page < maxPages) {
          prefetchPage(page + 1, debouncedSearch, postTypeFilter);
        }
        return;
      }

      const reqId = ++requestIdRef.current;
      if (!opts?.silent) {
        setIsLoading(true);
      }

      try {
        const offset = (page - 1) * PAGE_SIZE;
        const res = await adminService.getMarketPosts({
          search: debouncedSearch,
          postType: postTypeFilter,
          limit: PAGE_SIZE,
          offset,
        });

        if (reqId !== requestIdRef.current) return;

        pageCacheRef.current.set(key, {
          data: res.data,
          count: res.count,
          ts: Date.now(),
        });
        setPosts(res.data);
        setTotalCount(res.count);

        const maxPages = Math.ceil(res.count / PAGE_SIZE) || 1;
        if (page < maxPages) {
          prefetchPage(page + 1, debouncedSearch, postTypeFilter);
        }
      } catch (e: any) {
        if (reqId !== requestIdRef.current) return;
        setFeedbackMsg({ type: 'error', text: `Gagal memuat feed: ${e?.message || e}` });
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [debouncedSearch, postTypeFilter, page, makeCacheKey, prefetchPage]
  );

  // Single unified fetch trigger (eliminates double fetch)
  useEffect(() => {
    if (!isActive) return;
    fetchPosts();
  }, [isActive, fetchPosts]);

  // Keep ref to latest fetchPosts so Realtime subscribes once
  const fetchPostsRef = useRef(fetchPosts);
  useEffect(() => {
    fetchPostsRef.current = fetchPosts;
  }, [fetchPosts]);

  useEffect(() => {
    const channel = adminService.subscribeToMarketPosts(() => {
      pageCacheRef.current.clear();
      fetchPostsRef.current({ force: true, silent: true });
    });
    return () => {
      adminService.unsubscribeChannel(channel);
    };
  }, []);

  const handleInspectPost = useCallback((post: PostWithSeller) => {
    setSelectedPostPreview(post);
    setIsModalOpen(true);
  }, []);

  const handleRequestDelete = useCallback((post: PostWithSeller) => {
    setTargetPostForDelete(post);
  }, []);

  const handlePageChange = useCallback((nextPage: number) => {
    setPage(nextPage);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const confirmTakedown = async () => {
    if (!targetPostForDelete) return;
    const postId = targetPostForDelete.id;
    setDeletingId(postId);

    try {
      await adminService.deleteMarketPost(postId);
      pageCacheRef.current.clear();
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
      setTimeout(() => setFeedbackMsg(null), 3500);
    } catch (e: any) {
      setFeedbackMsg({ type: 'error', text: e?.message || `Gagal menghapus postingan: ${e}` });
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE) || 1;
  const isInitialLoading = isLoading && posts.length === 0;
  const isRefetching = isLoading && posts.length > 0;

  return (
    <div ref={topAnchorRef} className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-medium tracking-[-0.02em] text-fg">
            Moderasi Konten & Feed
          </h1>
          <p className="text-[13px] text-fg-muted mt-0.5">
            Pantau postingan karya siswa, deteksi pelanggaran norma sekolah, dan lakukan takedown.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={isLoading}
          onClick={() => {
            pageCacheRef.current.clear();
            fetchPosts({ force: true });
          }}
          leadingIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
        >
          Segarkan
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <AlertBanner
          variant={feedbackMsg.type === 'success' ? 'success' : 'danger'}
          title={feedbackMsg.text}
          dismissible
          onOpenChange={(open) => {
            if (!open) setFeedbackMsg(null);
          }}
        />
      )}

      {/* Main Moderation Card */}
      <Card padding="md" className="space-y-4">
        {/* Filter & Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-soft">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              variant="pill"
              value={postTypeFilter}
              onValueChange={(val) => {
                setPostTypeFilter(val);
                setPage(1);
              }}
              items={[
                { value: 'all', label: 'Semua' },
                { value: 'product', label: 'Produk' },
                { value: 'thread', label: 'Utas' },
              ]}
            />

            <div className="w-full sm:w-[250px]">
              <Input
                size="sm"
                placeholder="Cari judul, caption, kategori..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                leadingIcon={<Search className="w-3.5 h-3.5" />}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[12.5px] text-fg-muted tabular-nums">
              Total: <strong className="text-fg font-semibold">{totalCount}</strong> postingan
            </span>

            {/* View Mode Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-[10px] bg-raised border border-border-soft">
              <Tooltip content="Tampilan kartu" placement="top">
                <IconButton
                  aria-label="Tampilan kartu"
                  size="sm"
                  variant={viewMode === 'grid' ? 'solid' : 'ghost'}
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </IconButton>
              </Tooltip>
              <Tooltip content="Tampilan tabel" placement="top">
                <IconButton
                  aria-label="Tampilan tabel"
                  size="sm"
                  variant={viewMode === 'table' ? 'solid' : 'ghost'}
                  onClick={() => setViewMode('table')}
                >
                  <List className="w-3.5 h-3.5" />
                </IconButton>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* Content Viewport */}
        {viewMode === 'table' ? (
          <div
            className={`transition-opacity duration-150 ${
              isRefetching ? 'opacity-50 pointer-events-none' : 'opacity-100'
            }`}
          >
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell className="w-[240px]">Penulis</TableHeaderCell>
                  <TableHeaderCell>Konten / Postingan</TableHeaderCell>
                  <TableHeaderCell className="w-[140px]">Waktu</TableHeaderCell>
                  <TableHeaderCell align="right" className="w-[96px]">
                    Aksi
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isInitialLoading ? (
                  <ModerationTableSkeleton rows={6} />
                ) : posts.length === 0 ? (
                  <TableRow>
                    <td colSpan={4} className="py-10">
                      <EmptyState
                        title="Tidak ada postingan"
                        description="Belum ada postingan yang cocok dengan filter atau pencarian saat ini."
                      />
                    </td>
                  </TableRow>
                ) : (
                  posts.map((post) => (
                    <ModerationPostRow
                      key={post.id}
                      post={post}
                      isDeleting={deletingId === post.id}
                      onInspect={handleInspectPost}
                      onRequestDelete={handleRequestDelete}
                    />
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        ) : isInitialLoading ? (
          <ModerationGridSkeleton />
        ) : posts.length === 0 ? (
          <div className="py-10">
            <EmptyState
              title="Tidak ada postingan"
              description="Belum ada postingan yang cocok dengan filter atau pencarian saat ini."
            />
          </div>
        ) : (
          <div
            className={`columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4 mt-2 transition-opacity duration-150 ${
              isRefetching ? 'opacity-50 pointer-events-none' : 'opacity-100'
            }`}
          >
            {posts.map((post) => (
              <ModerationPostCard
                key={post.id}
                post={post}
                isDeleting={deletingId === post.id}
                onInspect={handleInspectPost}
                onRequestDelete={handleRequestDelete}
              />
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-border-soft">
          <span className="text-[12.5px] text-fg-subtle tabular-nums">
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onMouseEnter={() => prefetchPage(page - 1, debouncedSearch, postTypeFilter)}
              onClick={() => handlePageChange(Math.max(1, page - 1))}
              leadingIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Sebelumnya
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onMouseEnter={() => prefetchPage(page + 1, debouncedSearch, postTypeFilter)}
              onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
              trailingIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Selanjutnya
            </Button>
          </div>
        </div>
      </Card>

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
      <Modal
        open={!!targetPostForDelete}
        onClose={() => setTargetPostForDelete(null)}
        title="Konfirmasi Takedown Konten"
        description="Tindakan ini permanen dan akan menghapus postingan dari feed siswa."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTargetPostForDelete(null)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deletingId != null}
              onClick={confirmTakedown}
            >
              {deletingId ? 'Menghapus...' : 'Ya, Takedown Konten'}
            </Button>
          </div>
        }
      >
        {targetPostForDelete && (
          <p className="text-[13.5px] text-fg-muted leading-relaxed">
            Apakah kamu yakin ingin menghapus postingan{' '}
            <strong className="text-fg">
              "{targetPostForDelete.title || targetPostForDelete.caption?.slice(0, 60) || 'Karya Siswa'}"
            </strong>{' '}
            karya{' '}
            <strong className="text-fg">
              {targetPostForDelete.seller?.real_name || targetPostForDelete.seller?.full_name || 'Siswa'}
            </strong>
            ?
          </p>
        )}
      </Modal>
    </div>
  );
}
