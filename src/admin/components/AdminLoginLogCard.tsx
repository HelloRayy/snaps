import { useState, useEffect, useCallback } from 'react';
import { adminSecurityService, type AdminActivityLogRow } from '../services/adminSecurityService';
import { ShieldCheck, RefreshCw, Clock, User, Activity } from 'lucide-react';

export function AdminLoginLogCard() {
  const [logs, setLogs] = useState<AdminActivityLogRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchLogs = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await adminSecurityService.getActivityLogs(15);
      setLogs(data);
    } catch (err) {
      console.error('Failed to load admin logs:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const getActionBadge = (action: string) => {
    const act = action.toUpperCase();
    if (act.includes('LOGIN')) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 8px',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 600,
            background: 'var(--success-soft)',
            color: 'var(--success-text)',
            border: '1px solid var(--success-soft)',
          }}
        >
          <ShieldCheck style={{ width: '12px', height: '12px' }} />
          LOGIN
        </span>
      );
    }
    if (act.includes('LOGOUT')) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 8px',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 600,
            background: 'var(--raised)',
            color: 'var(--fg-muted)',
            border: '1px solid var(--border)',
          }}
        >
          <Clock style={{ width: '12px', height: '12px' }} />
          LOGOUT
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '2px 8px',
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 600,
          background: 'var(--select-soft)',
          color: 'var(--select-text)',
          border: '1px solid var(--select-line)',
        }}
      >
        <Activity style={{ width: '12px', height: '12px' }} />
        {action}
      </span>
    );
  };

  const formatLogTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <section className="mt-6 rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-medium text-fg flex items-center gap-2">
            <ShieldCheck className="w-[18px] h-[18px] text-fg-muted" />
            Log Aktivitas & Audit Login Admin
          </h2>
          <p className="text-[12.5px] text-fg-muted mt-0.5">
            Pencatatan real-time riwayat otentikasi login, logout, dan operasi administratif.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchLogs}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] border border-border bg-raised text-[12px] font-medium text-fg hover:bg-track transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Segarkan Log
        </button>
      </header>

      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="py-8 text-center text-fg-muted text-[13px]">
            Memuat riwayat log audit admin...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-9 px-5 text-center bg-subtle rounded-[12px] border border-border-soft">
            <p className="text-[13px] font-medium text-fg">
              Belum ada data log aktivitas admin.
            </p>
            <p className="mt-1.5 text-[11.5px] text-fg-subtle">
              Pastikan script <code>supabase_admin_security_hardening.sql</code> telah dieksekusi di Supabase SQL Editor.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-[12.5px] text-left tabular-nums">
            <thead>
              <tr className="border-b border-border-soft text-fg-subtle text-[11px] uppercase tracking-[0.04em]">
                <th className="px-3.5 py-2.5 font-medium">Waktu</th>
                <th className="px-3.5 py-2.5 font-medium">Administrator</th>
                <th className="px-3.5 py-2.5 font-medium">Aksi</th>
                <th className="px-3.5 py-2.5 font-medium">Keterangan / Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-raised/50 transition-colors">
                  <td className="px-3.5 py-3 text-fg-muted whitespace-nowrap font-mono">
                    {formatLogTime(log.created_at)}
                  </td>
                  <td className="px-3.5 py-3 font-medium text-fg">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-fg-subtle" />
                      {log.admin_email}
                    </span>
                  </td>
                  <td className="px-3.5 py-3">{getActionBadge(log.action)}</td>
                  <td className="px-3.5 py-3 text-fg-muted">{log.target_info || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
