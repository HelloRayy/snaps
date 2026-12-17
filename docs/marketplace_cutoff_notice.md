# Pemberitahuan Resmi: Penutupan Sementara Fitur Jualan (Marketplace) Snaps

**Tanggal Berlaku:** 17 Desember 2026  
**Status:** Dinonaktifkan (Social-Only Mode)

---

## Ringkasan Keputusan

Mulai hari ini, **Snaps** memfokuskan seluruh pengalaman aplikasi ke **media sosial komunitas SMKN 8 Semarang** (diskusi, polling, dan interaksi antar siswa/staf). Fitur jualan (Marketplace, tombol "Beli Sekarang", bar beli COD, dan opsi membuat postingan jualan) dinonaktifkan sementara dari antarmuka aplikasi.

## Dampak bagi Pengguna

1. **Postingan Lama**: Postingan jualan yang sudah terbit sebelumnya tetap aman dan tampil sebagai postingan biasa tanpa tombol transaksi.
2. **Pembuatan Postingan Baru**: Opsi untuk menandai postingan sebagai barang jualan/COD disembunyikan.
3. **Data & Kode**: Fitur tidak dihapus permanen dari codebase, melainkan dinonaktifkan di lapisan UI agar sewaktu-waktu dapat dievaluasi kembali.

## Catatan Teknis (Edge Cases)

- Entry point yang dinonaktifkan: `PostBuyNowButton`, `StickyBuyBar`, dan `CreatePostSellingToggle`.
- Jika ditemukan deep link atau filter tab market lama yang masih mengarah ke transaksi, akan ditutup pada iterasi berikutnya.
