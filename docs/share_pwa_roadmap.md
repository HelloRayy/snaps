# Roadmap Fitur Share & Rich Preview (Snaps -> PWA -> App)

**Status:** Rencana / Diskusi Nanti  
**Tanggal Dicatat:** 17 Desember 2026

---

## Alur yang Diinginkan

1. **Sisi Pengirim (Flutter App via `share_plus`)**
   - Saat user tap tombol Share pada post atau profil, aplikasi memanggil menu Share bawaan OS (WhatsApp, IG, Telegram, Copy Link) dengan URL web PWA (contoh: `https://domain-pwa.com/post/123`).

2. **Rich Preview di Medsos (Open Graph di PWA)**
   - Halaman web PWA menyediakan meta tag Open Graph (`og:title`, `og:description`, `og:image`) di `<head>` HTML.
   - Saat link ditempel di WhatsApp/X/Telegram, otomatis muncul kartu preview rapi berisi nama author, cuplikan teks, dan foto post.

3. **Sisi Penerima (PWA -> Download App / App Links)**
   - **Belum install aplikasi Snaps**: Link terbuka di browser sebagai PWA yang menampilkan isi post + **Pop Overlay / Bottom Banner** ajakan *"Buka di Aplikasi Snaps"* dengan tombol Download APK.
   - **Sudah install aplikasi Snaps**: Android **App Links** (`assetlinks.json` + `intent-filter`) langsung menangkap URL dan membuka halaman post di dalam aplikasi Flutter.
