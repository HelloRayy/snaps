# Admin Dashboard Design System (`src/admin/DESIGN.md`)

Sistem desain ini diekstrak langsung dari **UI Stacks** (`https://uistacks.dev/components`, MIT) dan dikhususkan untuk **Admin Dashboard (`src/admin/`)** dalam mode **Dark Mode Only** dengan palet **monokrom murni**.

## Identitas Visual
- **Permukaan Gelap Bertingkat**: Kanvas utama `#1a1a1a` (`--bg`), panel sekunder/sidebar `#1f1f1f` (`--subtle`), kartu `#292929` (`--surface`), elemen terangkat `#333333` (`--raised`).
- **Aksi Utama Monokrom Crisp**: Tombol `primary` memakai `--grad-primary` (`#e9e9ec` dengan teks `#0a0a0a` dan specular top highlight), hanya boleh ada **1 aksi primary dominan** per tampilan/modal.
- **Tipografi**: System UI sans-serif, `tabular-nums` wajib pada semua angka metrik, harga, durasi, tanggal, dan sel tabel.
- **Elevasi**: Hairline `1px` (`--shadow-card` / `--border`) alih-alih drop shadow tebal yang keruh.

## Token Resmi yang Diizinkan (`uistacks-tokens.css`)
Dilarang menulis warna hex/rgba hardcoded di komponen fitur admin jika sudah tersedia token semantik:
- **Canvas & Surface**: `bg-bg`, `bg-subtle`, `bg-surface`, `bg-raised`, `bg-muted`, `bg-track`
- **Text**: `text-fg`, `text-fg-muted`, `text-fg-subtle`, `text-inverse-fg`
- **Borders**: `border-border`, `border-border-soft`, `border-edge`
- **Semantic**: `success` (`--success` / `--success-soft` / `--success-text`), `warning` (`--warning` / `--warning-soft` / `--warning-text`), `danger` (`--danger` / `--danger-soft` / `--danger-text`), `select` (`--select` / `--select-soft` / `--select-text`)

## Skala Tinggi Kontrol & Radius
- **Button / Input Heights**: `xs` (28px), `sm` (32px), `md` (36px), `lg` (40px), `xl` (48px)
- **Radius**: `--r-item` (12px), `--r-control` (14px), `--r-panel` (16px), `--r-card` (20px), `--r-frame` (24px)

## Katalog Primitive (`src/admin/components/uistacks/`)
Semua komponen admin wajib mengimpor primitive dari `@/admin/components/uistacks`:
- **Actions**: `Button`, `IconButton`, `BellButton`, `CopyButton`
- **Inputs & Choice**: `Input`, `PasswordInput`, `Textarea`, `SearchInput`, `Checkbox`, `Switch`, `Combobox`, `FilterChips`
- **Navigation & Overlays**: `Tabs`, `Pagination`, `Tooltip`, `Popover`, `Drawer`, `Modal`
- **Feedback & Data Display**: `Badge`, `Avatar`, `StatCard`, `Progress`, `Skeleton`, `EmptyState`, `AlertBanner`, `StatusIcon`, `Kbd`, `RingStats`, `Card`, `Table`

## Checklist Menambah Komponen Baru
1. Pastikan root container terbungkus `.admin-uistacks`.
2. Gunakan komponen dari `src/admin/components/uistacks/` dan token warna semantik.
3. Hormati `prefers-reduced-motion` dan pastikan focus ring (`:focus-visible` dengan `--select`) terlihat jelas.
4. Uji tampilan desktop & mobile (0 horizontal overflow).
