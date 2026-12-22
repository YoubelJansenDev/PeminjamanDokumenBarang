# Design System

## 01 Brand Identity
Clean, terstruktur, profesional, modern, dan terpercaya — nuansa portal korporat internal yang tenang, kontras tajam, dan cepat dipindai.

- **Logo:** Ikon tumpukan lapisan (stacked layers) dalam kotak membulat (`8px`) diikuti wordmark **`titip.`** (huruf kecil, tebal, titik di akhir).
- **Bahasa UI:** Bahasa Indonesia korporat yang ringkas dan jelas di seluruh halaman.

## 02 Colour Palette

### Core Brand & Surface Colours
| Name | Hex | Use for |
|---|---|---|
| Primary Dark (Ink) | `#071B2B` | Teks utama, judul halaman, latar panel kiri halaman login, latar hero banner beranda, ikon logo gelap |
| Brand Accent (Teal) | `#167D8D` | Tombol aksi utama, teks & ikon menu sidebar aktif, label eyebrow, tautan, focus ring input, angka stok tersedia |
| Soft Accent (Aqua) | `#B9E4E8` | Aksen lembut, latar kotak ikon, highlight baris terpilih (opasitas 20–30%), latar menu aktif (opasitas 25%), banner info lokasi ambil |
| Base Background | `#EEEEEE` | **Warna dasar (base) latar belakang halaman utama** di seluruh aplikasi |
| Surface | `#FFFFFF` | Kartu (cards), sidebar kiri, topbar header, tabel, modal dialog, latar kolom input |

### Neutral & Semantic Colours
| Name | Hex | Use for |
|---|---|---|
| Accent Hover | `#116471` | State hover untuk tombol primary `#167D8D` |
| Muted Text | `#64748B` | Subjudul, label metadata, header tabel, teks placeholder, breadcrumb non-aktif |
| Border | `#DDE3E7` | Garis tepi kartu, pembatas baris tabel, border default input, divider sidebar |
| Success Text / Bg | `#166534` / `#DCFCE7` | Badge status `Disetujui`, `Selesai`, `Tersedia` |
| Warning Text / Bg | `#92400E` / `#FEF3C7` | Badge status `Menunggu`, `Stok rendah` |
| Info Text / Bg | `#167D8D` / `#E0F2F4` | Badge status `Dipinjam`, badge counter (`4 pengajuan`, `4 aset`), pill `PORTAL INTERNAL` / `ADMIN INVENTARIS` |
| Error Text / Bg | `#B91C1C` / `#FEE2E2` | Badge status `Ditolak`, `Habis`, teks stok `0 unit/salinan`, tombol outline `Tolak`, tombol solid `Tolak permintaan` |

## 03 Typography
- **Font:** `Plus Jakarta Sans` (fallback: `Inter`, `system-ui`, `sans-serif`) via `next/font/google`
- **Eyebrow / Section Label:** `11px–12px`, Semibold (`600`), Uppercase, tracking `+0.06em`, warna `#167D8D` atau `#64748B`
- **H1 (Page Title / Hero):** `28px–32px` (Desktop), `24px` (Mobile), Bold (`700`), tracking `-0.02em`, warna `#071B2B`
- **H2 (Card / Modal Title):** `18px–20px`, Bold (`700`), warna `#071B2B`
- **H3 (Subheading / KPI Value):** `24px–28px` Bold (`700`) untuk angka KPI; `15px–16px` Semibold (`600`) untuk judul panel
- **Body:** `14px`, Regular (`400`) / Medium (`500`), line-height `1.5`, warna `#071B2B`
- **Caption / Table Meta:** `12px–13px`, Regular (`400`), warna `#64748B`

## 04 Spacing
Gunakan skala berbasis **8px**: `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`, `64px`.
- Padding dalam kartu standar: `24px` (`p-6`).
- Jarak antar kartu / grid gap: `16px` atau `24px` (`gap-4` / `gap-6`).
- Lebar sidebar desktop: `248px` (`w-[248px]`).
- Tinggi topbar header: `64px` (`h-16`).

## 05 Border Radius
- **Badge / Status Pill:** `9999px` (`rounded-full`)
- **Small Elements (icon box, small tags):** `8px` (`rounded-lg`)
- **Buttons & Inputs:** `8px` (`rounded-lg`)
- **Cards & Tables:** `12px` (`rounded-xl`)
- **Hero Banner & Modals:** `16px` (`rounded-2xl`)

## 06 Components
- **Primary Button:** Background `#167D8D` (hover `#116471`), teks `#FFFFFF`, padding `10px 18px`, radius `8px`, font `14px` Semibold.
- **Secondary Button:** Background `#FFFFFF`, border `1px solid #DDE3E7`, teks `#071B2B`, radius `8px`, hover background `#EEEEEE`.
- **Destructive Outline Button (`Tolak`):** Background `#FFFFFF`, border `1px solid #FECACA`, teks `#B91C1C`, radius `8px`, hover background `#FEF2F2`.
- **Destructive Solid Button (`Tolak permintaan`):** Background `#B91C1C`, teks `#FFFFFF`, radius `8px`, hover `#991B1B`.
- **Inputs, Selects & Textarea:** Background `#FFFFFF`, border `1px solid #DDE3E7`, radius `8px`, tinggi `42px` (single-line), focus border `#167D8D` dengan ring `2px solid rgba(22, 125, 141, 0.2)`.
- **Status Badges:** Pill `rounded-full`, padding `4px 10px`, font `12px` Medium, tanpa border keras (menggunakan kombinasi pastel Bg/Text di bagian 02).
- **Sidebar Navigation:** Background `#FFFFFF`, border kanan `1px solid #DDE3E7`. Item aktif menggunakan background `rgba(185, 228, 232, 0.35)`, teks & ikon `#167D8D`, font Semibold.
- **KPI Summary Cards:** Background `#FFFFFF`, border `1px solid #DDE3E7`, radius `12px`, label atas muted, ikon dalam kotak lembut `rgba(185, 228, 232, 0.35)` di pojok kanan atas, angka besar bold `#071B2B`, keterangan kecil di bawah.
- **Info Callout Banner:** Background `rgba(185, 228, 232, 0.28)`, border `1px solid #B9E4E8`, ikon & teks `#167D8D`, radius `8px`, padding `12px 14px`.
- **Master-Detail Split View (Admin):** Grid 12 kolom (`lg:col-span-7` daftar pengajuan, `lg:col-span-5` panel detail sticky). Baris aktif disorot `rgba(185, 228, 232, 0.25)`.
- **Modal Dialog:** Backdrop `rgba(7, 27, 43, 0.55)`, kartu `#FFFFFF`, radius `16px`, max-width `480px`, fokus otomatis pada input alasan penolakan, dapat ditutup dengan tombol `Esc`.
- **Skeleton Screen (Wajib saat loading):** Gunakan blok animasi pulse (`#E2E7EA` di atas kartu `#FFFFFF`) yang meniru bentuk KPI card, baris tabel, dan panel detail — jangan pernah tampilkan layar kosong atau sekadar spinner tunggal.

## 07 Icons
- Gunakan **Lucide React** (`lucide-react`).
- Gaya: line icons saja, `strokeWidth={1.75}` (atau `1.5`), ukuran `16px` (inline/tombol), `18px` (sidebar), `20px` (kartu KPI).
- Ilustrasi hero banner menggunakan SVG ringan dengan garis `#167D8D` dan `#B9E4E8`.

## 08 Breakpoints
- **Mobile:** `< 640px` (sidebar menjadi slide-over drawer, grid 1 kolom, tabel dapat di-scroll horizontal).
- **Tablet:** `640px` – `1024px` (grid KPI 2–3 kolom, master-detail bertumpuk vertikal).
- **Desktop:** `> 1024px` (sidebar permanen `248px`, form 2 kolom, admin master-detail 2 kolom berdampingan).

## Rules
- **Base background wajib `#EEEEEE`** pada seluruh area konten utama (bukan putih polos di seluruh layar) agar kartu `#FFFFFF` memiliki pemisahan visual yang bersih dan konsisten.
- Jangan pernah menggunakan warna di luar palet yang ditetapkan di atas.
- Gunakan format gambar modern (**WebP / AVIF**) atau **SVG** untuk aset grafis; hindari PNG berukuran besar.
- Terapkan `loading="lazy"` pada gambar di bawah lipatan layar (*below the fold*), dan **jangan** lazy-load gambar/ilustrasi utama di bagian atas (*above the fold* / LCP).
- Setiap halaman wajib memiliki state **Loading (Skeleton)**, **Empty**, dan **Error** yang ramah dalam Bahasa Indonesia.
- Mobile-first: setiap halaman dan tabel wajib tetap nyaman digunakan di layar kecil.
