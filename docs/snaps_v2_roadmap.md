# Roadmap & Catatan Konsep Snaps v2 (Target: Akhir Januari 2027)

**Status:** Catatan Perencanaan (Belum Dieksekusi)  
**Tanggal Dicatat:** 17 Desember 2026

---

## 1. Arah Produk v2.0 (100% Social + Social Branding)

- **Feed Utama**: Fokus penuh ke media sosial komunitas SMKN 8 Semarang (Threads-style, bersih dari harga/tombol jualan).
- **Fitur Jualan (v2.1)**: Dipisah ke halaman/tab khusus ala TikTok Shop setelah v2.0 stabil.

---

## 2. Konsep Social Branding — Tab `Karya` di Profil

- **Layout List**: **1 Kolom (Full-width)** agar judul dan deskripsi lega di semua ukuran HP siswa.
- **Isi Kartu `Karya`**:
  - Thumbnail gambar (opsional, rasio 16:9 atau 4:3, `borderRadius: 12px`; disembunyikan otomatis jika karya berupa teks/link saja).
  - **Judul Karya** (`15px`–`16px`, `FontWeight.w600`).
  - **Deskripsi Singkat** (maksimal 2 baris, warna muted).
  - **Tag Skill / Jurusan** (pill kecil, misal `PPLG`, `Flutter`, `DKV`) + indikator **Link**.
- **Detail Page (`!= Feed Detail`)**:
  - Saat diklik, membuka halaman **Detail Karya** khusus (bukan `PostDetailScreen`): galeri foto penuh, judul & deskripsi lengkap, daftar skill, dan tombol **`Buka Link / Demo`**.
- **Header Profil**:
  - Tambah **Badge Jurusan / Role** (misal `PPLG`, `OSIS`) + 1 slot link portofolio (GitHub/Behance/IG).

---

## 3. Target Timeline 6 Minggu (17 Des – 31 Jan)

1. **Minggu 1 (17–24 Des)**: Polish UI & Design System (konsistensi `LucideIcons`, ukuran ikon Love & hit area `44x44`, hapus label lokasi redundan `"SMKN 8 Semarang"`, tutup sisa edge case marketplace).
2. **Minggu 2 (25–31 Des)**: Performa 60/120 FPS (`memCacheWidth`, `flutter_image_compress`, global `BouncingScrollPhysics`, audit `HapticFeedback`, chat `reverse: true`).
3. **Minggu 3–4 (1–15 Jan)**: Implementasi `share_plus` + PWA Open Graph preview + Tab `Karya` (Social Branding).
4. **Minggu 5–6 (16–31 Jan)**: Beta test di HP siswa (Xiaomi/Oppo/Vivo) & rilis **Snaps v2.0.0** via `./scripts/auto_release.sh`.
