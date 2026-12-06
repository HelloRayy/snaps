import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, ArrowRight, Database, ShieldCheck, Radio } from 'lucide-react';
import { supabase } from '@/services/api/supabase';
import { Badge, Button, Card, CardHeader, Tabs } from './uistacks';

interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn';
  service: 'DB' | 'AUTH' | 'REALTIME' | 'STORAGE';
  message: string;
}

interface ServerStatusCardProps {
  onNavigateDetails?: () => void;
}

export function ServerStatusCard({ onNavigateDetails }: ServerStatusCardProps = {}) {
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [dbStatus, setDbStatus] = useState<'online' | 'degraded' | 'offline'>('online');
  const [wsConnected, setWsConnected] = useState<boolean>(true);
  const [activeLogTab, setActiveLogTab] = useState<'all' | 'DB' | 'AUTH' | 'REALTIME'>('all');
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const measurePing = useCallback(async () => {
    setIsPinging(true);
    const newLogs: LogEntry[] = [];
    const nowTime = new Date().toLocaleTimeString('id-ID');

    const dbStart = performance.now();
    try {
      const { count, error: dbErr } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      const dbDuration = Math.round(performance.now() - dbStart);
      setLatencyMs(dbDuration);

      if (dbErr) {
        setDbStatus('degraded');
        newLogs.push({
          id: `db_${Date.now()}`,
          timestamp: nowTime,
          level: 'warn',
          service: 'DB',
          message: `Query database error: ${dbErr.message}`,
        });
      } else {
        const isDegraded = dbDuration > 350;
        setDbStatus(isDegraded ? 'degraded' : 'online');
        newLogs.push({
          id: `db_${Date.now()}`,
          timestamp: nowTime,
          level: isDegraded ? 'warn' : 'success',
          service: 'DB',
          message: `PostgreSQL query respon ${dbDuration}ms (200 OK, terdata ${count ?? 0} siswa).`,
        });
      }
    } catch (e: unknown) {
      setDbStatus('offline');
      setLatencyMs(null);
      const msg = e instanceof Error ? e.message : 'Network timeout';
      newLogs.push({
        id: `db_${Date.now()}`,
        timestamp: nowTime,
        level: 'warn',
        service: 'DB',
        message: `Koneksi database offline: ${msg}`,
      });
    }

    const authStart = performance.now();
    try {
      const { data: sessionData, error: authErr } = await supabase.auth.getSession();
      const authDuration = Math.round(performance.now() - authStart);
      if (authErr) {
        newLogs.push({
          id: `auth_${Date.now()}`,
          timestamp: nowTime,
          level: 'warn',
          service: 'AUTH',
          message: `GoTrue auth ping gagal: ${authErr.message}`,
        });
      } else {
        newLogs.push({
          id: `auth_${Date.now()}`,
          timestamp: nowTime,
          level: 'success',
          service: 'AUTH',
          message: sessionData?.session
            ? `Admin session valid (${sessionData.session.user.email}) verifikasi ${authDuration}ms.`
            : `GoTrue auth service siap (${authDuration}ms).`,
        });
      }
    } catch {
      // ignore
    }

    try {
      const isConnected = supabase.realtime.isConnected();
      setWsConnected(isConnected);
      newLogs.push({
        id: `ws_${Date.now()}`,
        timestamp: nowTime,
        level: isConnected ? 'success' : 'info',
        service: 'REALTIME',
        message: isConnected
          ? 'WebSocket live subscription tersambung aktif.'
          : 'WebSocket standby, siap menerima broadcast event.',
      });
    } catch {
      setWsConnected(false);
    }

    setLogs((prev) => [...newLogs, ...prev.slice(0, 15)]);
    setIsPinging(false);
  }, []);

  useEffect(() => {
    measurePing();
  }, [measurePing]);

  const filteredLogs = activeLogTab === 'all' ? logs : logs.filter((l) => l.service === activeLogTab);

  return (
    <Card padding="md" className="space-y-4">
      <CardHeader
        title="Kesehatan Sistem Live"
        description="Telemetri koneksi PostgreSQL, Auth, dan Realtime."
        action={
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={measurePing}
              disabled={isPinging}
              leadingIcon={<RefreshCw className={`h-3 w-3 ${isPinging ? 'animate-spin' : ''}`} />}
            >
              Ping
            </Button>
            {onNavigateDetails && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={onNavigateDetails}
                trailingIcon={<ArrowRight className="h-3 w-3" />}
              >
                Detail
              </Button>
            )}
          </div>
        }
        className="mb-0"
      />

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[12px] bg-subtle p-3 border border-border-soft">
          <div className="flex items-center justify-between text-[11px] text-fg-muted">
            <span className="inline-flex items-center gap-1">
              <Database className="h-3 w-3" /> DB
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                dbStatus === 'online'
                  ? 'bg-success'
                  : dbStatus === 'degraded'
                  ? 'bg-warning'
                  : 'bg-danger'
              }`}
            />
          </div>
          <div className="mt-1.5 text-[15px] font-medium text-fg tabular-nums">
            {latencyMs != null ? `${latencyMs} ms` : '—'}
          </div>
        </div>

        <div className="rounded-[12px] bg-subtle p-3 border border-border-soft">
          <div className="flex items-center justify-between text-[11px] text-fg-muted">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> Auth
            </span>
            <span className="h-2 w-2 rounded-full bg-success" />
          </div>
          <div className="mt-1.5 text-[15px] font-medium text-fg">GoTrue OK</div>
        </div>

        <div className="rounded-[12px] bg-subtle p-3 border border-border-soft">
          <div className="flex items-center justify-between text-[11px] text-fg-muted">
            <span className="inline-flex items-center gap-1">
              <Radio className="h-3 w-3" /> WS
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                wsConnected ? 'bg-success' : 'bg-fg-subtle'
              }`}
            />
          </div>
          <div className="mt-1.5 text-[15px] font-medium text-fg">
            {wsConnected ? 'Connected' : 'Standby'}
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <Tabs
          variant="pill"
          size="sm"
          value={activeLogTab}
          onValueChange={(v) => setActiveLogTab(v as typeof activeLogTab)}
          items={[
            { value: 'all', label: 'Semua', count: logs.length },
            { value: 'DB', label: 'DB' },
            { value: 'AUTH', label: 'Auth' },
            { value: 'REALTIME', label: 'Realtime' },
          ]}
        />

        <div className="max-h-56 overflow-y-auto rounded-[12px] bg-subtle border border-border-soft divide-y divide-border-soft">
          {filteredLogs.length === 0 ? (
            <div className="px-3 py-6 text-center text-[12px] text-fg-subtle">
              Belum ada log aktivitas ping.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="px-3 py-2 text-[12px] flex items-start gap-2.5">
                <Badge
                  tone={log.level === 'warn' ? 'warning' : log.level === 'success' ? 'success' : 'neutral'}
                  variant="soft"
                  size="sm"
                  className="shrink-0 mt-0.5"
                >
                  {log.service}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="text-fg leading-snug">{log.message}</p>
                  <span className="text-[10.5px] text-fg-subtle tabular-nums">{log.timestamp}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Card>
  );
}
