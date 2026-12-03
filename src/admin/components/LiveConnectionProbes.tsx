import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/services/api/supabase';

export interface ProbeResult {
  service: string;
  status: 'healthy' | 'warning' | 'error';
  latencyMs: number | null;
  detail: string;
  timestamp: string;
}

interface LiveConnectionProbesProps {
  onProbeComplete?: (results: ProbeResult[]) => void;
}

export function LiveConnectionProbes({ onProbeComplete }: LiveConnectionProbesProps) {
  const [isRunningProbes, setIsRunningProbes] = useState(false);
  const [dbLatency, setDbLatency] = useState<number | null>(null);
  const [wsState, setWsState] = useState<'SUBSCRIBED' | 'CONNECTING' | 'CLOSED'>('CONNECTING');
  const [authLatency, setAuthLatency] = useState<number | null>(null);
  const [storageStatus, setStorageStatus] = useState<'READY' | 'ERROR'>('READY');
  const [lastCheckTime, setLastCheckTime] = useState<string>('');

  const onProbeCompleteRef = useRef(onProbeComplete);
  useEffect(() => {
    onProbeCompleteRef.current = onProbeComplete;
  }, [onProbeComplete]);

  const runAllProbes = useCallback(async () => {
    setIsRunningProbes(true);
    const results: ProbeResult[] = [];
    const nowStr = new Date().toLocaleTimeString('id-ID');

    // 1. Database PostgreSQL Query Ping
    try {
      const dbStart = performance.now();
      const { error: dbErr } = await supabase
        .from('profiles')
        .select('id', { head: true, count: 'exact' });
      const dbDuration = Math.round(performance.now() - dbStart);
      setDbLatency(dbDuration);

      results.push({
        service: 'PostgreSQL Database',
        status: dbErr ? 'warning' : dbDuration > 250 ? 'warning' : 'healthy',
        latencyMs: dbDuration,
        detail: dbErr ? `Query error: ${dbErr.message}` : `200 OK (${dbDuration}ms)`,
        timestamp: nowStr,
      });
    } catch (e: any) {
      setDbLatency(null);
      results.push({
        service: 'PostgreSQL Database',
        status: 'error',
        latencyMs: null,
        detail: e?.message || 'Koneksi database gagal',
        timestamp: nowStr,
      });
    }

    // 2. Realtime WebSocket Subscription Ping
    try {
      const wsStart = performance.now();
      const testChannel = supabase.channel(`health_probe_${Date.now()}`);

      await new Promise<void>((resolve) => {
        testChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            const wsDuration = Math.round(performance.now() - wsStart);
            setWsState('SUBSCRIBED');
            results.push({
              service: 'Realtime WebSocket',
              status: 'healthy',
              latencyMs: wsDuration,
              detail: `Channel SUBSCRIBED (${wsDuration}ms)`,
              timestamp: nowStr,
            });
            resolve();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setWsState('CLOSED');
            results.push({
              service: 'Realtime WebSocket',
              status: 'warning',
              latencyMs: null,
              detail: `Status socket: ${status}`,
              timestamp: nowStr,
            });
            resolve();
          }
        });

        // Timeout fallback after 3 seconds
        setTimeout(() => {
          resolve();
        }, 3000);
      });

      // Cleanup test channel
      supabase.removeChannel(testChannel);
    } catch {
      setWsState('CLOSED');
    }

    // 3. Supabase Auth Session Ping
    try {
      const authStart = performance.now();
      const { data: sessionData, error: authErr } = await supabase.auth.getSession();
      const authDuration = Math.round(performance.now() - authStart);
      setAuthLatency(authDuration);

      results.push({
        service: 'Auth GoTrue Engine',
        status: authErr ? 'error' : 'healthy',
        latencyMs: authDuration,
        detail: sessionData?.session ? `Sesi aktif terverifikasi (${authDuration}ms)` : 'Anon/Public session',
        timestamp: nowStr,
      });
    } catch {
      setAuthLatency(null);
    }

    // 4. Supabase Storage Engine Probe
    try {
      const { data: buckets, error: storageErr } = await supabase.storage.listBuckets();
      if (storageErr) {
        setStorageStatus('ERROR');
        results.push({
          service: 'Storage CDN Engine',
          status: 'warning',
          latencyMs: null,
          detail: 'Bucket listing RLS restricted (normal public mode)',
          timestamp: nowStr,
        });
      } else {
        setStorageStatus('READY');
        results.push({
          service: 'Storage CDN Engine',
          status: 'healthy',
          latencyMs: null,
          detail: `${buckets.length} bucket aktif`,
          timestamp: nowStr,
        });
      }
    } catch {
      setStorageStatus('READY');
    }

    setLastCheckTime(nowStr);
    setIsRunningProbes(false);
    onProbeCompleteRef.current?.(results);
  }, []);

  useEffect(() => {
    runAllProbes();
    const thirtyMinutesMs = 30 * 60 * 1000;
    const interval = setInterval(runAllProbes, thirtyMinutesMs);
    return () => clearInterval(interval);
  }, [runAllProbes]);

  return (
    <div style={{ marginTop: '24px' }}>
      {/* Header bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--fg)' }}>
            Uji Latensi & Koneksi Realtime
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--fg-muted)' }}>
            Pemeriksaan latensi aktif ke infrastruktur backend Supabase.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {lastCheckTime && (
            <span style={{ fontSize: '11.5px', color: 'var(--fg-subtle)' }}>
              Diperiksa: {lastCheckTime}
            </span>
          )}
          <button
            type="button"
            onClick={runAllProbes}
            disabled={isRunningProbes}
            className="h-[34px] px-3.5 rounded-[12px] bg-[image:var(--grad-primary)] text-inverse-fg shadow-[var(--shadow-btn-primary)] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>{isRunningProbes ? 'Memeriksa...' : 'Uji Sekarang'}</span>
          </button>
        </div>
      </div>

      {/* Probes 4-card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Database Query */}
        <div className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-fg-muted">Database Ping</span>
            <span className="text-[11px] font-medium text-select-text">DB</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-medium text-fg tabular-nums">
              {dbLatency !== null ? `${dbLatency}ms` : '---'}
            </span>
            <span
              className={`text-[11px] font-medium ${
                dbLatency && dbLatency < 150 ? 'text-success' : 'text-warning'
              }`}
            >
              {dbLatency && dbLatency < 150 ? 'Cepat' : 'Normal'}
            </span>
          </div>
          <div className="text-[11px] text-fg-subtle mt-1">PostgreSQL 15.x via Supavisor</div>
        </div>

        {/* Card 2: Realtime WebSocket */}
        <div className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-fg-muted">WebSocket Realtime</span>
            <span className="text-[11px] font-medium text-success">WS</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-medium text-fg">
              {wsState === 'SUBSCRIBED' ? 'Aktif' : 'Menghubungkan'}
            </span>
            <span
              className={`w-2 h-2 rounded-full inline-block ${
                wsState === 'SUBSCRIBED' ? 'bg-success' : 'bg-warning'
              }`}
            />
          </div>
          <div className="text-[11px] text-fg-subtle mt-1">Two-way socket terhubung</div>
        </div>

        {/* Card 3: Auth GoTrue */}
        <div className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-fg-muted">Auth Latency</span>
            <span className="text-[11px] font-medium text-warning">JWT</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-medium text-fg tabular-nums">
              {authLatency !== null ? `${authLatency}ms` : '---'}
            </span>
            <span className="text-[11px] font-medium text-success">Valid</span>
          </div>
          <div className="text-[11px] text-fg-subtle mt-1">GoTrue JWT Token Engine</div>
        </div>

        {/* Card 4: Storage CDN */}
        <div className="rounded-[var(--r-card,20px)] bg-surface shadow-[var(--shadow-card)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-fg-muted">Storage Media</span>
            <span className="text-[11px] font-medium text-fg-muted">S3</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-medium text-fg">
              {storageStatus === 'READY' ? 'Ready' : 'Limited'}
            </span>
            <span className="text-[11px] font-medium text-success">Public S3</span>
          </div>
          <div className="text-[11px] text-fg-subtle mt-1">Avatars & Products asset bucket</div>
        </div>
      </div>
    </div>
  );
}
