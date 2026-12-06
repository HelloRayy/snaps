import { useState } from 'react';
import { Ban, LockOpen, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { adminService, type ProfileRow } from '../services/adminService';
import { Button, Modal, Textarea } from './uistacks';

interface UsersBulkActionBarProps {
  selectedIds: string[];
  users: ProfileRow[];
  onClearSelection: () => void;
  onSuccess: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}

const DURATION_OPTIONS: { label: string; hours: number | null }[] = [
  { label: '24 Jam', hours: 24 },
  { label: '3 Hari', hours: 72 },
  { label: '7 Hari', hours: 168 },
  { label: 'Permanen', hours: null },
];

export function UsersBulkActionBar({
  selectedIds,
  users,
  onClearSelection,
  onSuccess,
  onError,
}: UsersBulkActionBarProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendDuration, setSuspendDuration] = useState<number | null>(72);
  const [suspendReason, setSuspendReason] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  if (selectedIds.length === 0) return null;

  const selectedUsers = users.filter((u) => selectedIds.includes(u.id));
  const nonAdminIds = selectedUsers.filter((u) => u.role !== 'admin').map((u) => u.id);
  const skippedAdminCount = selectedUsers.length - nonAdminIds.length;

  const runAction = async (
    actionKey: string,
    fn: () => Promise<void>,
    successText: string
  ) => {
    setBusyAction(actionKey);
    try {
      await fn();
      onClearSelection();
      await onSuccess(successText);
    } catch (err: any) {
      onError(err?.message || 'Sebagian akun gagal diproses.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-surface px-4 py-2.5 shadow-[var(--shadow-overlay)] border border-border max-w-[95vw]">
        <span className="text-[13px] font-medium text-fg tabular-nums pr-1 border-r border-border-soft">
          {selectedIds.length} siswa dipilih
        </span>

        <Button
          type="button"
          variant="primary"
          size="xs"
          loading={busyAction === 'verify'}
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              'verify',
              () => adminService.bulkVerifyUsers(selectedIds, true),
              `${selectedIds.length} siswa berhasil diverifikasi.`
            )
          }
          leadingIcon={<UserCheck className="w-3.5 h-3.5" />}
        >
          Verifikasi
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="xs"
          loading={busyAction === 'unverify'}
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              'unverify',
              () => adminService.bulkVerifyUsers(selectedIds, false),
              `Verifikasi ${selectedIds.length} siswa berhasil dicabut.`
            )
          }
          leadingIcon={<UserX className="w-3.5 h-3.5" />}
        >
          Cabut Verif
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="xs"
          disabled={busyAction !== null || nonAdminIds.length === 0}
          onClick={() => {
            setSuspendReason('');
            setSuspendDuration(72);
            setIsSuspendModalOpen(true);
          }}
          leadingIcon={<Ban className="w-3.5 h-3.5 text-warning-text" />}
        >
          Suspend / Ban
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="xs"
          loading={busyAction === 'unsuspend'}
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              'unsuspend',
              () => adminService.bulkUnsuspendUsers(selectedIds),
              `${selectedIds.length} akun siswa berhasil dipulihkan.`
            )
          }
          leadingIcon={<LockOpen className="w-3.5 h-3.5 text-success-text" />}
        >
          Pulihkan
        </Button>

        <Button
          type="button"
          variant="destructive"
          size="xs"
          disabled={busyAction !== null || nonAdminIds.length === 0}
          onClick={() => setIsDeleteModalOpen(true)}
          leadingIcon={<Trash2 className="w-3.5 h-3.5" />}
        >
          Hapus
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={busyAction !== null}
          onClick={onClearSelection}
          leadingIcon={<X className="w-3.5 h-3.5" />}
        >
          Batal
        </Button>
      </div>

      {/* Modal Suspend / Ban Massal */}
      <Modal
        open={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        title={`Suspend / Ban ${nonAdminIds.length} Akun Siswa`}
        description="Akun yang ditangguhkan tidak dapat masuk atau berinteraksi di aplikasi sampai masa hukuman berakhir."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => setIsSuspendModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={busyAction === 'suspend'}
              disabled={!suspendReason.trim() || nonAdminIds.length === 0}
              onClick={async () => {
                await runAction(
                  'suspend',
                  () =>
                    adminService.bulkSuspendUsers(
                      nonAdminIds,
                      suspendReason,
                      suspendDuration
                    ),
                  `${nonAdminIds.length} akun siswa berhasil ditangguhkan.`
                );
                setIsSuspendModalOpen(false);
              }}
            >
              Terapkan Suspend
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {skippedAdminCount > 0 && (
            <p className="text-[12px] text-warning-text bg-warning/10 border border-warning/25 rounded-lg px-3 py-2">
              {skippedAdminCount} akun admin yang ikut terpilih otomatis dilewati demi keamanan.
            </p>
          )}

          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-fg">Durasi Penangguhan</label>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <Button
                  key={opt.label}
                  type="button"
                  size="xs"
                  variant={suspendDuration === opt.hours ? 'primary' : 'secondary'}
                  onClick={() => setSuspendDuration(opt.hours)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-fg">Alasan Penangguhan</label>
            <Textarea
              rows={3}
              placeholder="Contoh: Melanggar tata tertib transaksi COD / spam berulang..."
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Modal Hapus Permanen Massal */}
      <Modal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={`Hapus Permanen ${nonAdminIds.length} Akun`}
        description="Tindakan ini tidak dapat dibatalkan. Profil, postingan, dan sesi akun terkait akan dihapus."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={busyAction === 'delete'}
              disabled={nonAdminIds.length === 0}
              onClick={async () => {
                await runAction(
                  'delete',
                  () => adminService.bulkDeleteUsers(nonAdminIds),
                  `${nonAdminIds.length} akun siswa berhasil dihapus permanen.`
                );
                setIsDeleteModalOpen(false);
              }}
            >
              Ya, Hapus Permanen
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-[13px] text-fg-muted leading-relaxed">
          {skippedAdminCount > 0 && (
            <p className="text-[12px] text-warning-text bg-warning/10 border border-warning/25 rounded-lg px-3 py-2">
              {skippedAdminCount} akun admin otomatis dikecualikan dari penghapusan massal.
            </p>
          )}
          <p>
            Yakin ingin menghapus permanen <strong className="text-fg">{nonAdminIds.length} akun siswa</strong> yang dipilih? NIS mereka akan dibebaskan kembali di buku induk.
          </p>
        </div>
      </Modal>
    </>
  );
}
