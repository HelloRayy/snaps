import { MapPin, ShoppingBag, Users, Loader2, FolderOpen } from 'lucide-react';
import type {
  ProfileRow,
  MarketPostRow,
  SchoolMeetingPointRow,
  GlobalSearchResult,
} from '../services/adminService';
import { UserAvatar } from './UserAvatar';
import { Badge } from './uistacks';

interface HeaderSearchPopoverProps {
  isOpen: boolean;
  isLoading: boolean;
  searchQuery: string;
  results: GlobalSearchResult | null;
  onSelectUser: (user: ProfileRow) => void;
  onSelectPost: (post: MarketPostRow) => void;
  onSelectSpot: (spot: SchoolMeetingPointRow) => void;
}

export function HeaderSearchPopover({
  isOpen,
  isLoading,
  searchQuery,
  results,
  onSelectUser,
  onSelectPost,
  onSelectSpot,
}: HeaderSearchPopoverProps) {
  if (!isOpen) return null;

  const totalCount =
    (results?.users.length || 0) +
    (results?.posts.length || 0) +
    (results?.spots.length || 0);

  return (
    <div
      role="dialog"
      aria-label="Hasil Pencarian"
      className="absolute left-0 top-[calc(100%+8px)] z-50 w-[min(420px,calc(100vw-2rem))] rounded-[var(--r-panel,16px)] bg-surface text-fg shadow-[var(--shadow-overlay)] border border-border-soft overflow-hidden"
    >
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 px-4 py-6 text-[13px] text-fg-muted">
          <Loader2 className="h-4 w-4 animate-spin text-fg" />
          <span>Mencari data sistem...</span>
        </div>
      ) : totalCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
          <FolderOpen className="h-6 w-6 text-fg-subtle mb-2" />
          <p className="text-[13px] text-fg-muted">
            Tidak ditemukan hasil untuk{' '}
            <span className="font-medium text-fg">"{searchQuery}"</span>
          </p>
        </div>
      ) : (
        <div className="max-h-[360px] overflow-y-auto divide-y divide-border-soft">
          {results && results.users.length > 0 && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3 w-3" />
                  Siswa & Pengguna
                </span>
                <span className="tabular-nums">{results.users.length}</span>
              </div>
              <div className="space-y-0.5">
                {results.users.map((user) => {
                  const extUser = user as ProfileRow & { official_name?: string };
                  const rawName = extUser.official_name || user.full_name || 'Tanpa Nama';
                  const displayTitle = extUser.official_name
                    ? rawName.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
                    : rawName;

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => onSelectUser(user)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left hover:bg-raised transition-colors cursor-pointer"
                    >
                      <UserAvatar
                        avatarUrl={user.avatar_url}
                        name={displayTitle}
                        size={36}
                        role={user.role}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[13.5px] font-semibold text-fg truncate">
                          {displayTitle}
                        </div>
                        <div className="text-[11.5px] text-fg-muted truncate">
                          {extUser.official_name && user.full_name ? `${user.full_name} · ` : ''}
                          @{user.username || 'user'}
                          {user.nis ? ` · ${user.nis}` : ''}
                        </div>
                      </div>
                      <Badge
                        tone={user.role === 'admin' ? 'danger' : 'neutral'}
                        variant="soft"
                        size="sm"
                      >
                        {user.role === 'admin' ? 'admin' : user.class_group || user.role || 'Siswa'}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results && results.posts.length > 0 && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="h-3 w-3" />
                  Postingan & Produk
                </span>
                <span className="tabular-nums">{results.posts.length}</span>
              </div>
              <div className="space-y-0.5">
                {results.posts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onSelectPost(post)}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[10px] text-left hover:bg-raised transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-fg truncate">
                        {post.title || post.caption || 'Postingan'}
                      </div>
                      <div className="text-[11px] text-fg-muted truncate">
                        @{post.seller?.username || 'siswa'} · {post.post_type || 'post'}
                      </div>
                    </div>
                    {post.price != null && (
                      <span className="text-[12px] font-medium text-fg tabular-nums shrink-0">
                        Rp{Number(post.price).toLocaleString('id-ID')}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results && results.spots.length > 0 && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3 w-3" />
                  Titik Temu COD
                </span>
                <span className="tabular-nums">{results.spots.length}</span>
              </div>
              <div className="space-y-0.5">
                {results.spots.map((spot) => (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => onSelectSpot(spot)}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[10px] text-left hover:bg-raised transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-fg truncate">{spot.name}</div>
                      <div className="text-[11px] text-fg-muted truncate">
                        {spot.description || `Lantai ${spot.floor}` || 'Area Sekolah'}
                      </div>
                    </div>
                    <Badge tone={spot.is_active ? 'success' : 'neutral'} variant="soft" size="sm">
                      {spot.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
