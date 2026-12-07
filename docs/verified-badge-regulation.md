# Regulasi Verified Badge - Snaps (Media Sosial SMKN 8 Semarang)

## Tujuan Utama
Snaps adalah platform media sosial ekosistem SMKN 8 Semarang (feed diskusi ala Threads, interaksi komunitas, dan lapak siswa). Verified badge (`is_verified`) berfungsi sebagai **penanda keaslian identitas (anti-impersonation)** dan **kredibilitas akun** di timeline, bukan sekadar hiasan profil.

## Kriteria Penerima Verified Badge

1. **Akun Resmi Institusi & Organisasi (Otomatis / Prioritas)**
   - Akun resmi sekolah, guru, dan staf.
   - Akun resmi jurusan (PPLG, DKV, Kuliner, dll).
   - Akun resmi organisasi dan ekstrakurikuler (OSIS, MPK, Pramuka, dll).

2. **Siswa / Kreator Tervalidasi**
   - Akun terikat dengan **NIS valid** dan menggunakan identitas asli (bukan akun anonim/kloningan).
   - Aktif berkontribusi positif di feed (thread diskusi, karya jurusan, atau informasi kegiatan sekolah) tanpa riwayat pelanggaran.

3. **Penjual Terpercaya (Opsional Tambahan)**
   - Siswa yang aktif berjualan di fitur market dengan riwayat transaksi COD aman tanpa laporan penipuan.

## Aturan Pengajuan & Validasi
- **Sumber Kebenaran**: Status `is_verified` disimpan di tabel `profiles` (kolom `is_verified` boolean, dan ke depannya dapat ditambah `verified_reason` atau `verified_type`).
- **Kontrol Akses**: User biasa tidak dapat mengubah status `is_verified` sendiri dari aplikasi; perubahan hanya dilakukan oleh sistem/admin.

## Aturan Pencabutan (Revoke)
Verified badge dapat dicabut sewaktu-waktu apabila akun:
- Terbukti menyebarkan hoaks, ujaran kebencian, atau perundungan (bullying).
- Melakukan penipuan transaksi atau menyalahgunakan identitas resmi.
- Memindahtangankan atau memperjualbelikan akun ke pihak lain.
