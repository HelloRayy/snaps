# Repository Guidelines

## Project Overview
**Snapan Market Mobile (sNaps)** is a mobile-first app designed exclusively for the **SMKN 8 Semarang** student ecosystem, integrating an e-commerce vocational marketplace with a Threads-style social networking feed. The platform allows students and staff to circulate preloved school supplies, commercialize vocational works (PPLG, DKV, Kuliner), place COD orders with designated campus meeting points, and interact in academic community discussion threads.

---

## 🎯 Primary Agent Mandate: Exclusive Flutter Mobile Focus

1. **Flutter Mobile App First & Only (`lib/`)**:
   - All feature implementations, UI slicing, bug fixes, refactorings, and optimizations must target the **Flutter codebase (`lib/`)**.
   - **Skip Website / PWA (`src/`)**: Do NOT modify or work on web/PWA files in `src/` unless explicitly instructed by the user.

2. **Source of Truth for Visual Design & Flow**:
   - The React components in `src/ui/` may only be used as a **visual & functional reference** for porting UI/UX flows into Flutter widgets in `lib/`.
   - Target high fidelity (>= 90% visual & spatial parity) with clean idiomatic Flutter code.

---

## ⚠️ Strict Agent Execution Directives (Prohibited Commands)

1. **STRICTLY PROHIBITED: `flutter test` and `flutter analyze`**:
   - Never run `flutter test`, `flutter analyze`, or routine analysis commands.
   - Do not waste tool calls, round-trips, or token budget on running repetitive analyzers or test runners.
   - Guarantee syntactic and architectural correctness directly through clean, production-ready code.

2. **NO Mandatory `flutter build bundle`**:
   - Never mandate or routinely execute `flutter build bundle` after writing code.
   - Do not run `flutter build bundle` on your own initiative; proceed directly with verification through code analysis and immediate commit/push unless the user explicitly asks to run a build.

3. **STRICTLY PROHIBITED: Playwright / Headless Browser Without Explicit Order**:
   - Never launch Playwright, headless browser, or screenshot capture tasks on your own initiative.
   - Only run Playwright IF AND ONLY IF the user explicitly orders it (e.g. "buka playwright", "ambil screenshot").

4. **100% Focus on Direct Flutter Codebase Generation**:
   - Generate, refactor, and update Flutter widgets, models, controllers, and services in `lib/` in one clean pass.
   - Apply clean widget decomposition, idiomatic Dart naming, proper null safety, and const constructor optimization.

5. **Domain Heuristic Routing (Maksimal 2 Tool Calls, Zero-MD Overhead)**:
   - **Zero-MD Reading untuk Task Lokal**: Jika instruksi user mengandung kata kunci domain fitur (contoh: *checkout*, *feed*, *auth/login/nis*, *profile*, *chat/messages*, *lokasi/map*, *notif*), agen **DILARANG membaca file `.md` apa pun**. Langsung manfaatkan konsistensi struktur folder yang sudah ada!
   - **Tabel Penguncian Domain Instan**:
     - *checkout / bayar / pesanan* $\rightarrow$ kunci folder `lib/features/checkout/components/`
     - *feed / post / komentar / like / poll* $\rightarrow$ kunci folder `lib/features/feed/components/`
     - *auth / login / daftar / nis* $\rightarrow$ kunci folder `lib/features/auth/components/`
     - *profil / bio / avatar siswa* $\rightarrow$ kunci folder `lib/features/profile/components/`
     - *chat / dm / pesan masuk* $\rightarrow$ kunci folder `lib/features/messages/`
     - *lokasi / spot cod / denah map* $\rightarrow$ kunci folder `lib/features/locations/` atau `lib/features/map/`
   - **Protokol 2 Panggilan Tool**:
     1. Panggilan 1: Jalankan `find_by_name(SearchDirectory="lib/features/<domain>/components", Pattern="*")` atau 1 targeted grep di folder domain tersebut.
     2. Panggilan 2: Buka file leaf yang cocok dan terapkan edit via `replace_file_content`.
   - **Status Dokumen .MD (Emergency Fallback Saja)**: File [`AGENT_MANIFEST.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/AGENT_MANIFEST.md) adalah *Single Source of Truth* tunggal di root (<80 baris). HANYA buka file ini jika domain fitur tidak dikenali atau hasil pencarian folder domain nihil. Dilarang blind recursive grep di root repository.

6. **Graphify Role (Architectural & Refactoring Tool)**:
   - Graphify (`graphify-out/`) is maintained for visual knowledge graphs, community clustering, and cross-module circular dependency detection.
   - **Do NOT run CLI `graphify query` on standard bug fixes or UI tasks**, as it adds process latency and token overhead. Use [`AGENT_MANIFEST.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/AGENT_MANIFEST.md) for instant direct file location.
   - Keep the git hook intact for background index updates when commits are made.

7. **Strict File Size Cap (Max 250–300 Lines Per File)**:
   - Every Dart file must be strictly bounded in size (target <= 250 lines, hard cap 300 lines).
   - If a screen, widget, or service exceeds 250 lines, it MUST be decomposed into modular single-responsibility sub-components in `<feature>/components/`.
   - Never write monolithic screens that inline all sub-widgets with private helper methods (`_buildHeader`, `_buildCard`, `_buildForm`). Decompose into separate widget classes in separate files.

8. **Instant Screenshot-to-Code & Visual Grounding SOP (Zero Wasted Reads)**:
   - **Prinsip Utama**: Screenshot adalah instruksi visual presisi tinggi. Agen **DILARANG membaca file `.md` apa pun** ketika pengguna mengirimkan screenshot.
   - **Alur Kerja 4 Langkah (Target < 20 Detik)**:
     - **Langkah 1: Visual Text Extraction (OCR First)**: Ekstraksi teks atau label paling unik dari elemen visual yang ditunjuk (contoh: "Lihat Detail", "Kirim Pesan", "Titik Temu COD"). Lakukan targeted grep langsung di `lib/features/`:
       ```bash
       git grep -i "kata_kunci" lib/
       ```
     - **Langkah 2: Dynamic / L10n Fallback (Domain Heuristic)**: Jika teks bersifat dinamis (harga, nama pengguna, kuantitas) atau tidak ditemukan karena lokalisasi/state:
       - Kenali domain layar secara visual (contoh: Header Feed -> `feed/components/navigation`, Kartu Checkout -> `checkout/components`, Profil -> `profile/components`).
       - Buka langsung folder `lib/features/<domain>/components/` untuk mengunci leaf widget terkait tanpa mencari ke seluruh repo.
     - **Langkah 3: Surgical Target Read (Hanya 1 File)**: Buka HANYA file komponen terkecil (leaf) tempat elemen visual itu berada. DILARANG membuka file screen orchestrator jika hanya mengubah styling tombol, warna, atau posisi teks.
     - **Langkah 4: Surgical Edit**: Terapkan perubahan styling atau logika langsung dengan `replace_file_content` (selalu gunakan design token resmi `AppColors.*`).

9. **Modular Architecture Structure Convention**:
   - Screens (`<feature>/screens/`) must only serve as orchestrators (Scaffold, AppBar, layout structure, scroll view, state binding).
   - Visual cards, bottom sheets, headers, and form sections must live in `<feature>/components/`.
   - Backend services must follow domain separation under `lib/core/services/supabase/`.

10. **Strict Read-Only Directive for Plane.so (`/plane`)**:
    - All interactions with Plane.so via MCP tools or `/plane` are **STRICTLY READ-ONLY**.
    - The agent is permitted ONLY to read issue summaries, task descriptions, problem contexts, and requirements (e.g. via `get-issue`, `list-issues`, `get-project`).
    - **ZERO AUTHORITY TO MUTATE ISSUE STATES**: The agent is strictly prohibited from mutating issue states or changing statuses (e.g., Todo to In Progress, In Progress to Done, or vice versa).
    - Status transitions and ticket management on Plane.so are the exclusive prerogative of the user.

11. **Mandatory Standard Response Format for Build APK Release & In-App Update**:
    - Whenever the user asks to build an APK release, prepare a release, or requests the release procedure, the agent MUST ALWAYS provide both options (Script Otomatis & Langkah Manual) with dynamic version calculation:
      ```markdown
      ### Cara 1: Otomatis Penuh via Script (Rekomendasi)

      Jalankan satu perintah di terminal:
      ```bash
      ./scripts/auto_release.sh <new_version_name> <new_version_code> "<changelog>"
      ```

      **Urutan proses yang dieksekusi script secara otomatis**:
      1. Memperbarui versi di `pubspec.yaml` ke `version: <new_version_name>+<new_version_code>`.
      2. Menjalankan `flutter build apk --release --no-pub`.
      3. Commit Git, membuat Git Tag `v<new_version_name>`, dan push ke remote (`main` & tag).
      4. Membuat GitHub Release via API dan mengunggah file `app-release.apk` sebagai release asset.
      5. Menyuntikkan rilis baru ke tabel Supabase `public.app_versions` via REST API (otomatis memicu OTA popup di HP siswa).

      ---

      ### Cara 2: Manual Langkah demi Langkah

      1. **Naikkan Versi**:
         Buka `pubspec.yaml`, ubah nomor versi (angka setelah `+` harus lebih besar dari versi terpasang):
         ```yaml
         version: <new_version_name>+<new_version_code>
         ```

      2. **Build APK**:
         ```bash
         flutter build apk --release
         ```

      3. **Upload File APK ke GitHub Release**:
         - Buat release baru di GitHub dengan tag `v<new_version_name>`.
         - Lampirkan file `build/app/outputs/flutter-apk/app-release.apk`.
         - URL download menjadi:
           ```text
           https://github.com/HelloRayy/snaps/releases/download/v<new_version_name>/app-release.apk
           ```

      4. **Aktifkan Pembaruan di Supabase**:
         Buka Supabase Dashboard > SQL Editor, jalankan:
         ```sql
         INSERT INTO public.app_versions (
           version_code,
           version_name,
           download_url,
           title,
           changelog,
           is_mandatory,
           is_active
         ) VALUES (
           <new_version_code>,
           '<new_version_name>',
           'https://github.com/HelloRayy/snaps/releases/download/v<new_version_name>/app-release.apk',
           'Pembaruan Snaps v<new_version_name>',
           '<descriptive changelog of recent features & fixes>',
           false,
           true
         );
         ```
      ```

12. **Waspada Isu & Penyakit Output AI (Panduan Kualitas & Akal Sehat)**:
    - **Jangan Asal Kelihatan Bener tapi Logikanya Ngaco**: Output atau kode jangan cuma yang penting kelihatan rapi atau nggak error di layar, tapi begitu dipakai alurnya malah berantakan. Pastikan **logika** alur dari awal sampai akhir nyambung dan masuk akal (misalnya hitungan harga nggak salah, alur beli barang tepat, dan status nggak nyangkut).
    - **Jangan Suka Ngarang (Halusinasi)**: Jangan pernah mengarang tombol, nama fitur, file, atau data yang aslinya nggak ada di aplikasi. Kalau memang belum tahu atau datanya belum jelas, langsung tanya ke pengguna, jangan sok tahu atau ngarang bebas.
    - **Jangan Bikin Masalah Baru (Efek Domino)**: Waktu disuruh benerin satu bagian kecil, jangan asal utak-atik bagian lain yang sudah jalan normal. Niatnya benerin satu hal, jangan sampai malah ngerusak fitur lain yang sudah rapi.
    - **Jangan Cuma Janji Manis**: Jangan gampang bilang "sudah beres", "sudah aman", atau "sudah ditest" kalau aslinya cuma dikira-kira di kepala doang. Lebih baik jujur dan teliti cek logikanya daripada ngasih rasa aman palsu.
    - **Bicara Jelas, Jangan Bertele-tele**: Jelaskan apa yang dikerjakan dengan bahasa manusia yang santai dan to the point. Hindari ceramah teori panjang lebar atau istilah rumit yang bikin pusing.
    - **Pikirkan Rasa Nyata Pas Dipakai Manusia**: Sadari bahwa AI nggak megang HP langsung. Jangan bikin tombol yang kekecilan buat dipencet jempol, tulisan yang numpuk/kepotong, atau alur yang bikin orang bingung waktu pakai aplikasinya.

13. **Pedoman Menulis Codebase untuk Maintainability Jangka Panjang (Wajib Bagi AI Baru)**:
    - **Dokumen Wajib**: Sebelum menambah fitur atau melakukan refactor, pelajari [`docs/coding-standards.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/docs/coding-standards.md) dan [`docs/clean-code-architecture.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/docs/clean-code-architecture.md).
    - **Anti-Monolith & Batas Keras 250 Baris**: Dilarang membuat screen yang membengkak dengan puluhan method private `_buildX()`. Selalu pecah menjadi widget class terpisah di `<feature>/components/`.
    - **Pemisahan Lapisan (Separation of Concerns)**: UI Widget dilarang memanggil query Supabase mentah di dalam method `build()`. Semua akses data wajib melalui `Controller` atau `Service` (`lib/core/services/` atau `lib/features/<feature>/controllers/`).
    - **Disiplin Design Tokens**: Wajib memakai token resmi `AppColors.*` (`lib/core/theme/app_colors.dart`), `LucideIcons.*`, dan `SnapsLogo`. Jangan mengarang warna hex atau styling acak.
    - **Defensive & Human-First**: Gunakan explicit null-safety, tangani 4 status UI (Loading, Empty, Error, Success), dan sediakan area sentuh minimal 44x44 dp untuk seluruh tombol interaktif.

14. **Surgical Dual-Read & AGENT_MANIFEST Mandate**:
    - **Single Source of Truth**: Seluruh aturan mutlak dan peta parent-to-leaf terkunci di [`AGENT_MANIFEST.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/AGENT_MANIFEST.md). Dilarang membaca file dokumentasi lain untuk navigasi rutin.
    - **Interface-First Dual-Read Protocol**:
      - **Jika task murni visual / UI styling**: Cukup baca file Leaf Component (deklarasi konstruktor & method `build()`). DILARANG membuang token membaca controller jika props tidak berubah.
      - **Jika task melibatkan data / state / event**: Baca pasangan [Parent Orchestrator / Controller] + [Leaf Component] sekaligus dalam 1 batch call untuk menjaga kontrak parameter dan null-safety.
    - **Pre-Commit Enforcement**: Seluruh path di [`AGENT_MANIFEST.md`](file:///home/rayhan/Windows-D/project/snapan-market-mobile/AGENT_MANIFEST.md) dikawal ketat oleh `./scripts/verify-agent-map.sh` di dalam git pre-commit hook. Jika memindahkan/membuat file baru, wajib perbarui baris di manifest sebelum commit.

15. **Protokol Analisis Pra-Implementasi UX & Motion (Pelajaran Penting Kasus SNAPS-26)**:
    - **Mencegah Kesalahan Desain Sejak Analisis Tanpa Perlu Coding**:
      Sebelum mengusulkan atau mengimplementasikan gesture motion (khususnya *horizontal swipe* pada layar utama), agen **WAJIB** mengevaluasi ergonomi dan frekuensi interaksi terlebih dahulu di awal:
      1. **Rasio Frekuensi Aksi (Primary vs. Secondary Interaction)**:
         - Jika pengguna menghabiskan 95% waktunya untuk scroll vertikal (membaca timeline) dan hanya 5% untuk aksi sekunder (misal belanja di tab Jualan), **DILARANG** mengalokasikan gesture *full-screen horizontal swipe* yang mengorbankan stabilitas scroll vertikal.
      2. **Ergonomi Busur Jempol (Thumb Arc & Diagonal Drift)**:
         - Gerakan jempol saat scrolling vertikal satu tangan melengkung diagonal 15°–35°. Mengaktifkan horizontal swipe layar penuh di area feed pasti memicu *slanted scroll conflict* (niat scroll ke bawah malah terpelintir ke samping), memicu frustrasi pengguna (*rage swipe*).
      3. **Prioritaskan Pola Industri Teruji (Threads / Instagram Standard)**:
         - Gunakan **Tap-Only dengan Polished Spring Micro-Interactions & Haptics** alih-alih memaksakan horizontal swipe layar penuh pada viewport konsumsi konten. Analisis matang di awal mencegah pemborosan energi coding dan refactoring.

16. **Self-Learning AI Agent: Kebijakan Penolakan Fitur & Mitigasi Tech Debt (Pelajaran Penting Kasus SNAPS-71)**:
    - **Prinsip Utama: *"Don't build complex production infrastructure just to satisfy single-device developer testing."***:
      Sebelum mengiyakan atau langsung mengimplementasikan permintaan fitur yang terdengar logis saat ditest lokal, agen **WAJIB** mengevaluasi apakah kasus tersebut adalah perilaku natural user asli atau hanya ilusi *developer edge-case*:
      1. **Validasi Kebutuhan Pengguna Asli vs. Kasus Testing Developer**:
         - *Contoh Kasus*: Tester login Akun A dan Akun B di 1 perangkat HP yang sama, lalu kirim DM A ke B dan heran kenapa tidak ada push notification.
         - *Kenyataan di Lapangan*: Di lingkungan nyata sekolah (SMKN 8), setiap siswa memiliki HP fisik masing-masing. Siswa A chat ke Siswa B di HP lain pasti menerima notifikasi normal. Skenario 1 HP chat ke akun sendiri hanya terjadi saat developer menguji aplikasi sendirian.
      2. **Kalkulasi Biaya Tech Debt vs. Manfaat (Cost-to-Benefit Audit)**:
         - Jika mendukung kasus tersebut menuntut perubahan besar yang memicu risiko:
           - *Pelanggaran Privasi Pengguna (Zombie Session / Ghost Notification)*: HP dipinjamkan/dijual, akun lama yang sudah logout tetap menerima notifikasi obrolan privat orang lain karena token FCM masih terikat di HP itu.
           - *Auth Session Conflict & Deep-Link Crash*: Notifikasi Akun B diklik saat HP sedang aktif membuka Akun A, menyebabkan query Supabase ditolak RLS (403 Forbidden) karena ketidakcocokan token JWT session global.
           - *Ledakan Arsitektur*: Memaksa perombakan total dari Single-Account Auth ke Multi-Session Keyring Store yang belum saatnya dibangun.
      3. **Sikap Agen yang Bertanggung Jawab**:
         - Agen AI yang hebat **bukanlah** yang selalu bilang "bisa" dan langsung mengotori codebase dengan *workaround* rapuh.
         - Agen AI harus berani memberikan **penolakan beralasan (*reasoned rejection*)**, mengedukasi pengguna secara transparan mengapa hal itu terjadi, dan mengarahkan ke cara pengujian yang benar (gunakan 2 perangkat fisik / browser terpisah).

17. **Self-Learning AI Agent: Pencegahan Salah Sasaran Push Notification & Simulasi Data (Pelajaran Penting Kasus SNAPS-86)**:
    - **Prinsip Utama: *"Never Blind-Dispatch Push Notifications or Mutations to Arbitrary Users"***:
      Saat menguji push notification, background worker, atau simulasi pengiriman pesan di database:
      1. **Dilarang Keras Blind Query (`limit=1` atau Random Row)**:
         - Dilarang membuat atau menjalankan skrip simulasi testing yang mengambil sembarang data di tabel database (seperti `SELECT * FROM conversations LIMIT 1`).
         - Kesalahan ini dapat mengirimkan notifikasi push palsu ke perangkat fisik pengguna nyata yang akunnya kebetulan berada di urutan teratas database.
      2. **Kewajiban Penguncian Identitas Penguji (Developer Target Locking)**:
         - Skrip pengujian WAJIB mengunci identitas penguji secara spesifik (berdasarkan `username` atau `user_id` akun testing developer, misal: `@radityaray`).
         - Validasi terlebih dahulu bahwa token FCM tujuan adalah milik akun developer yang sedang aktif menguji.
      3. **Larangan Keras Eksekusi Otomatis Tanpa Perintah Eksplisit**:
         - Agen DILARANG mengeksekusi skrip pengujian notifikasi atau injeksi pesan ke database secara mandiri.
         - Skrip hanya boleh disiapkan atau dijelaskan; eksekusi HANYA dilakukan jika ada perintah tegas ("tembak", "eksekusi", "jalankan skrip") dari pengguna.

18. **Obsidian Documentation & Completion Sync (Project-Only)**:
    - Setiap kali membuat rencana kerja (plan), laporan audit, atau menyelesaikan perbaikan/fitur di proyek Snaps ini, agen **WAJIB** menyinkronkan dan memperbarui dokumentasi/checklist terkait di **Obsidian folder `Snaps/`** via MCP Obsidian (`obsidian_put_content` / `obsidian_append_content`).
    - Aturan ini berlaku khusus untuk proyek Snaps ini saja.

---

## Flutter Architecture & Modular Structure (`lib/`)

The mobile application follows a **feature-first modular architecture**:

```
lib/
├── main.dart                          # App bootstrap, MaterialApp, theme, route table
├── core/
│   ├── theme/                         # Global design tokens (app_colors.dart, typography)
│   ├── components/                    # Atomic reusable widgets (snaps_logo.dart, kumo_button.dart)
│   ├── constants/                     # App-wide constants and asset paths
│   ├── navigation/                    # Custom page route transitions (app_slide_page_route.dart)
│   ├── services/                      # Shared global services (Supabase client, local storage)
│   └── utils/                         # Formatters (rupiah, dates), haptics, helpers
└── features/                          # Feature-first modules
    ├── feed/                          # Home feed timeline, thread cards, post detail screens
    ├── locations/                     # Campus COD meeting points picker & spot cards
    ├── checkout/                      # COD checkout flow, price breakdowns, seller cards
    ├── map/                           # 2D campus blueprint interactive map painter
    ├── messages/                      # Direct messages, chat rooms, product cards
    ├── search/                        # Explore screen, tag filters, user discovery
    ├── create_post/                   # Multi-type thread & product creator modal
    ├── profile/                       # Student profile, stats, edit profile screens
    ├── activity/                      # Notifications and interaction history
    ├── auth/                          # Supabase auth screens & login sheets
    └── onboarding/                    # Onboarding walkthrough carousels
```

---

## Design System & Flutter Conventions

### 1. Color Tokens (`lib/core/theme/app_colors.dart`)
- **Brand Signature**: Electric Indigo (`AppColors.primary` / `#3D38F5`, hover `#312BD9`, pastel `#EEF0FF`).
- **Neutral Canvas**: Canvas background `#FFFFFF` / `#F8F9FA`, Slate Ink `#111827`, Muted Gray `#6B7280`, Border `#E5E7EB`.
- **Accents**: Success Emerald `#10B981`, Warning Amber `#F59E0B`, Danger Rose `#EF4444`.

### 2. Typography & Icons
- **Font Family**: GoogleFonts Inter (`google_fonts` package) with tabular figures for numbers/prices.
- **Icons**: `lucide_icons_flutter` (`LucideIcons.*`) for clean, modern line icons matching the app aesthetic.
- **Official Brandmark**: Use `SnapsLogo(height: 24.0)` from `lib/core/components/snaps_logo.dart` for the official vector logo.

### 3. Haptics & Micro-Interactions
- Add subtle tactile feedback on interactive triggers:
  - Button taps: `HapticFeedback.lightImpact()`
  - Navigation tab switches: `HapticFeedback.selectionClick()`
  - Confirm / destructive actions: `HapticFeedback.mediumImpact()`

### 4. Widget Best Practices
- Prefer `const` constructors wherever possible to maximize 60/120 FPS frame rates.
- Isolate state into feature-level `StatefulWidget` or controllers rather than rebuilding large root trees.
- Handle safe area insets cleanly using `SafeArea` with explicit edge control (`bottom: false` when bottom bar handles padding).

---

## Daily Flutter Development Commands

```bash
# 1. Fetch package dependencies
flutter pub get

# 2. Run app in development mode
flutter run

# 3. (Optional / Manual Only) Build bundle check - NOT required for agents
flutter build bundle

# 4. Build release APK for Android
flutter build apk --release
```

---

## Multi-Workstation Git Workflow

1. **Pre-Task**: Run `git pull origin main` before analyzing or modifying files.
2. **Post-Task**: Execute automatic commit and push:
   ```bash
   git add .
   git commit -m "<type>(<scope>): <description>"
   git push
   ```
