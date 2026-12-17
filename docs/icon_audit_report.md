# Audit Konsistensi & Ukuran Ikon Flutter (Snaps)

**Tanggal:** 2026-12-17  
**Cakupan:** Seluruh codebase `lib/` (fokus utama `feed`, `checkout`, `messages`, `create_post`, `profile`, `activity`).  
**Status:** Audit saja (belum ada perubahan kode).

---

## 1. Ringkasan Temuan Utama

1. **Tiga Family Ikon Tercampur**:
   - Standar resmi proyek adalah `LucideIcons.*`, namun masih ditemukan puluhan file menggunakan `CupertinoIcons.*` (~55 file) dan Material `Icons.*` (~44 file).
2. **Ikon Love (Like) di Feed & Comment Tidak Seragam dan Kekecilan**:
   - `FeedHeartIcon` (`lib/features/feed/components/post_card/market_feed_icons.dart:28`) masih memakai `CupertinoIcons.heart` dan `CupertinoIcons.heart_fill`.
   - `DoubleTapLikeOverlay` (`lib/features/feed/components/post_card/double_tap_like_overlay.dart:126`) masih memakai `CupertinoIcons.heart_fill`.
   - `CommentHeartButton` (`lib/features/feed/components/comment/comment_heart_button.dart:17-18`) menggunakan ukuran default `size = 15.0` dan `hitBoxSize = 32.0` (di bawah standar minimal area sentuh 44x44 dp).
3. **Ukuran Ikon Acak (Tidak Ada Skala Baku)**:
   - Ditemukan banyak ukuran tanggung seperti `12.0`, `13.0`, `14.0`, `14.5`, `15.0`, dan `16.5` di berbagai komponen.
4. **Bug State Ikon di Checkout**:
   - Di `lib/features/checkout/screens/checkout_screen.dart:201`, ekspresi `_isLiked ? LucideIcons.heart : LucideIcons.heart` menghasilkan ikon yang sama baik saat aktif maupun tidak aktif.

---

## 2. Daftar Area Prioritas untuk Perbaikan

### Prioritas 1: Feed & Comment (Paling Sering Dilihat User)
- `lib/features/feed/components/post_card/market_feed_icons.dart` — Ganti `CupertinoIcons.heart` / `heart_fill` atau standarkan ke satu gaya.
- `lib/features/feed/components/comment/comment_heart_button.dart` — Naikkan `size` dari `15.0` ke `18.0` dan `hitBoxSize` dari `32.0` ke `44.0`.
- `lib/features/feed/components/post_card/double_tap_like_overlay.dart` — Samakan family ikon hati dengan feed action bar.
- `lib/features/feed/components/navigation/nav_glyphs/heart_nav_glyph.dart` — Masih memakai `CupertinoIcons.heart` / `heart_fill`.
- `lib/features/feed/components/navigation/home_nav_drawer.dart` — Masih memakai `CupertinoIcons.heart`.

### Prioritas 2: Checkout & Locations
- `lib/features/checkout/screens/checkout_screen.dart:201` — Perbaiki state `_isLiked` agar punya perbedaan visual yang jelas saat aktif.
- `lib/features/checkout/components/checkout_seller_card.dart:73` — Masih memakai `Icons.verified_rounded` (`size: 14.5`).
- `lib/features/checkout/components/checkout_location_card.dart:82` — Ikon `LucideIcons.map` berukuran `13.0` (terlalu kecil).

### Prioritas 3: Create Post, Messages, Profile, & Activity
- **Create Post**: `create_post_media_preview.dart`, `create_post_bottom_sheets.dart`, `create_post_author_line.dart`, `create_post_poll_builder.dart`, `create_post_header_bar.dart` masih memakai `CupertinoIcons.*` dan ukuran `12.0`–`13.0`.
- **Messages**: `chat_conversation_screen.dart`, `chat_composer_bar.dart`, `chat_floating_header.dart`, `chat_options_sheet.dart` masih mencampur `CupertinoIcons.*` dan `Icons.*`.
- **Profile**: `profile_screen.dart`, `edit_profile_screen.dart`, `profile_info_header.dart`, `edit_profile_avatar_section.dart` masih mencampur `CupertinoIcons.*` dan ukuran `13.0`–`15.0`.
- **Core Services / Toast**: `global_notification_service.dart` masih memakai `CupertinoIcons.*`; `snaps_toast.dart` memakai ukuran `16.5` dan `15.0`.

---

## 3. Rekomendasi Standarisasi

1. **Kunci 1 Family**: Gunakan `LucideIcons.*` untuk seluruh ikon fungsional.
2. **Terapkan 4 Skala Ukuran Baku**:
   - `14.0`: Badge inline non-interaktif di sebelah teks kecil.
   - `16.0`: Ikon sekunder di dalam chip atau kartu.
   - `20.0`: Standar tombol aksi (Like, Komen, Share, Back).
   - `24.0`: Bottom Navigation Bar dan aksi utama.
3. **Wajib Hit Target 44x44 dp**: Setiap ikon interaktif wajib memiliki area sentuh minimal `44x44` dp meskipun ukuran visual ikonnya `18.0` atau `20.0`.
