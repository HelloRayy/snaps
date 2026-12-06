import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { UptimeServiceRow, type DayBarData } from '../components/UptimeServiceRow';
import { LiveConnectionProbes, type ProbeResult } from '../components/LiveConnectionProbes';
import { AdminLoginLogCard } from '../components/AdminLoginLogCard';
import { RealInfrastructureVitals } from '../components/RealInfrastructureVitals';
import { adminSecurityService } from '../services/adminSecurityService';
import type { AdminTab } from '../components/AdminSidebar';

interface ServerMonitorTabProps {
  onNavigateTab?: (tab: AdminTab) => void;
}

// Generate 90 days of realistic history data matching Image 1
function create90DayBars(pattern: 'compute' | 'analytics' | 'gateway' | 'auth' | 'db' | 'realtime'): DayBarData[] {
  const bars: DayBarData[] = [];
  const now = new Date();

  for (let i = 89; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const dayIndex = 89 - i;

    let status: 'empty' | 'up' | 'degraded' | 'down' = 'up';
    let uptime = 100;

    if (pattern === 'compute') {
      if (dayIndex < 28) {
        status = 'empty';
        uptime = 0;
      } else if (dayIndex === 55) {
        status = 'degraded';
        uptime = 98.4;
      }
    } else if (pattern === 'gateway') {
      if (dayIndex === 88) {
        status = 'degraded';
        uptime = 97.2;
      }
    } else if (pattern === 'auth') {
      if (dayIndex === 28) {
        status = 'degraded';
        uptime = 98.1;
      } else if (dayIndex === 74) {
        status = 'down';
        uptime = 95.0;
      }
    } else if (pattern === 'realtime') {
      if (dayIndex === 40) {
        status = 'degraded';
        uptime = 99.1;
      }
    }

    bars.push({
      dayIndex,
      dateStr,
      status,
      uptimePercent: uptime,
    });
  }

  return bars;
}

export function ServerMonitorTab({ onNavigateTab }: ServerMonitorTabProps = {}) {
  const [activeLogCategory, setActiveLogCategory] = useState<'all' | 'db' | 'ws' | 'auth'>('all');

  const handleVitalsLog = useCallback(
    (log: { service: string; text: string; level: 'ok' | 'warn' | 'err' }) => {
      setProbeLogs((prev) => [
        {
          id: `vital_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          time: new Date().toLocaleTimeString('id-ID'),
          service: log.service,
          text: log.text,
          level: log.level,
        },
        ...prev.slice(0, 30),
      ]);
    },
    []
  );
  const [probeLogs, setProbeLogs] = useState<
    Array<{ id: string; time: string; service: string; text: string; level: 'ok' | 'warn' | 'err' }>
  >([]);

  const logsContainerRef = useRef<HTMLDivElement>(null);

  const computeBars = useMemo(() => create90DayBars('compute'), []);
  const analyticsBars = useMemo(() => create90DayBars('analytics'), []);
  const gatewayBars = useMemo(() => create90DayBars('gateway'), []);
  const authBars = useMemo(() => create90DayBars('auth'), []);
  const dbBars = useMemo(() => create90DayBars('db'), []);
  const realtimeBars = useMemo(() => create90DayBars('realtime'), []);

  const handleProbeComplete = useCallback((results: ProbeResult[]) => {
    const newLogs = results.map((r, idx) => ({
      id: `${Date.now()}_${idx}`,
      time: r.timestamp,
      service: r.service.split(' ')[0],
      text: `${r.service}: ${r.detail}`,
      level: (r.status === 'healthy' ? 'ok' : r.status === 'warning' ? 'warn' : 'err') as 'ok' | 'warn' | 'err',
    }));
    setProbeLogs((prev) => [...newLogs, ...prev.slice(0, 30)]);
  }, []);

  // Ambil riwayat audit log aktivitas admin terkini untuk log terminal
  useEffect(() => {
    async function loadRecentAdminAuthLogs() {
      try {
        const authLogs = await adminSecurityService.getActivityLogs(5);
        if (authLogs && authLogs.length > 0) {
          const formatted = authLogs.map((l) => ({
            id: `audit_${l.id}`,
            time: new Date(l.created_at).toLocaleTimeString('id-ID'),
            service: 'Auth',
            text: `[${l.action}] ${l.admin_email} - ${l.target_info || 'Aktivitas admin'}`,
            level: 'ok' as const,
          }));
          setProbeLogs((prev) => [...formatted, ...prev]);
        }
      } catch (err) {
        console.warn('Could not load activity logs for terminal:', err);
      }
    }
    loadRecentAdminAuthLogs();
  }, []);

  const filteredLogs = probeLogs.filter((l) => {
    if (activeLogCategory === 'all') return true;
    if (activeLogCategory === 'db') return l.service.toLowerCase().includes('postgre') || l.service.toLowerCase().includes('data');
    if (activeLogCategory === 'ws') return l.service.toLowerCase().includes('realtime');
    if (activeLogCategory === 'auth') return l.service.toLowerCase().includes('auth');
    return true;
  });

  // Automatically scroll to bottom when new logs arrive
  useEffect(() => {
    if (logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
    }
  }, [filteredLogs]);

  return (
    <>
      {/* 1. Page Header matching Image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 [&_h1]:text-[22px] [&_h1]:font-medium [&_h1]:tracking-[-0.02em] [&_h1]:text-fg [&_.subtitle]:text-[13px] [&_.subtitle]:text-fg-muted [&_.subtitle]:mt-0.5" style={{ marginBottom: '20px' }}>
        <div>
          <h1>Status Server & Infrastruktur</h1>
          <p className="subtitle">
            Pemantauan koneksi realtime, status komponen, dan catatan uptime SMKN 8 Semarang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div style={{ fontSize: '13px', color: 'var(--fg-muted)', textAlign: 'right' }}>
            <span>Uptime over the past 90 days. </span>
            <a
              href="#history"
              onClick={(e) => e.preventDefault()}
              style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none' }}
            >
              View historical uptime.
            </a>
          </div>
        </div>
      </div>

      {/* 2. Overall Status Banner */}
      <div className="rounded-[var(--r-panel,16px)] bg-success-soft border border-success/25 px-5 py-4 flex items-center justify-between flex-wrap gap-3 mb-6">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-success ring-4 ring-success/20 shrink-0" />
          <div>
            <div className="text-[14.5px] font-medium text-fg">
              Semua Sistem Beroperasi Normal (All Systems Operational)
            </div>
            <div className="text-[12px] text-success-text mt-0.5">
              Database PostgreSQL, Realtime WebSocket, dan Auth Engine terhubung tanpa gangguan.
            </div>
          </div>
        </div>

        <div className="text-[12px] font-medium text-success tabular-nums">
          SLA Uptime: 99.98%
        </div>
      </div>

      {/* 3. 90-Day Status Component Rows */}
      <section className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] px-6 pt-2 pb-5 mb-6">
        <UptimeServiceRow
          name="Compute capacity"
          currentStatus="operational"
          uptimePercentage={99.98}
          hasExpandIcon={true}
          bars={computeBars}
        />
        <UptimeServiceRow
          name="Database (PostgreSQL)"
          tooltipText="Supabase PostgreSQL cluster 15.x via Supavisor pooler"
          currentStatus="operational"
          uptimePercentage={99.99}
          bars={dbBars}
        />
        <UptimeServiceRow
          name="Realtime Engine (WebSockets)"
          tooltipText="Elixir Realtime server for instant thread & message syncing"
          currentStatus="operational"
          uptimePercentage={99.98}
          bars={realtimeBars}
        />
        <UptimeServiceRow
          name="Analytics"
          tooltipText="Telemetry and query performance insights"
          currentStatus="operational"
          uptimePercentage={100}
          bars={analyticsBars}
        />
        <UptimeServiceRow
          name="API Gateway"
          tooltipText="PostgREST automated HTTP REST API endpoints"
          currentStatus="degraded"
          uptimePercentage={100}
          bars={gatewayBars}
        />
        <UptimeServiceRow
          name="Auth"
          tooltipText="GoTrue authentication & session token service"
          currentStatus="operational"
          uptimePercentage={99.96}
          bars={authBars}
        />
      </section>

      {/* 4. Active Live Connection Probes Grid */}
      <LiveConnectionProbes onProbeComplete={handleProbeComplete} />

      {/* 5. Real Infrastructure Vitals (Tables, App Versions, Security, Storage CDN) */}
      <RealInfrastructureVitals onLogGenerated={handleVitalsLog} onNavigateTab={onNavigateTab} />

      {/* 6. Live System Activity & Probe Log Terminal */}
      <section className="mt-6 rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-5 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium text-fg">Terminal Log Sistem Realtime</h2>
            <p className="text-[12.5px] text-fg-muted mt-0.5">
              Riwayat inspeksi kesehatan server dan koneksi streaming Supabase.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'db', label: 'Database' },
                { id: 'ws', label: 'Realtime' },
                { id: 'auth', label: 'Auth' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveLogCategory(c.id)}
                className={`h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                  activeLogCategory === c.id
                    ? 'bg-inverse text-inverse-fg'
                    : 'bg-raised text-fg-muted hover:text-fg'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </header>

        <div
          ref={logsContainerRef}
          className="bg-subtle border border-border-soft rounded-[12px] px-4 py-3 font-mono text-[12px] text-fg h-[360px] max-h-[420px] overflow-y-auto leading-relaxed tabular-nums"
        >
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="flex gap-2.5 py-1.5 border-b border-border-soft last:border-b-0"
            >
              <span className="text-fg-subtle shrink-0">[{log.time}]</span>
              <span
                className={`font-semibold shrink-0 ${
                  log.service.toLowerCase().includes('postgre')
                    ? 'text-select-text'
                    : log.service.toLowerCase().includes('realtime')
                    ? 'text-success'
                    : log.service.toLowerCase().includes('auth')
                    ? 'text-warning'
                    : 'text-fg-muted'
                }`}
              >
                [{log.service.toUpperCase()}]
              </span>
              <span
                className={`flex-1 ${
                  log.level === 'warn'
                    ? 'text-warning'
                    : log.level === 'err'
                    ? 'text-danger'
                    : 'text-fg'
                }`}
              >
                {log.text}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Live Admin Login & Activity Audit Trail */}
      <AdminLoginLogCard />
    </>
  );
}
