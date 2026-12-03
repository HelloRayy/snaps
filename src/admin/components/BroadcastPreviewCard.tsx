import { useState } from 'react';
import { Bell, ExternalLink, Rocket, Smartphone, Volume2, Wifi, BatteryFull } from 'lucide-react';

interface BroadcastPreviewCardProps {
  title: string;
  message: string;
  targetType: 'all' | 'specific_class' | 'single_user';
  targetClass: string;
  selectedUsername?: string | null;
  soundChoice: string;
  actionType: 'none' | 'update_app' | 'external_url' | 'post_link';
  buttonLabel: string;
}

export function BroadcastPreviewCard({
  title,
  message,
  targetType,
  targetClass,
  selectedUsername,
  soundChoice,
  actionType,
  buttonLabel,
}: BroadcastPreviewCardProps) {
  const [previewMode, setPreviewMode] = useState<'lockscreen' | 'inapp'>('lockscreen');

  const targetSummary =
    targetType === 'all'
      ? 'Semua Siswa'
      : targetType === 'specific_class'
        ? targetClass.replace('grade:', 'Kelas ').replace('major:', 'Jurusan ')
        : selectedUsername
          ? `@${selectedUsername}`
          : '1 Siswa';

  const displayTitle = title.trim() || 'Judul Pengumuman Snaps';
  const displayMessage =
    message.trim() || 'Isi pesan notifikasi akan tampil di sini secara real-time saat kamu mengetik.';

  return (
    <div className="rounded-xl bg-surface border border-border-soft p-5 mb-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-fg-muted" />
          <h4 className="text-[14px] font-semibold text-fg">Live Preview HP Siswa</h4>
        </div>

        <div className="inline-flex rounded-lg bg-raised p-0.5 border border-border-soft">
          <button
            type="button"
            onClick={() => setPreviewMode('lockscreen')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              previewMode === 'lockscreen'
                ? 'bg-surface text-fg shadow-sm'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            Lockscreen
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('inapp')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              previewMode === 'inapp'
                ? 'bg-surface text-fg shadow-sm'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            In-App
          </button>
        </div>
      </div>

      {/* Phone Frame */}
      <div className="mx-auto max-w-[320px] rounded-[28px] bg-[#090B10] border-[3px] border-[#1F2430] p-3 shadow-xl">
        {/* Dynamic Island & Status Bar */}
        <div className="flex items-center justify-between px-2 pb-3 text-[11px] font-medium text-white/80 tabular-nums">
          <span>20:03</span>
          <div className="w-16 h-4 rounded-full bg-black border border-white/10" />
          <div className="flex items-center gap-1.5">
            <Wifi className="w-3 h-3" />
            <BatteryFull className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Screen Area */}
        <div className="rounded-[20px] bg-gradient-to-b from-[#131722] via-[#0F131D] to-[#0B0E16] p-3 min-h-[240px] flex flex-col justify-between">
          {previewMode === 'lockscreen' ? (
            <div className="py-2">
              <div className="text-center mb-4">
                <div className="text-[32px] font-light tracking-tight text-white leading-none tabular-nums">
                  20:03
                </div>
                <div className="text-[11px] text-white/50 mt-1">Kamis, 3 Des</div>
              </div>

              {/* Notification Card */}
              <div className="rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/10 p-3 text-white shadow-lg">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-4 rounded-md bg-[#3D38F5] flex items-center justify-center">
                      <Bell className="w-2.5 h-2.5 text-white" />
                    </div>
                    <span className="text-[11px] font-medium text-white/80">Snaps</span>
                    <span className="text-[10px] text-white/40">· Baru saja</span>
                  </div>
                </div>

                <div className="text-[13px] font-semibold text-white leading-snug">
                  {displayTitle}
                </div>
                <div className="text-[11.5px] text-white/75 mt-1 leading-relaxed whitespace-pre-line break-words">
                  {displayMessage}
                </div>

                {actionType !== 'none' && (
                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-1.5 text-[11px] font-medium text-[#9D99FF]">
                    {actionType === 'update_app' ? (
                      <Rocket className="w-3 h-3" />
                    ) : (
                      <ExternalLink className="w-3 h-3" />
                    )}
                    <span>{buttonLabel || 'Buka Tautan'}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-1">
              {/* In-App Banner */}
              <div className="rounded-xl bg-surface border border-border p-3 shadow-lg">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#3D38F5]/15 text-[#3D38F5] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold text-fg leading-snug">
                      {displayTitle}
                    </div>
                    <div className="text-[11.5px] text-fg-muted mt-0.5 leading-relaxed whitespace-pre-line break-words">
                      {displayMessage}
                    </div>
                    {actionType !== 'none' && (
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#3D38F5] text-white text-[11px] font-medium">
                          {buttonLabel || 'Buka Tautan'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Home Indicator */}
          <div className="mt-4 flex justify-center">
            <div className="w-20 h-1 rounded-full bg-white/20" />
          </div>
        </div>
      </div>

      {/* Meta Info */}
      <div className="mt-3 flex items-center justify-between text-[11.5px] text-fg-muted px-1">
        <span className="inline-flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5" />
          Nada: <span className="text-fg font-medium">{soundChoice}</span>
        </span>
        <span>
          Target: <span className="text-fg font-medium">{targetSummary}</span>
        </span>
      </div>
    </div>
  );
}
