import { supabase } from '@/services/api/supabase';
import type { Database } from '@/types/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'] & {
  real_name?: string | null;
};
export type MarketPostRow = Database['public']['Tables']['market_posts']['Row'];
export type SchoolMeetingPointRow = Database['public']['Tables']['school_meeting_points']['Row'];
export type ContentReportRow = Database['public']['Tables']['content_reports']['Row'];

export interface ContentReportWithDetails extends ContentReportRow {
  reporter?: ProfileRow | null;
  post?: (MarketPostRow & { seller?: ProfileRow | null }) | null;
}

export interface StudentRegistryRow {
  nis: string;
  full_name: string;
  class_group: string;
  is_claimed: boolean;
  claimed_by?: string | null;
  claimed_at?: string | null;
  created_at?: string;
  claimed_profile?: ProfileRow | null;
}

export interface StudentRegistryStats {
  total: number;
  claimed: number;
  unclaimed: number;
}

export interface GlobalSearchResult {
  users: ProfileRow[];
  posts: (MarketPostRow & { seller?: ProfileRow | null })[];
  spots: SchoolMeetingPointRow[];
}

export interface OverviewInsights {
  pendingReportsCount: number;
  pendingResetsCount: number;
  verifiedUsersCount: number;
  activeSpotsCount: number;
  latestVersionUsersCount: number;
  outdatedVersionUsersCount: number;
  undetectedVersionUsersCount: number;
  totalTrackedUsers: number;
}

export interface AdminStats {
  totalUsers: number;
  totalPosts: number;
  totalMeetingPoints: number;
  totalOrders: number;
  recentUsers: ProfileRow[];
  recentPosts: (MarketPostRow & { seller?: ProfileRow | null })[];
}

export interface DeviceSecuritySettings {
  enabled: boolean;
  max_accounts: number;
}

export interface DeviceRecordRow {
  device_id: string;
  device_model: string;
  account_count: number;
  accounts: string[];
  is_whitelisted: boolean;
  is_blocked: boolean;
  notes?: string | null;
  first_registered_at: string;
  last_registered_at: string;
}

export interface DeviceSecurityData {
  settings: DeviceSecuritySettings;
  total_devices: number;
  whitelisted_count: number;
  blocked_count: number;
  devices: DeviceRecordRow[];
}

export interface DeviceSecurityAlert {
  nis: string;
  alert_type: 'excess_devices' | 'excessive_failed_attempts';
  count: number;
  device_models: string[];
  last_activity: string;
  message: string;
}

export interface DeviceSecurityAlertsData {
  total_alerts: number;
  alerts: DeviceSecurityAlert[];
  policy: {
    max_devices_per_nis: number;
    failed_threshold: number;
  };
}

export interface NisDeviceBindingRow {
  device_id: string;
  device_model: string;
  first_used_at: string;
  last_used_at: string;
  is_unlinked: boolean;
  unlinked_at: string | null;
}

export interface DeviceAuthLogRow {
  id: string;
  device_id: string;
  device_model: string;
  event_type: 'login_success' | 'login_failed' | 'register';
  created_at: string;
}

export interface NisDeviceDetailsData {
  student: {
    nis: string;
    full_name: string;
    username: string | null;
    class_group: string;
  } | null;
  devices: NisDeviceBindingRow[];
  recent_logs: DeviceAuthLogRow[];
}

export const adminService = {
  /**
   * Cek apakah user saat ini memiliki akses admin / superadmin
   */
  async checkIsAdmin(userId: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single();

      if (error || !data) return false;
      return data.role === 'admin';
    } catch {
      return false;
    }
  },

  /**
   * Mengambil statistik ringkas untuk overview dashboard
   */
  async getAdminStats(): Promise<AdminStats> {
    const [usersRes, postsRes, spotsRes, ordersRes, recentUsersRes, recentPostsRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('market_posts').select('id', { count: 'exact', head: true }),
      supabase.from('school_meeting_points').select('id', { count: 'exact', head: true }),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
      supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url, role, class_group, created_at, is_verified, last_app_version')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('market_posts')
        .select(`
          id,
          title,
          caption,
          description,
          post_type,
          price,
          images,
          category,
          created_at,
          seller_id,
          seller:seller_id (
            id,
            full_name,
            username,
            avatar_url,
            role
          )
        `)
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    return {
      totalUsers: usersRes.count ?? 0,
      totalPosts: postsRes.count ?? 0,
      totalMeetingPoints: spotsRes.count ?? 0,
      totalOrders: ordersRes.count ?? 0,
      recentUsers: (recentUsersRes.data as ProfileRow[]) ?? [],
      recentPosts: (recentPostsRes.data as (MarketPostRow & { seller?: ProfileRow | null })[]) ?? [],
    };
  },

  /**
   * Mengambil metrik antrean mendesak & adopsi ekosistem untuk halaman Ringkasan
   */
  async getOverviewInsights(latestVersion?: string | null): Promise<OverviewInsights> {
    const [pendingReportsRes, pendingResetsRes, activeSpotsRes, profilesRes] = await Promise.all([
      supabase
        .from('content_reports')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
      (supabase as any)
        .from('password_reset_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
      supabase
        .from('school_meeting_points')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),
      supabase
        .from('profiles')
        .select('is_verified, last_app_version'),
    ]);

    const profiles = (profilesRes.data || []) as {
      is_verified: boolean | null;
      last_app_version: string | null;
    }[];

    let verifiedUsersCount = 0;
    let latestVersionUsersCount = 0;
    let outdatedVersionUsersCount = 0;
    let undetectedVersionUsersCount = 0;

    const cleanLatest = (latestVersion || '').trim().toLowerCase();

    for (const p of profiles) {
      if (p.is_verified) verifiedUsersCount += 1;
      const v = (p.last_app_version || '').trim();
      if (!v || v === '-' || v.toLowerCase() === 'null') {
        undetectedVersionUsersCount += 1;
      } else if (cleanLatest && v.toLowerCase() === cleanLatest) {
        latestVersionUsersCount += 1;
      } else if (!cleanLatest) {
        latestVersionUsersCount += 1;
      } else {
        outdatedVersionUsersCount += 1;
      }
    }

    return {
      pendingReportsCount: pendingReportsRes.count ?? 0,
      pendingResetsCount: pendingResetsRes?.count ?? 0,
      verifiedUsersCount,
      activeSpotsCount: activeSpotsRes.count ?? 0,
      latestVersionUsersCount,
      outdatedVersionUsersCount,
      undetectedVersionUsersCount,
      totalTrackedUsers: profiles.length,
    };
  },

  /**
   * Mengambil daftar profiles siswa dengan pencarian dan filter role
   */
  async getProfiles(params?: {
    search?: string;
    role?: string;
    classFilter?: string;
    verification?: 'all' | 'verified' | 'unverified';
    status?: 'all' | 'active' | 'suspended';
    sortBy?: 'created_at' | 'last_app_version';
    limit?: number;
    offset?: number;
  }): Promise<{ data: ProfileRow[]; count: number }> {
    const {
      search = '',
      role = 'all',
      classFilter = 'all',
      verification = 'all',
      status = 'all',
      sortBy = 'created_at',
      limit = 20,
      offset = 0,
    } = params || {};

    let query = supabase.from('profiles').select('*', { count: 'exact' });

    if (search.trim()) {
      query = query.or(`full_name.ilike.%${search}%,username.ilike.%${search}%,class_group.ilike.%${search}%,nis.ilike.%${search}%`);
    }

    if (role && role !== 'all') {
      if (role === 'user') {
        query = query.in('role', ['user', 'buyer', 'seller']);
      } else {
        query = query.eq('role', role as 'user' | 'admin' | 'buyer' | 'seller');
      }
    }

    if (classFilter && classFilter !== 'all') {
      if (classFilter.startsWith('grade:')) {
        const grade = classFilter.replace('grade:', '');
        query = query.ilike('class_group', `${grade} %`);
      } else {
        query = query.ilike('class_group', `%${classFilter}%`);
      }
    }

    if (verification === 'verified') {
      query = query.eq('is_verified', true);
    } else if (verification === 'unverified') {
      query = query.eq('is_verified', false);
    }

    if (status === 'suspended') {
      query = query.eq('is_suspended', true);
    } else if (status === 'active') {
      query = query.or('is_suspended.is.null,is_suspended.eq.false');
    }

    const orderCol = sortBy === 'last_app_version' ? 'last_app_version' : 'created_at';
    query = query.order(orderCol, { ascending: false, nullsFirst: false }).range(offset, offset + limit - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const rows = (data as ProfileRow[]) || [];
    const nisList = rows.map((r) => (r as any).nis).filter((n): n is string => Boolean(n && String(n).trim()));
    if (nisList.length > 0) {
      const { data: regData } = await (supabase as any)
        .from('student_registry')
        .select('nis, full_name')
        .in('nis', nisList);
      if (Array.isArray(regData)) {
        const regMap = new Map<string, string>(
          regData.map((item: { nis: string; full_name: string }) => [item.nis, item.full_name]),
        );
        for (const row of rows) {
          const nis = (row as any).nis as string | undefined;
          if (nis && regMap.has(nis)) {
            row.real_name = regMap.get(nis);
          }
        }
      }
    }

    return {
      data: rows,
      count: count ?? 0,
    };
  },

  /**
   * Menangguhkan (suspend) akun siswa yang melanggar batas aturan
   */
  async suspendUser(userId: string, reason: string, durationHours: number | null): Promise<void> {
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new Error('Alasan penangguhan akun wajib diisi.');
    }

    const untilDate =
      durationHours && durationHours > 0
        ? new Date(Date.now() + durationHours * 3600 * 1000).toISOString()
        : null;

    // Coba direct update terlebih dahulu
    const { data, error } = await supabase
      .from('profiles')
      .update({
        is_suspended: true,
        suspended_at: new Date().toISOString(),
        suspended_until: untilDate,
        suspend_reason: trimmedReason,
      })
      .eq('id', userId)
      .select();

    if (error || !data || data.length === 0) {
      // Fallback ke RPC ber-security definer
      const { error: rpcErr } = await (supabase.rpc as any)('admin_suspend_user', {
        target_user_id: userId,
        reason: trimmedReason,
        duration_hours: durationHours,
      });

      if (rpcErr) {
        throw new Error(
          rpcErr.message ||
            'Gagal menangguhkan akun pengguna. Jalankan SQL migration admin di Supabase SQL Editor.'
        );
      }
    }
  },

  /**
   * Memulihkan (unsuspend) akun siswa kembali aktif normal
   */
  async unsuspendUser(userId: string): Promise<void> {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        is_suspended: false,
        suspended_at: null,
        suspended_until: null,
        suspend_reason: null,
      })
      .eq('id', userId)
      .select();

    if (error || !data || data.length === 0) {
      const { error: rpcErr } = await (supabase.rpc as any)('admin_unsuspend_user', {
        target_user_id: userId,
      });

      if (rpcErr) {
        throw new Error(
          rpcErr.message ||
            'Gagal memulihkan akun pengguna. Jalankan SQL migration admin di Supabase SQL Editor.'
        );
      }
    }
  },

  /**
   * Menghapus akun pengguna/siswa secara permanen beserta semua postingan dan relasinya.
   * Username dan NIS akan dibebaskan kembali sehingga dapat digunakan oleh pengguna baru.
   */
  async deleteUser(userId: string): Promise<void> {
    // 1. Coba eksekusi melalui RPC admin_delete_user (Security Definer)
    const { error: rpcErr } = await (supabase.rpc as any)('admin_delete_user', {
      target_user_id: userId,
    });

    if (rpcErr) {
      console.error('RPC admin_delete_user gagal:', rpcErr);

      // Deteksi jika fungsi RPC belum terpasang di database Supabase
      const isMissingRpc = rpcErr?.code === 'PGRST202' || (rpcErr?.code === '42883' && rpcErr?.message?.includes('admin_delete_user'));
      
      let userFriendlyMsg = rpcErr?.message || 'Gagal menghapus akun pengguna.';
      if (isMissingRpc) {
        userFriendlyMsg = 'Fungsi database "admin_delete_user" belum dibuat di Supabase. Jalankan file migrasi "supabase_admin_remove_account_feature.sql" di Supabase SQL Editor.';
      } else if (rpcErr?.message) {
        userFriendlyMsg = `Gagal menghapus akun (${rpcErr.code || 'DB_ERROR'}): ${rpcErr.message}${rpcErr.hint ? ` - ${rpcErr.hint}` : ''}`;
      }

      throw new Error(userFriendlyMsg);
    }
  },

  /**
   * Mengubah role profile (user, admin)
   */
  async updateProfileRole(userId: string, newRole: 'user' | 'admin' | 'buyer' | 'seller'): Promise<void> {
    // 1. Coba lewat RPC SECURITY DEFINER terlebih dahulu (mencegah RLS recursion saat demote admin -> user)
    const { error: rpcErr } = await (supabase.rpc as any)('admin_update_profile_role', {
      target_user_id: userId,
      new_role: newRole,
    });

    if (!rpcErr) {
      return;
    }

    // 2. Fallback jika function RPC belum terpasang (PGRST202: function not found)
    console.warn('[adminService] RPC admin_update_profile_role gagal/tidak ditemukan, mencoba fallback direct update:', rpcErr);
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', userId)
      .select();

    if (error) {
      throw new Error(`Gagal mengubah role: ${error.message}`);
    }

    if (!data || data.length === 0) {
      throw new Error(
        'Gagal mengubah role akun. Kemungkinan terhalang aturan RLS Supabase. Harap jalankan SQL migration supabase_fix_role_toggle_rpc.sql di Supabase SQL Editor.'
      );
    }
  },

  /**
   * Toggle status verifikasi siswa (official badge)
   */
  async toggleVerification(userId: string, isVerified: boolean): Promise<void> {
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_verified: isVerified })
      .eq('id', userId)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      const { error: rpcErr } = await (supabase.rpc as any)('admin_toggle_verification', {
        target_user_id: userId,
        new_status: isVerified,
      });
      if (rpcErr) {
        throw new Error(
          'Gagal verifikasi: Terhalang Supabase RLS. Jalankan SQL Migration Admin di Supabase SQL Editor.'
        );
      }
    }
  },

  /**
   * Verifikasi massal dalam 1 batch query tunggal (fallback ke RPC jika terhalang RLS)
   */
  async bulkVerifyUsers(userIds: string[], isVerified: boolean): Promise<void> {
    if (userIds.length === 0) return;
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_verified: isVerified })
      .in('id', userIds)
      .select('id');

    if (!error && data && data.length > 0) return;

    await Promise.all(userIds.map((id) => this.toggleVerification(id, isVerified)));
  },

  /**
   * Suspend / Ban massal dalam 1 batch query tunggal (fallback ke RPC jika terhalang RLS)
   */
  async bulkSuspendUsers(
    userIds: string[],
    reason: string,
    durationHours: number | null
  ): Promise<void> {
    if (userIds.length === 0) return;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new Error('Alasan penangguhan akun wajib diisi.');
    }

    const untilDate =
      durationHours && durationHours > 0
        ? new Date(Date.now() + durationHours * 3600 * 1000).toISOString()
        : null;

    const { data, error } = await supabase
      .from('profiles')
      .update({
        is_suspended: true,
        suspended_at: new Date().toISOString(),
        suspended_until: untilDate,
        suspend_reason: trimmedReason,
      })
      .in('id', userIds)
      .select('id');

    if (!error && data && data.length > 0) return;

    await Promise.all(userIds.map((id) => this.suspendUser(id, trimmedReason, durationHours)));
  },

  /**
   * Pulihkan (unsuspend / unban) massal dalam 1 batch query tunggal
   */
  async bulkUnsuspendUsers(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    const { data, error } = await supabase
      .from('profiles')
      .update({
        is_suspended: false,
        suspended_at: null,
        suspended_until: null,
        suspend_reason: null,
      })
      .in('id', userIds)
      .select('id');

    if (!error && data && data.length > 0) return;

    await Promise.all(userIds.map((id) => this.unsuspendUser(id)));
  },

  /**
   * Hapus akun massal melalui RPC admin_delete_user
   */
  async bulkDeleteUsers(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    await Promise.all(userIds.map((id) => this.deleteUser(id)));
  },

  /**
   * Toggle izin penggunaan maskot siswa (mascot flair)
   */
  async toggleMascotAccess(userId: string, canUseMascot: boolean): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ can_use_mascot: canUseMascot })
      .eq('id', userId);

    if (error) throw error;
  },

  /**
   * Mengambil daftar postingan feed untuk moderasi
   */
  async getMarketPosts(params?: {
    search?: string;
    postType?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: (MarketPostRow & { seller?: ProfileRow | null })[]; count: number }> {
    const { search = '', postType = 'all', limit = 15, offset = 0 } = params || {};

    let query = supabase.from('market_posts').select('*, seller:seller_id(*)', { count: 'exact' });

    if (search.trim()) {
      query = query.or(`title.ilike.%${search}%,caption.ilike.%${search}%,category.ilike.%${search}%`);
    }

    if (postType && postType !== 'all') {
      query = query.eq('post_type', postType as 'thread' | 'product');
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      data: (data as (MarketPostRow & { seller?: ProfileRow | null })[]) || [],
      count: count ?? 0,
    };
  },

  /**
   * Takedown / Delete postingan feed
   */
  async deleteMarketPost(postId: string): Promise<void> {
    const { data, error } = await supabase
      .from('market_posts')
      .delete()
      .eq('id', postId)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      const { error: rpcErr } = await (supabase.rpc as any)('admin_delete_post', {
        target_post_id: postId,
      });
      if (rpcErr) {
        throw new Error(
          'Gagal menghapus postingan: Terhalang Supabase RLS. Jalankan SQL Migration Admin di Supabase SQL Editor.'
        );
      }
    }
  },

  /**
   * Mengambil semua titik temu COD SMKN 8
   */
  async getMeetingPoints(): Promise<SchoolMeetingPointRow[]> {
    const { data, error } = await supabase
      .from('school_meeting_points')
      .select('*')
      .order('floor', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        throw new Error(
          'Tabel database "school_meeting_points" belum dibuat. Jalankan skrip "supabase_school_meeting_points_feature.sql" di Supabase SQL Editor.'
        );
      }
      throw error;
    }
    return (data as SchoolMeetingPointRow[]) || [];
  },

  /**
   * Menambah titik temu COD baru
   */
  async createMeetingPoint(point: {
    floor: number;
    name: string;
    area_category: string;
    description?: string | null;
    coordinates_x: number;
    coordinates_y: number;
    is_active?: boolean;
  }): Promise<SchoolMeetingPointRow> {
    const { data, error } = await supabase
      .from('school_meeting_points')
      .insert({
        id: crypto.randomUUID(),
        floor: point.floor,
        name: point.name,
        area_category: point.area_category,
        description: point.description ?? null,
        coordinates_x: point.coordinates_x,
        coordinates_y: point.coordinates_y,
        is_active: point.is_active ?? true,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '42501' || error.message?.includes('row-level security')) {
        throw new Error(
          'Akses ditolak (RLS): Akun Anda belum memiliki izin menambah titik COD atau kebijakan RLS belum disetel. Jalankan "supabase_school_meeting_points_feature.sql" di Supabase SQL Editor.'
        );
      }
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        throw new Error(
          'Tabel "school_meeting_points" belum dibuat di Supabase. Jalankan skrip "supabase_school_meeting_points_feature.sql" di Supabase SQL Editor.'
        );
      }
      throw new Error(`Gagal menambah titik COD (${error.code || 'DB_ERROR'}): ${error.message}`);
    }
    return data as SchoolMeetingPointRow;
  },

  /**
   * Mengubah titik temu COD
   */
  async updateMeetingPoint(
    id: string,
    updates: Partial<{
      floor: number;
      name: string;
      area_category: string;
      description: string | null;
      coordinates_x: number;
      coordinates_y: number;
      is_active: boolean;
    }>
  ): Promise<SchoolMeetingPointRow> {
    const { data, error } = await supabase
      .from('school_meeting_points')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === '42501' || error.message?.includes('row-level security')) {
        throw new Error(
          'Akses ditolak (RLS): Kebijakan RLS membatasi pengubahan titik COD. Jalankan "supabase_school_meeting_points_feature.sql" di Supabase SQL Editor.'
        );
      }
      throw new Error(`Gagal mengubah titik COD (${error.code || 'DB_ERROR'}): ${error.message}`);
    }
    return data as SchoolMeetingPointRow;
  },

  /**
   * Menghapus titik temu COD
   */
  async deleteMeetingPoint(id: string): Promise<void> {
    const { error } = await supabase
      .from('school_meeting_points')
      .delete()
      .eq('id', id);

    if (error) {
      if (error.code === '42501' || error.message?.includes('row-level security')) {
        throw new Error(
          'Akses ditolak (RLS): Kebijakan RLS membatasi penghapusan titik COD. Jalankan "supabase_school_meeting_points_feature.sql" di Supabase SQL Editor.'
        );
      }
      throw new Error(`Gagal menghapus titik COD (${error.code || 'DB_ERROR'}): ${error.message}`);
    }
  },

  /**
   * Pencarian global live lintas entitas (profiles, market_posts, school_meeting_points)
   */
  async searchGlobal(query: string): Promise<GlobalSearchResult> {
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      return { users: [], posts: [], spots: [] };
    }

    try {
      const [usersRes, registryRes, postsRes, spotsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, username, nis, avatar_url, role, class_group, created_at')
          .or(`full_name.ilike.%${cleanQuery}%,username.ilike.%${cleanQuery}%,nis.ilike.%${cleanQuery}%,class_group.ilike.%${cleanQuery}%`)
          .limit(6),
        (supabase as any)
          .from('student_registry')
          .select('nis, full_name, class_group, claimed_profile:profiles!claimed_by(id, full_name, username, nis, avatar_url, role, class_group, created_at)')
          .or(`full_name.ilike.%${cleanQuery}%,nis.ilike.%${cleanQuery}%`)
          .not('claimed_by', 'is', null)
          .limit(6),
        supabase
          .from('market_posts')
          .select(`
            id,
            title,
            caption,
            post_type,
            price,
            images,
            category,
            created_at,
            seller:seller_id (
              id,
              full_name,
              username,
              avatar_url,
              role
            )
          `)
          .or(`title.ilike.%${cleanQuery}%,caption.ilike.%${cleanQuery}%,category.ilike.%${cleanQuery}%`)
          .limit(4),
        supabase
          .from('school_meeting_points')
          .select('id, name, floor, area_category, description, coordinates_x, coordinates_y, is_active')
          .or(`name.ilike.%${cleanQuery}%,area_category.ilike.%${cleanQuery}%`)
          .limit(4),
      ]);

      const userMap = new Map<string, ProfileRow & { official_name?: string }>();
      for (const u of (usersRes.data as ProfileRow[]) || []) {
        userMap.set(u.id, u);
      }
      for (const reg of (registryRes.data as any[]) || []) {
        const cp = reg.claimed_profile as ProfileRow | null;
        if (cp && cp.id) {
          const existing = userMap.get(cp.id);
          userMap.set(cp.id, {
            ...(existing || cp),
            nis: cp.nis || reg.nis,
            class_group: cp.class_group || reg.class_group,
            official_name: reg.full_name,
          });
        }
      }

      return {
        users: Array.from(userMap.values()).slice(0, 6),
        posts: (postsRes.data as (MarketPostRow & { seller?: ProfileRow | null })[]) || [],
        spots: (spotsRes.data as SchoolMeetingPointRow[]) || [],
      };
    } catch (err) {
      console.error('Error in searchGlobal:', err);
      return { users: [], posts: [], spots: [] };
    }
  },

  /**
   * Mengambil data laporan konten dari database Supabase (dengan proyeksi kolom teroptimasi & pagination)
   */
  async getContentReports(limit = 100): Promise<ContentReportWithDetails[]> {
    try {
      const { data: dbReports, error: repErr } = await (supabase as any)
        .from('content_reports')
        .select(`
          id,
          post_id,
          reporter_id,
          reason,
          details,
          status,
          created_at,
          resolved_at,
          resolved_by,
          reporter:reporter_id (
            id,
            full_name,
            username,
            avatar_url,
            role,
            class_group
          ),
          post:post_id (
            id,
            title,
            caption,
            price,
            images,
            category,
            created_at,
            seller:seller_id (
              id,
              full_name,
              username,
              avatar_url,
              role
            )
          )
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (!repErr && dbReports) {
        return dbReports as ContentReportWithDetails[];
      }
      return [];
    } catch (e) {
      console.warn('Gagal mengambil content_reports dari database:', e);
      return [];
    }
  },

  /**
   * Mengambil cuplikan notifikasi laporan yang berstatus 'pending' (super ringan untuk AdminHeader)
   */
  async getPendingReportNotifications(limit = 5): Promise<{
    notifications: {
      id: string;
      reason: string;
      details: string | null;
      created_at: string;
      reporterUsername: string | null;
    }[];
    pendingCount: number;
  }> {
    try {
      const { data, count, error } = await (supabase as any)
        .from('content_reports')
        .select(
          `
          id,
          reason,
          details,
          created_at,
          reporter:reporter_id (
            username,
            full_name
          )
        `,
          { count: 'exact' }
        )
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error || !data) {
        return { notifications: [], pendingCount: 0 };
      }

      const formatted = (data as any[]).map((r) => ({
        id: r.id,
        reason: r.reason,
        details: r.details,
        created_at: r.created_at,
        reporterUsername: r.reporter?.username || r.reporter?.full_name || 'siswa',
      }));

      return {
        notifications: formatted,
        pendingCount: count ?? formatted.length,
      };
    } catch (e) {
      console.warn('Gagal mengambil pending notifications:', e);
      return { notifications: [], pendingCount: 0 };
    }
  },

  /**
   * Mengupdate status laporan di database Supabase
   */
  async updateReportStatus(
    reportId: string,
    status: 'pending' | 'resolved' | 'dismissed',
    adminUserId?: string
  ): Promise<void> {
    try {
      const { error } = await (supabase as any)
        .from('content_reports')
        .update({
          status,
          resolved_at: status !== 'pending' ? new Date().toISOString() : null,
          resolved_by: status !== 'pending' ? adminUserId ?? null : null,
        })
        .eq('id', reportId);

      if (error) {
        // Coba panggil RPC jika RLS membatasi
        await (supabase.rpc as any)('admin_update_report_status', {
          target_report_id: reportId,
          new_status: status,
          admin_user_id: adminUserId,
        });
      }
    } catch (e) {
      console.warn('Update report status fallback:', e);
    }
  },

  /**
   * Mengirim broadcast notifikasi sistem ke pengguna (semua atau target tertentu)
   */
  async sendBroadcastNotification(payload: {
    title: string;
    message: string;
    targetType: 'all' | 'specific_role' | 'specific_class' | 'single_user';
    targetRole?: string;
    targetClass?: string;
    targetUserId?: string;
    soundUrl?: string; // Mock custom sound url / name
    adminId?: string;
    actionUrl?: string;
    actionType?: 'none' | 'update_app' | 'external_url' | 'post_link';
    actionButtonLabel?: string;
  }): Promise<{
    successCount: number;
    targetCount: number;
    fcmSentCount: number;
    fcmFailedCount: number;
    totalTokensFound: number;
  }> {
    try {
      // 1. Ambil target user ID
      let query = supabase.from('profiles').select('id');
      if (payload.targetType === 'single_user' && payload.targetUserId) {
        query = query.eq('id', payload.targetUserId);
      } else if (payload.targetType === 'specific_class' && payload.targetClass) {
        if (payload.targetClass.startsWith('grade:')) {
          const grade = payload.targetClass.replace('grade:', '');
          query = query.ilike('class_group', `${grade} %`);
        } else {
          query = query.ilike('class_group', `%${payload.targetClass}%`);
        }
      } else if (payload.targetType === 'specific_role' && payload.targetRole) {
        if (payload.targetRole === 'user') {
          query = query.in('role', ['user', 'buyer', 'seller']);
        } else {
          query = query.eq('role', payload.targetRole as any);
        }
      }

      const { data: users, error: userError } = await query;
      if (userError) throw userError;
      if (!users || users.length === 0) {
        return {
          successCount: 0,
          targetCount: 0,
          fcmSentCount: 0,
          fcmFailedCount: 0,
          totalTokensFound: 0,
        };
      }

      // 2. Siapkan records notifikasi untuk diinsert secara batch
      const rows = users.map((u) => ({
        user_id: u.id,
        actor_id: payload.adminId || null,
        type: 'system',
        title: payload.title,
        message: payload.message,
        action_url: payload.actionUrl || null,
        action_type: payload.actionType || 'none',
        sound: payload.soundUrl || 'snaps_update',
        is_read: false,
      }));

      const chunkSize = 100;
      let totalInserted = 0;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const { error: insertError } = await (supabase as any)
          .from('notifications')
          .insert(chunk);
        if (insertError) {
          console.warn('Batch insert chunk error:', insertError);
        } else {
          totalInserted += chunk.length;
        }
      }

      // 3. Ambil Device Token FCM siswa dan kirimkan push ke Google Firebase Gateway
      let fcmSentCount = 0;
      let fcmFailedCount = 0;
      let totalTokensFound = 0;
      try {
        const userIds = users.map((u) => u.id);
        const { data: fcmRows, error: tokenFetchError } = await (supabase as any)
          .from('user_fcm_tokens')
          .select('fcm_token')
          .in('user_id', userIds);

        if (tokenFetchError) {
          console.warn('Gagal membaca tabel user_fcm_tokens:', tokenFetchError);
        }

        if (fcmRows && fcmRows.length > 0) {
          const rawTokens = fcmRows
            .map((r: any) => (typeof r.fcm_token === 'string' ? r.fcm_token.trim() : ''))
            .filter((t: string) => t.length > 10);

          // Deduplikasi token agar satu perangkat tidak menerima pesan berulang kali
          const uniqueTokens = Array.from(new Set<string>(rawTokens));

          totalTokensFound = uniqueTokens.length;
          if (uniqueTokens.length > 0) {
            const { adminFcmService } = await import('./adminFcmService');
            const fcmRes = await adminFcmService.sendPushNotificationToTokens({
              tokens: uniqueTokens,
              title: payload.title,
              message: payload.message,
              actionType: payload.actionType,
              actionUrl: payload.actionUrl,
              actionButtonLabel: payload.actionButtonLabel,
              sound: payload.soundUrl || 'snaps_update',
            });
            fcmSentCount = fcmRes.success;
            fcmFailedCount = fcmRes.failed;
          }
        }
      } catch (fcmErr) {
        console.warn('FCM dispatch warning (notifikasi database tetap berhasil):', fcmErr);
      }

      return {
        successCount: totalInserted,
        targetCount: users.length,
        fcmSentCount,
        fcmFailedCount,
        totalTokensFound,
      };
    } catch (err: any) {
      console.error('sendBroadcastNotification failed:', err);
      throw new Error(err?.message || 'Gagal mengirim notifikasi broadcast');
    }
  },

  /**
   * Mengambil riwayat pengiriman notifikasi broadcast terkini yang dikelompokkan per sesi siaran.
   * Setiap kali broadcast dikirim ke banyak orang, riwayat menggabungkannya menjadi 1 card
   * dengan jumlah penerima (recipientCount), bukan spam kartu duplikat.
   */
  async getBroadcastHistory(limit = 20): Promise<any[]> {
    try {
      const { data, error } = await (supabase as any)
        .from('notifications')
        .select('id, title, message, type, created_at, action_type, action_url, user_id, actor:actor_id (full_name, username)')
        .eq('type', 'system')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error || !data || data.length === 0) return [];

      // Grouping notifikasi yang memiliki title & message yang sama dalam rentang waktu yang berdekatan (selisih <= 15 detik)
      const grouped: any[] = [];
      data.forEach((item: any) => {
        const itemTime = new Date(item.created_at).getTime();
        const existingGroup = grouped.find((g) => {
          const groupTime = new Date(g.created_at).getTime();
          const isSameContent = g.title === item.title && g.message === item.message;
          const isSameBatch = Math.abs(groupTime - itemTime) <= 15000; // dalam 15 detik yang sama
          return isSameContent && isSameBatch;
        });

        if (existingGroup) {
          existingGroup.recipientCount += 1;
        } else {
          grouped.push({
            ...item,
            recipientCount: 1,
          });
        }
      });

      return grouped.slice(0, limit);
    } catch (e) {
      console.warn('Failed getBroadcastHistory:', e);
      return [];
    }
  },

  /**
   * Menghapus seluruh riwayat broadcast notifikasi sistem
   */
  async deleteAllBroadcastHistory(): Promise<void> {
    try {
      const { error } = await (supabase as any)
        .from('notifications')
        .delete()
        .eq('type', 'system');

      if (error) {
        throw error;
      }
    } catch (e: any) {
      console.error('Failed deleteAllBroadcastHistory:', e);
      throw new Error(e?.message || 'Gagal menghapus seluruh riwayat broadcast.');
    }
  },

  /**
   * Subscribe ke event realtime perubahan laporan konten (INSERT, UPDATE, DELETE)
   */
  subscribeToContentReports(onChange: (payload: any) => void): RealtimeChannel {
    const channelId = `admin-reports-${Math.random().toString(36).substring(2, 8)}`;
    return supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'content_reports',
        },
        (payload) => onChange(payload)
      )
      .subscribe();
  },

  /**
   * Subscribe ke event realtime postingan market (misal takedown atau post baru)
   */
  subscribeToMarketPosts(onChange: (payload: any) => void): RealtimeChannel {
    const channelId = `admin-posts-${Math.random().toString(36).substring(2, 8)}`;
    return supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'market_posts',
        },
        (payload) => onChange(payload)
      )
      .subscribe();
  },

  /**
   * Unsubscribe channel Supabase Realtime secara aman
   */
  async unsubscribeChannel(channel: RealtimeChannel): Promise<void> {
    try {
      await supabase.removeChannel(channel);
    } catch (e) {
      console.warn('Failed to remove channel:', e);
    }
  },

  /**
   * Mengambil data konfigurasi batas pendaftaran dan daftar perangkat unik
   */
  async getDeviceSecurityData(): Promise<DeviceSecurityData> {
    try {
      const { data, error } = await (supabase.rpc as any)('admin_get_device_security_data');
      if (!error && data) {
        return {
          settings: {
            enabled: data.settings?.enabled ?? true,
            max_accounts: data.settings?.max_accounts ?? 3,
          },
          total_devices: data.total_devices || 0,
          whitelisted_count: data.whitelisted_count || 0,
          blocked_count: data.blocked_count || 0,
          devices: Array.isArray(data.devices) ? data.devices : [],
        };
      }
    } catch (e) {
      console.warn('RPC admin_get_device_security_data unavailable, fallback to direct query:', e);
    }

    // Fallback direct table query
    try {
      const { data: settingsRow } = await (supabase as any)
        .from('app_security_settings')
        .select('value')
        .eq('key', 'device_registration_limit')
        .maybeSingle();

      const settings: DeviceSecuritySettings = {
        enabled: settingsRow?.value?.enabled ?? true,
        max_accounts: settingsRow?.value?.max_accounts ?? 3,
      };

      const { data: rawDevices, error: devErr } = await (supabase as any)
        .from('device_registrations')
        .select('*')
        .order('created_at', { ascending: false });

      if (devErr || !rawDevices) {
        return {
          settings,
          total_devices: 0,
          whitelisted_count: 0,
          blocked_count: 0,
          devices: [],
        };
      }

      // Client-side grouping fallback
      const map = new Map<string, DeviceRecordRow>();
      rawDevices.forEach((r: any) => {
        const existing = map.get(r.device_id);
        const uname = r.username || 'user';
        if (existing) {
          if (!existing.accounts.includes(uname)) {
            existing.accounts.push(uname);
            existing.account_count = existing.accounts.length;
          }
          if (r.is_whitelisted) existing.is_whitelisted = true;
          if (r.is_blocked) existing.is_blocked = true;
          if (new Date(r.created_at) > new Date(existing.last_registered_at)) {
            existing.last_registered_at = r.created_at;
          }
          if (new Date(r.created_at) < new Date(existing.first_registered_at)) {
            existing.first_registered_at = r.created_at;
          }
        } else {
          map.set(r.device_id, {
            device_id: r.device_id,
            device_model: r.device_model || 'Unknown Device',
            account_count: 1,
            accounts: [uname],
            is_whitelisted: !!r.is_whitelisted,
            is_blocked: !!r.is_blocked,
            notes: r.notes || null,
            first_registered_at: r.created_at,
            last_registered_at: r.created_at,
          });
        }
      });

      const devices = Array.from(map.values());
      const whitelistedCount = devices.filter((d) => d.is_whitelisted).length;
      const blockedCount = devices.filter((d) => d.is_blocked).length;

      return {
        settings,
        total_devices: devices.length,
        whitelisted_count: whitelistedCount,
        blocked_count: blockedCount,
        devices,
      };
    } catch (err: any) {
      console.error('Failed getDeviceSecurityData:', err);
      return {
        settings: { enabled: true, max_accounts: 3 },
        total_devices: 0,
        whitelisted_count: 0,
        blocked_count: 0,
        devices: [],
      };
    }
  },

  /**
   * Memperbarui konfigurasi global: Saklar On/Off & Batas Maksimal Akun per HP
   */
  async updateDeviceSecuritySettings(enabled: boolean, maxAccounts: number): Promise<boolean> {
    try {
      const { error } = await (supabase.rpc as any)('admin_update_device_security_settings', {
        p_enabled: enabled,
        p_max_accounts: maxAccounts,
      });

      if (!error) return true;

      // Fallback direct update
      const { error: directErr } = await (supabase as any)
        .from('app_security_settings')
        .upsert({
          key: 'device_registration_limit',
          value: { enabled, max_accounts: maxAccounts },
          updated_at: new Date().toISOString(),
        });

      if (directErr) throw directErr;
      return true;
    } catch (e: any) {
      console.error('Failed updateDeviceSecuritySettings:', e);
      throw new Error(e?.message || 'Gagal menyimpan pengaturan keamanan perangkat.');
    }
  },

  /**
   * Mengubah status whitelist perangkat (VIP / Bebas Batas Kuota)
   */
  async toggleDeviceWhitelist(deviceId: string, status: boolean): Promise<boolean> {
    try {
      const { error } = await (supabase.rpc as any)('admin_toggle_device_whitelist', {
        target_device_id: deviceId,
        target_status: status,
      });

      if (!error) return true;

      const { error: directErr } = await (supabase as any)
        .from('device_registrations')
        .update({ is_whitelisted: status })
        .eq('device_id', deviceId);

      if (directErr) throw directErr;
      return true;
    } catch (e: any) {
      console.error('Failed toggleDeviceWhitelist:', e);
      throw new Error(e?.message || 'Gagal mengubah status whitelist perangkat.');
    }
  },

  /**
   * Mengubah status blokir perangkat dari pendaftaran akun baru
   */
  async toggleDeviceBlock(deviceId: string, status: boolean): Promise<boolean> {
    try {
      const { error } = await (supabase.rpc as any)('admin_toggle_device_block', {
        target_device_id: deviceId,
        target_status: status,
      });

      if (!error) return true;

      const { error: directErr } = await (supabase as any)
        .from('device_registrations')
        .update({ is_blocked: status })
        .eq('device_id', deviceId);

      if (directErr) throw directErr;
      return true;
    } catch (e: any) {
      console.error('Failed toggleDeviceBlock:', e);
      throw new Error(e?.message || 'Gagal mengubah status blokir perangkat.');
    }
  },

  /**
   * Mereset riwayat pendaftaran perangkat sehingga kuotanya kembali jadi 0
   */
  async resetDeviceQuota(deviceId: string): Promise<boolean> {
    try {
      const { error } = await (supabase.rpc as any)('admin_reset_device_quota', {
        target_device_id: deviceId,
      });

      if (!error) return true;

      const { error: directErr } = await (supabase as any)
        .from('device_registrations')
        .delete()
        .eq('device_id', deviceId);

      if (directErr) throw directErr;
      return true;
    } catch (e: any) {
      console.error('Failed resetDeviceQuota:', e);
      throw new Error(e?.message || 'Gagal mereset kuota perangkat.');
    }
  },

  /**
   * [SNAPS-63] Mengambil daftar peringatan anomali keamanan perangkat:
   * 1. NIS terhubung dengan > 3 perangkat aktif
   * 2. NIS mengalami > 3 kali salah password dalam 24 jam terakhir
   */
  async getSecurityAlerts(): Promise<DeviceSecurityAlertsData> {
    try {
      const { data, error } = await (supabase.rpc as any)('admin_get_security_alerts');
      if (!error && data) {
        return {
          total_alerts: data.total_alerts || 0,
          alerts: Array.isArray(data.alerts) ? data.alerts : [],
          policy: data.policy || { max_devices_per_nis: 3, failed_threshold: 3 },
        };
      }
    } catch (err) {
      console.warn('RPC admin_get_security_alerts failed, fallback to empty alerts:', err);
    }

    return {
      total_alerts: 0,
      alerts: [],
      policy: { max_devices_per_nis: 3, failed_threshold: 3 },
    };
  },

  /**
   * [SNAPS-63] Mengambil detail perangkat dan log aktivitas berdasarkan target NIS
   */
  async getNisDeviceDetails(targetNis: string): Promise<NisDeviceDetailsData> {
    const cleanNis = targetNis.trim();
    if (!cleanNis) {
      return { student: null, devices: [], recent_logs: [] };
    }

    try {
      const { data, error } = await (supabase.rpc as any)('admin_get_nis_device_details', {
        target_nis: cleanNis,
      });

      if (!error && data) {
        return {
          student: data.student || null,
          devices: Array.isArray(data.devices) ? data.devices : [],
          recent_logs: Array.isArray(data.recent_logs) ? data.recent_logs : [],
        };
      }
    } catch (err) {
      console.warn('RPC admin_get_nis_device_details failed, using direct query fallback:', err);
    }

    // Direct table query fallback
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('nis, full_name, username, class_group')
        .eq('nis', cleanNis)
        .maybeSingle();

      const { data: bindings } = await (supabase as any)
        .from('nis_device_bindings')
        .select('*')
        .eq('nis', cleanNis)
        .order('last_used_at', { ascending: false });

      const { data: logs } = await (supabase as any)
        .from('device_auth_logs')
        .select('*')
        .eq('nis', cleanNis)
        .order('created_at', { ascending: false })
        .limit(20);

      return {
        student: profile as any,
        devices: (bindings || []) as NisDeviceBindingRow[],
        recent_logs: (logs || []) as DeviceAuthLogRow[],
      };
    } catch (e: any) {
      console.error('Failed getNisDeviceDetails direct fallback:', e);
      return { student: null, devices: [], recent_logs: [] };
    }
  },

  /**
   * [SNAPS-63] Unlink perangkat fisik dari suatu NIS (ketika siswa melapor ganti HP / hilang)
   */
  async unlinkNisDevice(nis: string, deviceId: string): Promise<boolean> {
    try {
      const { error } = await (supabase.rpc as any)('admin_unlink_nis_device', {
        p_nis: nis,
        p_device_id: deviceId,
      });

      if (!error) return true;

      // Fallback direct update
      const { error: directErr } = await (supabase as any)
        .from('nis_device_bindings')
        .update({
          is_unlinked: true,
          unlinked_at: new Date().toISOString(),
        })
        .match({ nis, device_id: deviceId });

      if (directErr) throw directErr;
      return true;
    } catch (err: any) {
      console.error('Failed unlinkNisDevice:', err);
      throw new Error(err?.message || 'Gagal memutuskan tautan perangkat.');
    }
  },

  /**
   * [SNAPS-63] Subscribe realtime ke log autentikasi perangkat
   */
  subscribeToDeviceSecurityAlerts(onUpdate: () => void): RealtimeChannel {
    const channelId = `admin-sec-alerts-${Math.random().toString(36).substring(2, 9)}`;
    return supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'device_auth_logs' },
        () => onUpdate()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'nis_device_bindings' },
        () => onUpdate()
      )
      .subscribe();
  },

  /**
   * Mengambil daftar master buku induk siswa (student_registry)
   */
  async getStudentRegistry(options?: {
    search?: string;
    classGroup?: string;
    status?: 'all' | 'claimed' | 'unclaimed';
    limit?: number;
    offset?: number;
  }): Promise<{ data: StudentRegistryRow[]; count: number }> {
    try {
      let query = (supabase as any)
        .from('student_registry')
        .select('*, claimed_profile:profiles!claimed_by(*)', { count: 'exact' });

      if (options?.search && options.search.trim()) {
        const cleanSearch = options.search.trim();
        query = query.or(`nis.ilike.%${cleanSearch}%,full_name.ilike.%${cleanSearch}%`);
      }

      if (options?.classGroup && options.classGroup !== 'all') {
        query = query.eq('class_group', options.classGroup);
      }

      if (options?.status === 'claimed') {
        query = query.eq('is_claimed', true);
      } else if (options?.status === 'unclaimed') {
        query = query.eq('is_claimed', false);
      }

      query = query.order('nis', { ascending: true });

      if (typeof options?.offset === 'number' && typeof options?.limit === 'number') {
        query = query.range(options.offset, options.offset + options.limit - 1);
      } else if (typeof options?.limit === 'number') {
        query = query.limit(options.limit);
      }

      const { data, count, error } = await query;
      if (error) throw error;

      return {
        data: (data || []) as StudentRegistryRow[],
        count: count ?? 0,
      };
    } catch (err: any) {
      console.error('Failed getStudentRegistry:', err);
      throw new Error(err?.message || 'Gagal memuat master buku induk siswa.');
    }
  },

  /**
   * Mengambil statistik ringkas status keterisian master NIS siswa
   */
  async getStudentRegistryStats(): Promise<StudentRegistryStats> {
    try {
      const [totalRes, claimedRes] = await Promise.all([
        (supabase as any).from('student_registry').select('*', { count: 'exact', head: true }),
        (supabase as any)
          .from('student_registry')
          .select('*', { count: 'exact', head: true })
          .eq('is_claimed', true),
      ]);

      const total = totalRes.count ?? 0;
      const claimed = claimedRes.count ?? 0;
      return {
        total,
        claimed,
        unclaimed: Math.max(0, total - claimed),
      };
    } catch (err: any) {
      console.error('Failed getStudentRegistryStats:', err);
      return { total: 0, claimed: 0, unclaimed: 0 };
    }
  },

  /**
   * Menambahkan satu data siswa ke master buku induk
   */
  async addStudent(student: {
    nis: string;
    full_name: string;
    class_group: string;
  }): Promise<StudentRegistryRow> {
    try {
      const cleanNis = student.nis.trim();
      const cleanName = student.full_name.trim();
      const cleanClass = student.class_group.trim();

      if (!cleanNis || !cleanName || !cleanClass) {
        throw new Error('NIS, Nama Lengkap, dan Kelas/Jurusan wajib diisi.');
      }

      const { data, error } = await (supabase as any)
        .from('student_registry')
        .insert({
          nis: cleanNis,
          full_name: cleanName,
          class_group: cleanClass,
          is_claimed: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data as StudentRegistryRow;
    } catch (err: any) {
      console.error('Failed addStudent:', err);
      if (err?.code === '23505' || err?.message?.includes('duplicate key')) {
        throw new Error(`NIS ${student.nis} sudah terdaftar di buku induk.`);
      }
      throw new Error(err?.message || 'Gagal menambahkan data siswa.');
    }
  },

  /**
   * Impor massal data siswa ke master buku induk
   */
  async batchAddStudents(
    students: Array<{ nis: string; full_name: string; class_group: string }>
  ): Promise<{ inserted: number; errors: string[] }> {
    const errors: string[] = [];
    const validRows: Array<{ nis: string; full_name: string; class_group: string }> = [];

    students.forEach((s, idx) => {
      const cleanNis = s.nis?.toString().trim();
      const cleanName = s.full_name?.trim();
      const cleanClass = s.class_group?.trim();

      if (!cleanNis || !cleanName || !cleanClass) {
        errors.push(`Baris ${idx + 1}: Data tidak lengkap (NIS, Nama, atau Kelas kosong).`);
        return;
      }
      validRows.push({
        nis: cleanNis,
        full_name: cleanName,
        class_group: cleanClass,
      });
    });

    if (validRows.length === 0) {
      return { inserted: 0, errors };
    }

    try {
      // Upsert ignoring duplicate key conflicts or insert
      const { data, error } = await (supabase as any)
        .from('student_registry')
        .upsert(
          validRows.map((r) => ({
            ...r,
            is_claimed: false,
          })),
          { onConflict: 'nis', ignoreDuplicates: true }
        )
        .select();

      if (error) throw error;
      return {
        inserted: data?.length ?? validRows.length,
        errors,
      };
    } catch (err: any) {
      console.error('Failed batchAddStudents:', err);
      throw new Error(err?.message || 'Gagal melakukan impor massal siswa.');
    }
  },

  /**
   * Memperbarui informasi nama atau kelas siswa di buku induk
   */
  async updateStudent(
    nis: string,
    updates: { full_name?: string; class_group?: string }
  ): Promise<void> {
    try {
      const { error } = await (supabase as any)
        .from('student_registry')
        .update({
          ...(updates.full_name ? { full_name: updates.full_name.trim() } : {}),
          ...(updates.class_group ? { class_group: updates.class_group.trim() } : {}),
        })
        .eq('nis', nis);

      if (error) throw error;
    } catch (err: any) {
      console.error('Failed updateStudent:', err);
      throw new Error(err?.message || 'Gagal memperbarui data siswa.');
    }
  },

  /**
   * Menghapus NIS dari buku induk
   */
  async deleteStudent(nis: string): Promise<void> {
    try {
      const { error } = await (supabase as any)
        .from('student_registry')
        .delete()
        .eq('nis', nis);

      if (error) throw error;
    } catch (err: any) {
      console.error('Failed deleteStudent:', err);
      throw new Error(err?.message || 'Gagal menghapus data siswa dari buku induk.');
    }
  },

  /**
   * Melepas status klaim akun pada NIS (Reset Claim)
   */
  async resetStudentClaim(nis: string): Promise<void> {
    try {
      const { error } = await (supabase as any)
        .from('student_registry')
        .update({
          is_claimed: false,
          claimed_by: null,
          claimed_at: null,
        })
        .eq('nis', nis);

      if (error) throw error;
    } catch (err: any) {
      console.error('Failed resetStudentClaim:', err);
      throw new Error(err?.message || 'Gagal me-reset status klaim NIS.');
    }
  },

  /**
   * Mengubah / Menautkan NIS siswa ke profil pengguna dan sinkronisasi buku induk
   */
  async updateStudentNis(userId: string, newNis: string | null, oldNis?: string | null): Promise<void> {
    const cleanNewNis = newNis ? newNis.trim() : null;
    const cleanOldNis = oldNis ? oldNis.trim() : null;

    if (cleanNewNis && cleanNewNis === cleanOldNis) {
      return;
    }

    // 1. Jika ada NIS baru, pastikan tidak sedang diklaim oleh pengguna lain
    if (cleanNewNis) {
      const { data: existingProfile, error: profileErr } = await supabase
        .from('profiles')
        .select('id, full_name, username')
        .eq('nis', cleanNewNis)
        .neq('id', userId)
        .maybeSingle();

      if (profileErr) throw profileErr;
      if (existingProfile) {
        throw new Error(
          `NIS ${cleanNewNis} sudah digunakan oleh akun @${existingProfile.username || existingProfile.full_name} (${existingProfile.id.slice(0, 8)}...).`
        );
      }

      // Periksa status di student_registry
      const { data: registryRow } = await (supabase as any)
        .from('student_registry')
        .select('nis, is_claimed, claimed_by')
        .eq('nis', cleanNewNis)
        .maybeSingle();

      if (registryRow && registryRow.is_claimed && registryRow.claimed_by && registryRow.claimed_by !== userId) {
        throw new Error(
          `NIS ${cleanNewNis} di buku induk sudah tercatat diklaim oleh akun lain.`
        );
      }
    }

    // 2. Update kolom nis pada tabel profiles
    const { error: updateProfileErr } = await supabase
      .from('profiles')
      .update({ nis: cleanNewNis })
      .eq('id', userId);

    if (updateProfileErr) throw updateProfileErr;

    // 3. Lepaskan klaim NIS lama di student_registry jika ada
    if (cleanOldNis) {
      await (supabase as any)
        .from('student_registry')
        .update({
          is_claimed: false,
          claimed_by: null,
          claimed_at: null,
        })
        .eq('nis', cleanOldNis)
        .eq('claimed_by', userId);
    }

    // 4. Tandai klaim NIS baru di student_registry jika ada
    if (cleanNewNis) {
      await (supabase as any)
        .from('student_registry')
        .update({
          is_claimed: true,
          claimed_by: userId,
          claimed_at: new Date().toISOString(),
        })
        .eq('nis', cleanNewNis);
    }
  },

  /**
   * Mengambil detail klaim buku induk berdasarkan NIS atau User ID
   */
  async getStudentRegistryInfo(nisOrUserId: string): Promise<StudentRegistryRow | null> {
    try {
      let query = (supabase as any).from('student_registry').select('*');
      if (nisOrUserId.includes('-') && nisOrUserId.length >= 32) {
        query = query.eq('claimed_by', nisOrUserId);
      } else {
        query = query.eq('nis', nisOrUserId);
      }
      const { data, error } = await query.maybeSingle();
      if (error || !data) return null;
      return data as StudentRegistryRow;
    } catch {
      return null;
    }
  },

  /**
   * Mengambil versi rilis aplikasi terbaru dari tabel app_versions
   */
  async getLatestAppVersion(): Promise<{ versionName: string; versionCode: number; raw: string } | null> {
    try {
      const { data, error } = await (supabase as any)
        .from('app_versions')
        .select('version_name, version_code, is_active')
        .order('version_code', { ascending: false })
        .limit(1);

      if (error || !data || data.length === 0) return null;
      const row = data[0];
      const name = (row.version_name || '').trim();
      const code = Number(row.version_code) || 0;
      const raw = `v${name}+${code}`;
      return {
        versionName: name,
        versionCode: code,
        raw,
      };
    } catch (err) {
      console.warn('Failed getLatestAppVersion:', err);
      return null;
    }
  },
};
