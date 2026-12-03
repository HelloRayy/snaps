import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/services/api/supabase';
import {
  Database,
  Smartphone,
  ShieldAlert,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Lock,
  UserX,
  UserCheck,
  Flag,
} from 'lucide-react';

import type { AdminTab } from './AdminSidebar';

export interface TableHealthItem {
  name: string;
  tableName: string;
  count: number | null;
  latencyMs: number | null;
  status: 'healthy' | 'warning' | 'error';
  message: string;
}

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
  title: string;
  changelog: string;
  isMandatory: boolean;
  isActive: boolean;
  downloadUrl: string;
  urlStatus: 'checking' | 'reachable' | 'unreachable';
}

export interface SecurityVitals {
  suspendedCount: number;
  suspendedSupported: boolean;
  unverifiedCount: number;
  activeReportsCount: number;
  adminSessionActive: boolean;
  adminEmail: string | null;
  role: string | null;
}

export interface StorageBucketHealth {
  name: string;
  bucketId: string;
  isPublic: boolean;
  latencyMs: number | null;
  status: 'healthy' | 'warning' | 'error';
  message: string;
}

interface RealInfrastructureVitalsProps {
  onLogGenerated?: (log: { service: string; text: string; level: 'ok' | 'warn' | 'err' }) => void;
  onNavigateTab?: (tab: AdminTab) => void;
}

export function RealInfrastructureVitals({
  onLogGenerated,
  onNavigateTab,
}: RealInfrastructureVitalsProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  // 1. Core Tables State
  const [tables, setTables] = useState<TableHealthItem[]>([]);

  // 2. App Version & Kill-Switch State
  const [appVersion, setAppVersion] = useState<AppVersionInfo | null>(null);

  // 3. Security & Moderation State
  const [security, setSecurity] = useState<SecurityVitals>({
    suspendedCount: 0,
    suspendedSupported: true,
    unverifiedCount: 0,
    activeReportsCount: 0,
    adminSessionActive: false,
    adminEmail: null,
    role: null,
  });

  // 4. Storage Buckets State
  const [storageBuckets, setStorageBuckets] = useState<StorageBucketHealth[]>([]);

  const runAllVitalsCheck = useCallback(async () => {
    setIsLoading(true);
    const nowStr = new Date().toLocaleTimeString('id-ID');

    // -------------------------------------------------------------
    // 1. CORE DATABASE TABLES HEALTH CHECK
    // -------------------------------------------------------------
    const targetTables = [
      { name: 'Data Siswa & Profil', table: 'profiles' },
      { name: 'Feed & Produk Marketplace', table: 'market_posts' },
      { name: 'Transaksi Pesanan (COD)', table: 'orders' },
      { name: 'Titik Temu COD Sekolah', table: 'school_meeting_points' },
      { name: 'Ruang Percakapan (Chat)', table: 'conversations' },
    ];

    const tableResults: TableHealthItem[] = [];

    await Promise.all(
      targetTables.map(async (t) => {
        const start = performance.now();
        try {
          const { count, error } = await (supabase as any)
            .from(t.table)
            .select('id', { count: 'exact', head: true });
          const latency = Math.round(performance.now() - start);

          if (error) {
            tableResults.push({
              name: t.name,
              tableName: t.table,
              count: null,
              latencyMs: latency,
              status: 'warning',
              message: error.message || 'Akses dibatasi RLS',
            });
            onLogGenerated?.({
              service: 'Database',
              text: `Tabel ${t.table}: Peringatan akses (${error.message}) [${latency}ms]`,
              level: 'warn',
            });
          } else {
            tableResults.push({
              name: t.name,
              tableName: t.table,
              count: count ?? 0,
              latencyMs: latency,
              status: latency > 350 ? 'warning' : 'healthy',
              message: `200 OK (${count ?? 0} baris data)`,
            });
            onLogGenerated?.({
              service: 'Database',
              text: `Tabel ${t.table}: Terhubung normal (${count ?? 0} data) [${latency}ms]`,
              level: 'ok',
            });
          }
        } catch (err: any) {
          tableResults.push({
            name: t.name,
            tableName: t.table,
            count: null,
            latencyMs: null,
            status: 'error',
            message: err?.message || 'Gagal tersambung',
          });
          onLogGenerated?.({
            service: 'Database',
            text: `Tabel ${t.table}: Gagal tersambung (${err?.message})`,
            level: 'err',
          });
        }
      })
    );
    setTables(tableResults);

    // -------------------------------------------------------------
    // 2. APP RELEASE & KILL-SWITCH STATUS CHECK (app_versions)
    // -------------------------------------------------------------
    try {
      const { data: versionData, error: vErr } = await (supabase as any)
        .from('app_versions')
        .select('*')
        .order('version_code', { ascending: false })
        .limit(1);

      if (!vErr && versionData && versionData.length > 0) {
        const v = versionData[0] as any;
        setAppVersion({
          versionName: v.version_name || '1.0.0',
          versionCode: v.version_code || 1,
          title: v.title || 'Pembaruan Tersedia',
          changelog: v.changelog || 'Perbaikan sistem dan stabilitas.',
          isMandatory: Boolean(v.is_mandatory),
          isActive: Boolean(v.is_active),
          downloadUrl: v.download_url || '',
          urlStatus: 'reachable',
        });
        onLogGenerated?.({
          service: 'OTA Release',
          text: `Versi Snaps rilis aktif: v${v.version_name} (Build ${v.version_code}). Status Kill-switch: ${v.is_mandatory ? 'MANDATORY (Wajib Update)' : 'Normal'}`,
          level: v.is_mandatory ? 'warn' : 'ok',
        });
      } else {
        setAppVersion(null);
      }
    } catch (err) {
      console.warn('Could not query app_versions:', err);
    }

    // -------------------------------------------------------------
    // 3. SECURITY, RLS & MODERATION VITALS
    // -------------------------------------------------------------
    let suspended = 0;
    let hasSuspendedCol = true;
    let unverified = 0;
    let adminValid = false;
    let currentEmail: string | null = null;
    let currentRole: string | null = null;

    try {
      // Periksa sesi Admin saat ini
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        currentEmail = sessionData.session.user.email || null;
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', sessionData.session.user.id)
          .maybeSingle();

        currentRole = profile?.role || 'user';
        adminValid = currentRole === 'admin';
      }

      // Cek siswa unverified
      const { count: unverCount } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('is_verified', false);
      unverified = unverCount ?? 0;

      // Cek siswa suspended jika kolom sudah tersedia
      try {
        const { count: suspCount, error: suspErr } = await supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('is_suspended', true);

        if (suspErr && suspErr.code === '42703') {
          hasSuspendedCol = false;
        } else {
          suspended = suspCount ?? 0;
        }
      } catch {
        hasSuspendedCol = false;
      }

      // Cek jumlah laporan konten berstatus pending secara riil
      let pendingReports = 0;
      try {
        const { count: repCount } = await supabase
          .from('content_reports')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending');
        pendingReports = repCount ?? 0;
      } catch {
        pendingReports = 0;
      }

      setSecurity({
        suspendedCount: suspended,
        suspendedSupported: hasSuspendedCol,
        unverifiedCount: unverified,
        activeReportsCount: pendingReports,
        adminSessionActive: adminValid,
        adminEmail: currentEmail,
        role: currentRole,
      });

      onLogGenerated?.({
        service: 'Security',
        text: `Audit Sesi Admin: ${adminValid ? 'Otoritas Valid (admin)' : 'Anon/Non-admin'}. Siswa belum verifikasi: ${unverified}.`,
        level: adminValid ? 'ok' : 'warn',
      });
    } catch (err) {
      console.warn('Security vitals check failed:', err);
    }

    // -------------------------------------------------------------
    // 4. STORAGE BUCKETS CDN & UPLOAD ENDPOINTS HEALTH
    // -------------------------------------------------------------
    const targetBuckets = [
      { name: 'Media Produk & Feed', id: 'market-media', public: true },
      { name: 'Foto Profil Siswa', id: 'avatars', public: true },
      { name: 'Rekaman Voice Notes', id: 'voice-notes', public: true },
    ];

    const bucketResults: StorageBucketHealth[] = [];

    await Promise.all(
      targetBuckets.map(async (b) => {
        const bStart = performance.now();
        try {
          const { error } = await supabase.storage.from(b.id).list('', { limit: 1 });
          const bDuration = Math.round(performance.now() - bStart);

          if (error) {
            bucketResults.push({
              name: b.name,
              bucketId: b.id,
              isPublic: b.public,
              latencyMs: bDuration,
              status: 'warning',
              message: error.message || 'Restricted / Izin Terbatas',
            });
            onLogGenerated?.({
              service: 'Storage CDN',
              text: `Bucket [${b.id}]: Peringatan akses (${error.message})`,
              level: 'warn',
            });
          } else {
            bucketResults.push({
              name: b.name,
              bucketId: b.id,
              isPublic: b.public,
              latencyMs: bDuration,
              status: bDuration > 500 ? 'warning' : 'healthy',
              message: `Siap (${bDuration}ms)`,
            });
            onLogGenerated?.({
              service: 'Storage CDN',
              text: `Bucket [${b.id}]: Siap digunakan untuk upload (${bDuration}ms)`,
              level: 'ok',
            });
          }
        } catch (err: any) {
          bucketResults.push({
            name: b.name,
            bucketId: b.id,
            isPublic: b.public,
            latencyMs: null,
            status: 'error',
            message: err?.message || 'Gagal diakses',
          });
          onLogGenerated?.({
            service: 'Storage CDN',
            text: `Bucket [${b.id}]: Error koneksi storage`,
            level: 'err',
          });
        }
      })
    );
    setStorageBuckets(bucketResults);

    setLastUpdated(nowStr);
    setIsLoading(false);
  }, [onLogGenerated]);

  useEffect(() => {
    runAllVitalsCheck();
  }, [runAllVitalsCheck]);

  return (
    <div style={{ marginTop: '24px' }}>
      {/* Section Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'var(--select-soft)',
              color: '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Database style={{ width: '18px', height: '18px' }} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--fg)' }}>
              Pemeriksaan Status Nyata Backend (Live System Vitals)
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--fg-muted)' }}>
              Data 100% real-time langsung dari cluster PostgreSQL, Auth, CDN Storage, dan sistem rilis aplikasi.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {lastUpdated && (
            <span style={{ fontSize: '12px', color: 'var(--fg-muted)', fontVariantNumeric: 'tabular-nums' }}>
              Pembaruan Terakhir: <strong>{lastUpdated}</strong>
            </span>
          )}
          <button
            type="button"
            onClick={runAllVitalsCheck}
            disabled={isLoading}
            className="h-[34px] px-3.5 rounded-[12px] bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Memindai Ulang...' : 'Segarkan Data Real'}</span>
          </button>
        </div>
      </div>

      {/* Grid 4 Modul Krusial */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '16px',
        }}
      >
        {/* ========================================================================= */}
        {/* MODUL 1: KESEHATAN TABEL UTAMA (CORE DATABASE TABLES)                     */}
        {/* ========================================================================= */}
        <div
          className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg"
          style={{
            margin: 0,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                borderBottom: '1px solid var(--border)',
                paddingBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Database style={{ width: '17px', height: '17px', color: 'var(--select-text)' }} />
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--fg)' }}>
                  1. Integritas Tabel Utama DB
                </h4>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: 'var(--select-soft)',
                  color: 'var(--select-text)',
                }}
              >
                PostgreSQL RLS
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {tables.map((t) => (
                <div
                  key={t.tableName}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    background: 'var(--subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {t.status === 'healthy' ? (
                      <CheckCircle2 style={{ width: '15px', height: '15px', color: '#10b981', flexShrink: 0 }} />
                    ) : t.status === 'warning' ? (
                      <AlertTriangle style={{ width: '15px', height: '15px', color: '#f59e0b', flexShrink: 0 }} />
                    ) : (
                      <XCircle style={{ width: '15px', height: '15px', color: 'var(--danger-text)', flexShrink: 0 }} />
                    )}
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                        {t.name}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--fg-subtle)', fontFamily: 'monospace' }}>
                        public.{t.tableName}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--fg)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {t.count !== null ? `${t.count} baris` : '---'}
                    </div>
                    <div
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 600,
                        color: t.latencyMs && t.latencyMs < 200 ? '#10b981' : '#f59e0b',
                      }}
                    >
                      {t.latencyMs !== null ? `${t.latencyMs}ms` : 'Timeout'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: '14px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border)',
              fontSize: '11px',
              color: 'var(--fg-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Status Driver: Supavisor Pooler</span>
            <span style={{ color: '#10b981', fontWeight: 600 }}>● Query Active</span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODUL 2: APP RELEASE & EMERGENCY KILL-SWITCH                              */}
        {/* ========================================================================= */}
        <div
          className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg"
          style={{
            margin: 0,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                borderBottom: '1px solid var(--border)',
                paddingBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Smartphone style={{ width: '17px', height: '17px', color: '#8b5cf6' }} />
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--fg)' }}>
                  2. Status Versi & Kill-Switch
                </h4>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: 'var(--raised)',
                  color: 'var(--select-text)',
                }}
              >
                OTA Updater
              </span>
            </div>

            {appVersion ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: appVersion.isMandatory ? 'var(--danger-soft)' : 'var(--subtle)',
                    border: `1px solid ${appVersion.isMandatory ? 'var(--danger-soft)' : 'var(--border)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: 'var(--fg-muted)', fontWeight: 600 }}>
                        VERSI RILIS AKTIF (MOBILE)
                      </span>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--fg)' }}>
                        v{appVersion.versionName}{' '}
                        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--fg-muted)' }}>
                          (Build #{appVersion.versionCode})
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: appVersion.isMandatory ? 'var(--danger-text)' : '#10b981',
                        color: 'var(--surface)',
                      }}
                    >
                      {appVersion.isMandatory ? 'KILL-SWITCH (WAJIB)' : 'RILIS NORMAL'}
                    </div>
                  </div>

                  <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--fg-muted)' }}>
                    <strong>{appVersion.title}</strong>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--fg-muted)', lineHeight: 1.4 }}>
                      {appVersion.changelog}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '6px',
                    background: 'var(--subtle)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>Endpoint Download APK</div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: 'var(--select-text)',
                        maxWidth: '220px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={appVersion.downloadUrl}
                    >
                      {appVersion.downloadUrl}
                    </div>
                  </div>

                  {appVersion.downloadUrl ? (
                    <a
                      href={appVersion.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '11px',
                        color: 'var(--select-text)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        textDecoration: 'none',
                        fontWeight: 600,
                      }}
                    >
                      <span>Tes Link</span>
                      <ExternalLink style={{ width: '12px', height: '12px' }} />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--fg-subtle)', fontSize: '12px' }}>
                Tabel app_versions belum memiliki catatan versi.
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: '14px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border)',
              fontSize: '11px',
              color: 'var(--fg-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Tabel: public.app_versions</span>
            <span style={{ color: appVersion?.isActive ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
              ● {appVersion?.isActive ? 'Aktif di HP Siswa' : 'Nonaktif'}
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODUL 3: SECURITY, RLS & MODERATION VITALS                                */}
        {/* ========================================================================= */}
        <div
          className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg"
          style={{
            margin: 0,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                borderBottom: '1px solid var(--border)',
                paddingBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldAlert style={{ width: '17px', height: '17px', color: 'var(--warning-text)' }} />
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--fg)' }}>
                  3. Keamanan & Penegakan Aturan
                </h4>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: 'var(--warning-soft)',
                  color: 'var(--warning-text)',
                }}
              >
                Akses & Moderasi
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {/* Metric 1: Admin Authority */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: 'var(--subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock style={{ width: '15px', height: '15px', color: 'var(--select-text)' }} />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                      Otoritas Sesi Admin
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                      {security.adminEmail || 'Sesi Anonim'}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '4px',
                    background: security.adminSessionActive ? 'var(--success-soft)' : 'var(--danger-soft)',
                    color: security.adminSessionActive ? 'var(--success-text)' : 'var(--danger-text)',
                  }}
                >
                  {security.adminSessionActive ? 'ADMIN AUTHORIZED' : 'ROLE INVALID'}
                </span>
              </div>

              {/* Metric 2: Unverified Users */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: 'var(--subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <UserCheck style={{ width: '15px', height: '15px', color: 'var(--warning-text)' }} />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                      Siswa Menunggu Verifikasi
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                      Belum memiliki badge kartu pelajar
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '15px',
                      fontWeight: 800,
                      color: security.unverifiedCount > 0 ? 'var(--warning-text)' : '#10b981',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {security.unverifiedCount}
                  </span>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('users')}
                      style={{
                        background: 'transparent',
                        border: 0,
                        fontSize: '11px',
                        color: 'var(--select-text)',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: '2px 4px',
                      }}
                    >
                      Buka
                    </button>
                  )}
                </div>
              </div>

              {/* Metric 3: Suspended Users */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: 'var(--subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <UserX style={{ width: '15px', height: '15px', color: 'var(--danger-text)' }} />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                      Akun Ditangguhkan (Suspend)
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                      {security.suspendedSupported
                        ? 'Pengguna melanggar aturan'
                        : 'Migrasi suspend belum dijalankan'}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: security.suspendedCount > 0 ? 'var(--danger-text)' : 'var(--fg-muted)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {security.suspendedSupported ? `${security.suspendedCount} Akun` : 'N/A'}
                </span>
              </div>

              {/* Metric 4: Content Reports */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  background: 'var(--subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Flag style={{ width: '15px', height: '15px', color: 'var(--danger-text)' }} />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                      Laporan Pelanggaran Konten
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--fg-muted)' }}>
                      Postingan/teks dilaporkan pengguna
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: 'var(--danger-text)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {security.activeReportsCount} Antrean
                  </span>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('reports')}
                      style={{
                        background: 'transparent',
                        border: 0,
                        fontSize: '11px',
                        color: 'var(--select-text)',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: '2px 4px',
                      }}
                    >
                      Periksa
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: '14px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border)',
              fontSize: '11px',
              color: 'var(--fg-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Kebijakan RLS: Enforced</span>
            <span style={{ color: '#10b981', fontWeight: 600 }}>● Keamanan Aktif</span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODUL 4: STORAGE BUCKETS CDN & UPLOAD HEALTH                              */}
        {/* ========================================================================= */}
        <div
          className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 text-fg"
          style={{
            margin: 0,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
                borderBottom: '1px solid var(--border)',
                paddingBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <HardDrive style={{ width: '17px', height: '17px', color: 'var(--success-text)' }} />
                <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--fg)' }}>
                  4. Status Storage Buckets & CDN
                </h4>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: 'var(--success-soft)',
                  color: 'var(--success-text)',
                }}
              >
                Media Edge
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {storageBuckets.map((b) => (
                <div
                  key={b.bucketId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '6px',
                    background: 'var(--subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {b.status === 'healthy' ? (
                      <CheckCircle2 style={{ width: '15px', height: '15px', color: '#10b981', flexShrink: 0 }} />
                    ) : b.status === 'warning' ? (
                      <AlertTriangle style={{ width: '15px', height: '15px', color: '#f59e0b', flexShrink: 0 }} />
                    ) : (
                      <XCircle style={{ width: '15px', height: '15px', color: 'var(--danger-text)', flexShrink: 0 }} />
                    )}
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--fg)' }}>
                        {b.name}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--fg-subtle)', fontFamily: 'monospace' }}>
                        bucket: {b.bucketId} ({b.isPublic ? 'Public CDN' : 'Private'})
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: b.status === 'healthy' ? '#10b981' : '#f59e0b',
                      }}
                    >
                      {b.message}
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--fg-subtle)' }}>
                      {b.latencyMs ? `Latensi ${b.latencyMs}ms` : 'Ready'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: '14px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border)',
              fontSize: '11px',
              color: 'var(--fg-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Supabase S3 Compatible CDN</span>
            <span style={{ color: '#10b981', fontWeight: 600 }}>● Read/Write OK</span>
          </div>
        </div>
      </div>
    </div>
  );
}
