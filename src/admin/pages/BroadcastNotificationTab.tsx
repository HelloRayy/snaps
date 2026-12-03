import { BatteryFull, Bell, CheckCircle2, ChevronDown, Circle, ExternalLink, Filter, History, Link2, Megaphone, Pin, Play, RefreshCw, Rocket, Send, Smartphone, Trash2, User, Users, Volume2, Wifi } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { adminService, type ProfileRow } from '../services/adminService';
import { supabase } from '@/services/api/supabase';

interface BroadcastNotificationTabProps {
  adminProfile?: ProfileRow | null;
}

const SMKN8_GRADES = ['X', 'XI', 'XII'] as const;
const SMKN8_MAJORS = ['PPLG', 'TJKT', 'DKV', 'PS', 'LK'] as const;
const SMKN8_CLASS_NUMS = ['1', '2', '3'] as const;

export function BroadcastNotificationTab({ adminProfile }: BroadcastNotificationTabProps) {
  // Form State
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetType, setTargetType] = useState<'all' | 'specific_class' | 'single_user'>('all');
  const [targetClass, setTargetClass] = useState<string>('grade:XI');
  const [targetUsername, setTargetUsername] = useState('');
  const [selectedUser, setSelectedUser] = useState<ProfileRow | null>(null);
  
  // Custom Sound Mock Field
  const [soundChoice, setSoundChoice] = useState<string>('snaps_update');
  const [customSoundUrl, setCustomSoundUrl] = useState<string>('');
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  // Action Link / Target Action Field
  const [actionType, setActionType] = useState<'none' | 'update_app' | 'external_url' | 'post_link'>('none');
  const [actionUrl, setActionUrl] = useState<string>('');
  const [buttonLabelPreset, setButtonLabelPreset] = useState<string>('Buka Tautan');
  const [customButtonLabel, setCustomButtonLabel] = useState<string>('');

  // Status & History State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isDeletingHistory, setIsDeletingHistory] = useState(false);

  // Search User Dropdown for Single User target
  const [userSuggestions, setUserSuggestions] = useState<ProfileRow[]>([]);
  const [isSearchingUser, setIsSearchingUser] = useState(false);

  const fetchHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const data = await adminService.getBroadcastHistory(15);
      setHistory(data);
    } catch (e: any) {
      console.warn('Gagal memuat riwayat broadcast:', e);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleDeleteAllHistory = async () => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus seluruh riwayat broadcast pengumuman sistem? Notifikasi di database akan dibersihkan.')) {
      return;
    }

    setIsDeletingHistory(true);
    try {
      await adminService.deleteAllBroadcastHistory();
      setHistory([]);
      setFeedbackMsg({
        type: 'success',
        text: 'Seluruh riwayat broadcast pengumuman sistem berhasil dihapus!',
      });
    } catch (err: any) {
      setFeedbackMsg({
        type: 'error',
        text: err?.message || 'Gagal menghapus riwayat broadcast.',
      });
    } finally {
      setIsDeletingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Search single user debounced
  useEffect(() => {
    if (targetType !== 'single_user') return;
    const q = targetUsername.trim();
    if (q.length < 2) {
      setUserSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingUser(true);
      try {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
          .limit(5);
        setUserSuggestions(data || []);
      } catch (err) {
        console.error('Search user error:', err);
      } finally {
        setIsSearchingUser(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [targetUsername, targetType]);

  // Audio preview simulation (synthesizer chime using Web Audio API)
  const handleTestSound = () => {
    if (isPlayingAudio) return;
    setIsPlayingAudio(true);
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (soundChoice === 'snaps_update') {
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
      } else if (soundChoice === 'snaps_warning') {
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.setValueAtTime(600, ctx.currentTime + 0.15);
      } else if (soundChoice === 'snaps_goofy') {
        osc.frequency.setValueAtTime(350, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(850, ctx.currentTime + 0.25);
      } else if (soundChoice === 'native') {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
      } else {
        // snaps_default (Pop)
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
      }

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);

      setTimeout(() => {
        setIsPlayingAudio(false);
      }, 400);
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setFeedbackMsg({ type: 'error', text: 'Judul dan isi pesan notifikasi wajib diisi.' });
      return;
    }

    if (targetType === 'single_user' && !selectedUser) {
      setFeedbackMsg({ type: 'error', text: 'Pilih pengguna target terlebih dahulu dari saran pencarian.' });
      return;
    }

    setIsSubmitting(true);
    setFeedbackMsg(null);

    const finalButtonLabel =
      actionType === 'external_url'
        ? (buttonLabelPreset === 'custom' ? customButtonLabel.trim() || 'Buka Tautan' : buttonLabelPreset)
        : actionType === 'update_app'
        ? 'Perbarui Aplikasi'
        : actionType === 'post_link'
        ? 'Lihat Postingan'
        : undefined;

    try {
      const res: any = await adminService.sendBroadcastNotification({
        title: title.trim(),
        message: message.trim(),
        targetType,
        targetClass: targetType === 'specific_class' ? targetClass : undefined,
        targetUserId: targetType === 'single_user' ? selectedUser?.id : undefined,
        soundUrl: soundChoice === 'custom' ? customSoundUrl : soundChoice,
        actionType,
        actionUrl: actionType !== 'none' ? actionUrl.trim() : undefined,
        actionButtonLabel: finalButtonLabel,
        adminId: adminProfile?.id,
      });

      let fcmInfo = '';
      if (res.totalTokensFound === 0) {
        fcmInfo = ' (Perhatian: Belum ada token HP di user_fcm_tokens, pastikan siswa sudah login di aplikasi v1.0.12)';
      } else if (res.fcmSentCount > 0 && res.fcmFailedCount === 0) {
        fcmInfo = ` (Push Google FCM berhasil terkirim ke seluruh ${res.fcmSentCount} perangkat)`;
      } else if (res.fcmSentCount > 0 && res.fcmFailedCount > 0) {
        fcmInfo = ` (Push Google FCM terkirim ke ${res.fcmSentCount} perangkat, ${res.fcmFailedCount} token kedaluwarsa dibersihkan)`;
      } else {
        fcmInfo = ` (Perhatian: ${res.totalTokensFound} token HP ditemukan namun ditolak Google FCM/kedaluwarsa. Minta siswa membuka Panduan Notifikasi di aplikasi untuk sinkronisasi token baru)`;
      }

      setFeedbackMsg({
        type: 'success',
        text: `Berhasil mengirim broadcast ke ${res.successCount} pengguna!${fcmInfo}`,
      });

      // Reset Form
      setTitle('');
      setMessage('');
      setSelectedUser(null);
      setTargetUsername('');
      setActionType('none');
      setActionUrl('');

      fetchHistory();
    } catch (err: any) {
      setFeedbackMsg({
        type: 'error',
        text: err?.message || 'Gagal mengirim broadcast notifikasi. Periksa koneksi atau izin database.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="broadcast-tab-wrapper">
      {/* Feedback Alert */}
      {feedbackMsg && (
        <div
          className={`alert ${feedbackMsg.type === 'success' ? 'alert-success' : 'alert-danger'} flex items-center justify-between mb-4`}
          style={{
            padding: '12px 18px',
            borderRadius: '10px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            fontSize: '13.5px',
          }}
        >
          <div className="flex items-center gap-2">
            <Circle className="w-3.5 h-3.5 inline-block shrink-0" />
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            type="button"
            className="btn-close"
            onClick={() => setFeedbackMsg(null)}
            style={{ fontSize: '11px' }}
          ></button>
        </div>
      )}

      {/* Main Grid: Form Kirim (Left) & Riwayat Log (Right) */}
      <div className="row">
        <div className="lg:col-span-7">
          <div
            className="au-card shadow-sm mb-4"
            style={{
              borderRadius: '12px',
              padding: '24px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-center justify-between mb-4 border-bottom pb-3">
              <div>
                <h4 className="title-2 mb-1" style={{ fontSize: '18px', fontWeight: 700, color: 'var(--fg)' }}>
                  <Megaphone className="w-3.5 h-3.5 inline-block shrink-0 mr-2" style={{ color: 'var(--select-text)' }} />
                  Form Broadcast Notifikasi
                </h4>
                <p className="text-muted mb-0" style={{ fontSize: '13px' }}>
                  Kirim pengumuman atau notifikasi instan langsung ke HP seluruh siswa atau target tertentu.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              {/* 1. Target Audiens */}
              <div className="mb-3">
                <label className="form-label fw-bold" style={{ fontSize: '13px', color: 'var(--fg)' }}>
                  Target Penerima Notifikasi
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetType('all');
                      setSelectedUser(null);
                    }}
                    className={`btn btn-sm ${
                      targetType === 'all' ? 'btn-primary' : 'btn-outline-secondary'
                    }`}
                    style={{
                      borderRadius: '8px',
                      padding: '6px 14px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      backgroundColor: targetType === 'all' ? 'var(--select-text)' : 'transparent',
                      borderColor: targetType === 'all' ? 'var(--select-text)' : 'var(--border)',
                    }}
                  >
                    <Users className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5" /> Semua Siswa
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTargetType('specific_class');
                      setSelectedUser(null);
                    }}
                    className={`btn btn-sm ${
                      targetType === 'specific_class' ? 'btn-primary' : 'btn-outline-secondary'
                    }`}
                    style={{
                      borderRadius: '8px',
                      padding: '6px 14px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      backgroundColor: targetType === 'specific_class' ? 'var(--select-text)' : 'transparent',
                      borderColor: targetType === 'specific_class' ? 'var(--select-text)' : 'var(--border)',
                    }}
                  >
                    <Filter className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5" /> Kelas Spesifik
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetType('single_user')}
                    className={`btn btn-sm ${
                      targetType === 'single_user' ? 'btn-primary' : 'btn-outline-secondary'
                    }`}
                    style={{
                      borderRadius: '8px',
                      padding: '6px 14px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      backgroundColor: targetType === 'single_user' ? 'var(--select-text)' : 'transparent',
                      borderColor: targetType === 'single_user' ? 'var(--select-text)' : 'var(--border)',
                    }}
                  >
                    <User className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5" /> 1 Pengguna
                  </button>
                </div>

                {/* Sub-pilihan jika targetType === 'specific_class' */}
                {targetType === 'specific_class' && (
                  <div className="mt-2 p-2.5 bg-light rounded-3 border" style={{ borderColor: 'var(--border)' }}>
                    <label className="form-label mb-1" style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                      Pilih Kelas Target:
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={targetClass}
                      onChange={(e) => setTargetClass(e.target.value)}
                      style={{ borderRadius: '6px', fontSize: '13px' }}
                    >
                      <optgroup label="Per Tingkat">
                        {SMKN8_GRADES.map((g) => (
                          <option key={g} value={`grade:${g}`}>
                            Kelas {g}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Per Jurusan">
                        {SMKN8_MAJORS.map((m) => (
                          <option key={m} value={m}>
                            Jurusan {m}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Kelas Spesifik">
                        {SMKN8_GRADES.flatMap((g) =>
                          SMKN8_MAJORS.flatMap((m) =>
                            SMKN8_CLASS_NUMS.map((num) => {
                              const label = `${g} ${m} ${num}`;
                              return (
                                <option key={label} value={label}>
                                  {label}
                                </option>
                              );
                            })
                          )
                        )}
                      </optgroup>
                    </select>
                  </div>
                )}

                {/* Sub-pilihan jika targetType === 'single_user' */}
                {targetType === 'single_user' && (
                  <div className="mt-2 p-2.5 bg-light rounded-3 border" style={{ borderColor: 'var(--border)' }}>
                    <label className="form-label mb-1" style={{ fontSize: '12px', color: 'var(--fg-muted)' }}>
                      Cari Username / Nama Siswa:
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm mb-1"
                      placeholder="Ketik min 2 huruf..."
                      value={targetUsername}
                      onChange={(e) => {
                        setTargetUsername(e.target.value);
                        setSelectedUser(null);
                      }}
                      style={{ borderRadius: '6px', fontSize: '13px' }}
                    />
                    {isSearchingUser && (
                      <div className="text-muted small mt-1">Mencari siswa...</div>
                    )}
                    {userSuggestions.length > 0 && !selectedUser && (
                      <div
                        className="list-group shadow-sm mt-1"
                        style={{ maxHeight: '140px', overflowY: 'auto' }}
                      >
                        {userSuggestions.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            className="list-group-item list-group-item-action py-1.5 px-2 text-start"
                            style={{ fontSize: '12.5px' }}
                            onClick={() => {
                              setSelectedUser(u);
                              setTargetUsername(`@${u.username || u.full_name}`);
                              setUserSuggestions([]);
                            }}
                          >
                            <strong>{u.full_name}</strong> (@{u.username}) - {u.class_group || 'Umum'}
                          </button>
                        ))}
                      </div>
                    )}
                    {selectedUser && (
                      <div className="badge bg-success mt-1 p-1.5 text-wrap">
                        Target terpilih: {selectedUser.full_name} (@{selectedUser.username})
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Judul Notifikasi */}
              <div className="mb-3">
                <label className="form-label fw-bold" style={{ fontSize: '13px', color: 'var(--fg)' }}>
                  Judul Notifikasi <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: Pemeliharaan Sistem / Promo Kantin Sekolah"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={75}
                  required
                  style={{ borderRadius: '8px', fontSize: '13.5px' }}
                />
                <div className="text-end text-muted mt-0.5" style={{ fontSize: '11px' }}>
                  {title.length}/75 karakter
                </div>
              </div>

              {/* 3. Pesan Notifikasi */}
              <div className="mb-3">
                <label className="form-label fw-bold" style={{ fontSize: '13px', color: 'var(--fg)' }}>
                  Isi Pesan Notifikasi <span className="text-danger">*</span>
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Tuliskan pengumuman yang ingin disampaikan ke siswa..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={280}
                  required
                  style={{ borderRadius: '8px', fontSize: '13.5px', resize: 'vertical' }}
                ></textarea>
                <div className="text-end text-muted mt-0.5" style={{ fontSize: '11px' }}>
                  {message.length}/280 karakter
                </div>
              </div>

              {/* 4. Custom Sound Notif Selection (Mock / Ready for Real App) */}
              <div
                className="mb-4 p-3 rounded-3"
                style={{ background: 'var(--subtle)', border: '1px dashed var(--border)' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <label className="form-label fw-bold mb-0" style={{ fontSize: '13px', color: 'var(--fg)' }}>
                    <Volume2 className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5 text-primary" />
                    Kustomisasi Nada Suara (Custom Sound)
                  </label>
                  <button
                    type="button"
                    onClick={handleTestSound}
                    className="btn btn-sm btn-outline-primary"
                    style={{ borderRadius: '6px', fontSize: '11.5px', padding: '3px 8px' }}
                  >
                    <Play className="w-3.5 h-3.5 inline-block shrink-0 mr-1" /> Tes Suara
                  </button>
                </div>
                <p className="text-muted mb-2" style={{ fontSize: '12px' }}>
                  Pilih efek nada audio yang akan berdering di smartphone siswa saat pesan ini diterima.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <select
                      className="form-select form-select-sm"
                      value={soundChoice}
                      onChange={(e) => setSoundChoice(e.target.value)}
                      style={{ borderRadius: '6px', fontSize: '12.5px' }}
                    >
                      <option value="snaps_update">Snaps Update (Pengumuman & Update Fitur)</option>
                      <option value="snaps_default">Snaps Pop (Default Bawaan / DM)</option>
                      <option value="snaps_warning">Snaps Warning (Peringatan & Keamanan)</option>
                      <option value="snaps_goofy">Snaps Goofy (Event & Seru)</option>
                      <option value="native">Nada Bawaan Sistem HP (Default OS)</option>
                    </select>
                  </div>

                      {soundChoice === 'custom' && (
                    <div className="sm:col-span-6">
                      <input
                        type="url"
                        className="form-control form-control-sm"
                        placeholder="https://domain.com/sound.mp3"
                        value={customSoundUrl}
                        onChange={(e) => setCustomSoundUrl(e.target.value)}
                        style={{ borderRadius: '6px', fontSize: '12px' }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Action Link / Aksi Tombol (Full Open & Direct Action) */}
              <div
                className="mb-4 p-3 rounded-3"
                style={{ background: 'var(--subtle)', border: '1px solid var(--border)' }}
              >
                <label className="form-label fw-bold mb-1" style={{ fontSize: '13px', color: 'var(--fg)' }}>
                  <Link2 className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5 text-primary" />
                  Aksi Tombol / Tautan Lampiran (Opsional)
                </label>
                <p className="text-muted mb-2" style={{ fontSize: '12px' }}>
                  Sematkan tombol aksi di dalam pop-up modal pengumuman (misal: tombol update app atau buka link web).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <select
                      className="form-select form-select-sm"
                      value={actionType}
                      onChange={(e: any) => setActionType(e.target.value)}
                      style={{ borderRadius: '6px', fontSize: '12.5px' }}
                    >
                      <option value="none">Tanpa Tombol (Hanya Teks Pengumuman)</option>
                      <option value="update_app">🚀 Tombol Pembaruan Aplikasi (In-App Update)</option>
                      <option value="external_url">🌐 Buka URL Web / Link Eksternal</option>
                      <option value="post_link">📌 Buka Postingan Tertentu (UUID)</option>
                    </select>
                  </div>

                  {actionType === 'external_url' && (
                    <div className="col-12 mt-2">
                      <label className="form-label mb-1 text-muted" style={{ fontSize: '11.5px', fontWeight: 600 }}>
                        Alamat URL Tujuan:
                      </label>
                      <input
                        type="url"
                        className="form-control form-control-sm mb-2"
                        placeholder="https://forms.gle/... atau https://domain.com/..."
                        value={actionUrl}
                        onChange={(e) => setActionUrl(e.target.value)}
                        required
                        style={{ borderRadius: '6px', fontSize: '12px' }}
                      />

                      <label className="form-label mb-1 text-muted" style={{ fontSize: '11.5px', fontWeight: 600 }}>
                        Teks Tombol Aksi di Notifikasi HP:
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-6">
                          <select
                            className="form-select form-select-sm"
                            value={buttonLabelPreset}
                            onChange={(e) => setButtonLabelPreset(e.target.value)}
                            style={{ borderRadius: '6px', fontSize: '12px' }}
                          >
                            <option value="Buka Tautan">Buka Tautan (Default Samsung)</option>
                            <option value="Lihat Detail">Lihat Detail (Info Lengkap)</option>
                            <option value="Kunjungi Web">Kunjungi Web (Website)</option>
                            <option value="Isi Formulir">Isi Formulir (Google Forms)</option>
                            <option value="Daftar Sekarang">Daftar Sekarang (Pendaftaran)</option>
                            <option value="custom">✏️ Kustomisasi Teks Sendiri...</option>
                          </select>
                        </div>
                        {buttonLabelPreset === 'custom' && (
                          <div className="sm:col-span-6">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Ketik teks tombol (maks 20 huruf)"
                              value={customButtonLabel}
                              onChange={(e) => setCustomButtonLabel(e.target.value)}
                              maxLength={20}
                              style={{ borderRadius: '6px', fontSize: '12px' }}
                              required
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {actionType === 'post_link' && (
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="ID Postingan (UUID post misal: 123e4567-...)"
                        value={actionUrl}
                        onChange={(e) => setActionUrl(e.target.value)}
                        required
                        style={{ borderRadius: '6px', fontSize: '12px' }}
                      />
                    </div>
                  )}

                  {actionType === 'update_app' && (
                    <div className="sm:col-span-7">
                      <div className="p-1.5 px-2 bg-surface rounded border small text-primary" style={{ fontSize: '12px' }}>
                        <CheckCircle2 className="w-3.5 h-3.5 inline-block shrink-0 mr-1" />
                        Akan otomatis memicu pop-up in-app update langsung di HP siswa.
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-content-end gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary px-4 py-2"
                  style={{
                    backgroundColor: 'var(--select-text)',
                    borderColor: 'var(--select-text)',
                    borderRadius: '8px',
                    fontWeight: 600,
                    fontSize: '13.5px',
                  }}
                >
                  {isSubmitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm mr-1.5" role="status"></span>
                      Mengirimkan Broadcast...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 inline-block shrink-0 mr-1.5" />
                      Kirim Broadcast Sekarang
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Riwayat & Live Preview Simulation */}
        <div className="lg:col-span-5">
          {/* Live Mobile Notification Shade Preview (Samsung OneUI / Android 14) */}
          <div
            className="au-card shadow-sm mb-4"
            style={{
              borderRadius: '12px',
              padding: '20px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <h5 className="mb-0" style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--fg)' }}>
                <Smartphone className="w-3.5 h-3.5 inline-block shrink-0 mr-2 text-primary" />
                Pratinjau Nyata di HP Pengguna
              </h5>
              <span className="badge bg-light text-secondary border" style={{ fontSize: '10px' }}>
                Status Bar & Drawer
              </span>
            </div>

            {/* Mock Smartphone Frame */}
            <div
              style={{
                borderRadius: '18px',
                background: 'var(--fg)',
                padding: '12px 10px 18px 10px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.15)',
              }}
            >
              {/* Phone Status Bar Top Indicators */}
              <div className="flex justify-between items-center px-2 mb-2 text-white" style={{ fontSize: '11px', opacity: 0.85 }}>
                <span className="fw-semibold">08:45</span>
                <div className="flex gap-1.5 items-center">
                  <Bell className="w-3.5 h-3.5 inline-block shrink-0 text-warning" style={{ fontSize: '10px' }} />
                  <Wifi className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10px' }} />
                  <BatteryFull className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '11px' }} />
                </div>
              </div>

              {/* Samsung OneUI Expandable Notification Card */}
              <div
                style={{
                  background: 'var(--surface)',
                  borderRadius: '14px',
                  padding: '14px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
                }}
              >
                {/* Header App Info */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <div
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '6px',
                        background: 'var(--select-text)',
                        color: 'var(--surface)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        fontWeight: 800,
                      }}
                    >
                      S
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--fg)' }}>Snaps</span>
                    <span style={{ fontSize: '11px', color: 'var(--fg-subtle)' }}>• Baru saja</span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 inline-block shrink-0 text-muted" style={{ fontSize: '10px' }} />
                </div>

                {/* Content: Title & Full Expanded Message */}
                <div style={{ paddingLeft: '2px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--fg)', lineHeight: 1.35 }} className="mb-1">
                    {title.trim() || 'Judul Notifikasi Pengumuman'}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--fg-muted)',
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {message.trim() || 'Teks pengumuman broadcast lengkap akan otomatis terbentang (auto-expanded) secara penuh di status bar tanpa terpotong.'}
                  </div>
                </div>

                {/* Android / Samsung Quick Action Button Row */}
                {actionType !== 'none' && (
                  <div className="mt-3 pt-2.5 border-top flex flex-wrap gap-2">
                    {actionType === 'external_url' && (
                      <div
                        className="d-inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill shadow-xs"
                        style={{
                          background: 'var(--raised)',
                          border: '1px solid var(--border)',
                          color: 'var(--fg)',
                          fontSize: '11.5px',
                          fontWeight: 600,
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 inline-block shrink-0 text-primary" style={{ fontSize: '10.5px' }} />
                        <span>
                          {buttonLabelPreset === 'custom'
                            ? customButtonLabel.trim() || 'Buka Tautan'
                            : buttonLabelPreset}
                        </span>
                      </div>
                    )}

                    {actionType === 'update_app' && (
                      <div
                        className="d-inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill"
                        style={{
                          background: 'var(--select-soft)',
                          border: '1px solid #c7d2fe',
                          color: '#3730a3',
                          fontSize: '11.5px',
                          fontWeight: 600,
                        }}
                      >
                        <Rocket className="w-3.5 h-3.5 inline-block shrink-0" style={{ fontSize: '10.5px' }} />
                        <span>Perbarui Aplikasi</span>
                      </div>
                    )}

                    {actionType === 'post_link' && (
                      <div
                        className="d-inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill"
                        style={{
                          background: 'var(--raised)',
                          border: '1px solid var(--border)',
                          color: 'var(--fg)',
                          fontSize: '11.5px',
                          fontWeight: 600,
                        }}
                      >
                        <Pin className="w-3.5 h-3.5 inline-block shrink-0 text-primary" style={{ fontSize: '10.5px' }} />
                        <span>Lihat Postingan</span>
                      </div>
                    )}

                    <div
                      className="d-inline-flex items-center px-2 py-1.5 text-muted"
                      style={{ fontSize: '11px', fontWeight: 500 }}
                    >
                      Buka Snaps
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Riwayat Broadcast Terakhir */}
          <div
            className="au-card shadow-sm"
            style={{
              borderRadius: '12px',
              padding: '20px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-center justify-between mb-3 border-bottom pb-2">
              <h5 className="mb-0" style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--fg)' }}>
                <History className="w-3.5 h-3.5 inline-block shrink-0 mr-2 text-secondary" />
                Riwayat Pengiriman Sistem
              </h5>
              <div className="flex items-center gap-1.5">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteAllHistory}
                    disabled={isDeletingHistory || isLoadingHistory}
                    className="btn btn-sm btn-outline-danger"
                    title="Hapus / Bersihkan Seluruh Riwayat"
                    style={{ fontSize: '11px', borderRadius: '6px', padding: '3px 8px' }}
                  >
                    <Trash2 className="w-3.5 h-3.5 inline-block shrink-0" />
                    {isDeletingHistory ? 'Menghapus...' : 'Hapus Semua'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={fetchHistory}
                  disabled={isLoadingHistory || isDeletingHistory}
                  className="btn btn-sm btn-light border"
                  title="Segarkan Riwayat"
                  style={{ fontSize: '11px', borderRadius: '6px', padding: '3px 8px' }}
                >
                  <RefreshCw className={`w-3.5 h-3.5 inline-block shrink-0 ${isLoadingHistory ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {isLoadingHistory ? (
              <div className="text-center py-4 text-muted small">Memuat riwayat...</div>
            ) : history.length === 0 ? (
              <div className="text-center py-4 text-muted small">
                Belum ada riwayat broadcast pengumuman.
              </div>
            ) : (
              <div className="broadcast-history-list" style={{ maxHeight: '380px', overflowY: 'auto' }}>
                {history.map((item, index) => (
                  <div
                    key={item.id}
                    className="py-3"
                    style={{
                      borderBottom: index !== history.length - 1 ? '1px solid var(--border)' : 'none',
                      fontSize: '12px',
                    }}
                  >
                    <div className="flex justify-between items-center mb-1.5">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span style={{ color: 'var(--fg)', fontSize: '13.5px', fontWeight: 650 }}>
                          {item.title}
                        </span>
                        {item.recipientCount > 1 ? (
                          <span
                            className="badge"
                            style={{
                              background: 'var(--select-soft)',
                              color: '#3730a3',
                              fontSize: '10px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '12px',
                            }}
                          >
                            <Users className="w-3.5 h-3.5 inline-block shrink-0 mr-1" style={{ fontSize: '9px' }} />
                            {item.recipientCount} Penerima
                          </span>
                        ) : (
                          <span
                            className="badge"
                            style={{
                              background: 'var(--raised)',
                              color: 'var(--fg-muted)',
                              fontSize: '10px',
                              fontWeight: 500,
                              padding: '2px 8px',
                              borderRadius: '12px',
                            }}
                          >
                            <User className="w-3.5 h-3.5 inline-block shrink-0 mr-1" style={{ fontSize: '9px' }} />
                            1 Penerima
                          </span>
                        )}
                      </div>
                      <span className="text-muted" style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                        {new Date(item.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div
                      style={{
                        color: 'var(--fg-muted)',
                        fontSize: '12px',
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {item.message}
                    </div>

                    {item.action_type && item.action_type !== 'none' && (
                      <div
                        className="mt-2 flex items-center gap-1.5"
                        style={{ fontSize: '11px', color: 'var(--fg-muted)' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 inline-block shrink-0" />
                        <span className="text-truncate">
                          Aksi:{' '}
                          {item.action_type === 'update_app'
                            ? 'Update APK'
                            : item.action_type === 'external_url'
                            ? item.action_url || 'Buka Link Web'
                            : 'Buka Postingan'}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
