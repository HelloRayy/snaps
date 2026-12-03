import React, { useState } from 'react';
import { Shield, ArrowLeft } from 'lucide-react';
import { supabase } from '@/services/api/supabase';
import { adminService } from '../services/adminService';
import { adminSecurityService } from '../services/adminSecurityService';
import { SnapsLogoSvg } from '@/ui/components/brand/SnapsLogoSvg';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  PasswordInput,
} from '../components/uistacks';
import '../styles/uistacks-tokens.css';

interface AdminLoginPageProps {
  onSuccess: () => void;
  onBackToApp?: () => void;
}

export function AdminLoginPage({ onSuccess, onBackToApp }: AdminLoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Silakan isi email dan kata sandi Anda.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim(),
      });

      if (error) {
        throw new Error(error.message || 'Gagal masuk. Periksa kembali email dan kata sandi.');
      }

      if (!data.user) {
        throw new Error('Sesi pengguna tidak ditemukan.');
      }

      // Validasi role admin di tabel profiles
      const isAdmin = await adminService.checkIsAdmin(data.user.id);
      if (!isAdmin) {
        await supabase.auth.signOut();
        setErrorMessage(
          'Akses ditolak: Akun Anda tidak memiliki hak otorisasi Admin SMKN 8 Semarang.'
        );
        setIsLoading(false);
        return;
      }

      // Daftarkan token sesi aktif tunggal & catat log audit
      await adminSecurityService.registerNewSessionToken(data.user.id);
      await adminSecurityService.logActivity({
        adminEmail: data.user.email || email.trim(),
        action: 'LOGIN_PASSWORD',
        targetInfo: 'Otentikasi berhasil via email/kata sandi',
      });

      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat otentikasi admin.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-uistacks dark min-h-screen bg-bg text-fg flex flex-col justify-center items-center px-4 py-12 relative">
      {onBackToApp && (
        <div className="absolute top-6 left-6">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBackToApp}
            leadingIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            Kembali ke Aplikasi Siswa
          </Button>
        </div>
      )}

      <div className="w-full max-w-[420px] space-y-6">
        {/* Header Branding */}
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center rounded-2xl bg-surface px-4 py-2.5 shadow-[var(--shadow-card)]">
              <SnapsLogoSvg height={28} />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-[20px] font-medium tracking-[-0.02em] text-fg">
                Admin Portal
              </h1>
              <Badge tone="neutral" variant="soft" size="sm">
                Internal
              </Badge>
            </div>
            <p className="text-[13px] leading-5 text-fg-muted">
              Sistem Manajemen Terpadu Marketplace & Feed SMKN 8 Semarang
            </p>
          </div>
        </div>

        {/* Login Card */}
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-border-soft">
            <Shield className="h-4 w-4 text-fg-muted" />
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-fg-muted">
              Otentikasi Administrator
            </span>
          </div>

          {errorMessage && (
            <AlertBanner
              variant="danger"
              title="Otentikasi Gagal"
              dismissible={false}
            >
              {errorMessage}
            </AlertBanner>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Administrator"
              type="email"
              required
              placeholder="admin@snapan.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              size="lg"
              clearable
              onClear={() => setEmail('')}
            />

            <PasswordInput
              label="Kata Sandi"
              required
              placeholder="Masukkan kata sandi"
              value={password}
              onValueChange={setPassword}
              disabled={isLoading}
              meter={false}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                shape="rounded"
                loading={isLoading}
                className="w-full"
              >
                {isLoading ? 'Memverifikasi Hak Akses...' : 'Masuk ke Portal Admin'}
              </Button>
            </div>
          </form>
        </Card>

        {/* Footer info */}
        <p className="text-center text-[12px] leading-5 text-fg-subtle">
          Hanya dapat diakses oleh akun terverifikasi dengan role{' '}
          <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-fg">
            admin
          </code>{' '}
          pada basis data SMKN 8 Semarang.
        </p>
      </div>
    </div>
  );
}
