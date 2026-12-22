# Agent Instructions

## 01 Purpose
File ini memberikan konteks, batasan, dan aturan kerja bagi AI coding agent untuk membangun aplikasi **Titip** (Next.js + Golang + PostgreSQL). Ikuti aturan ini di setiap sesi sebelum menulis atau mengubah kode.

## 02 Before You Start
- Baca `document/PRD.md` untuk memahami fitur, alur bisnis, dan batasan *Out of Scope*.
- Baca `document/DESIGN_SYSTEM.md` sebelum membuat atau mengubah halaman/komponen UI apa pun.
- Baca `document/ARCHITECTURE.md` sebelum membuat folder, file, endpoint API, atau menambahkan package.
- Baca `document/DATABASE_SQL.md` sebagai satu-satunya sumber kebenaran (*source of truth*) struktur tabel PostgreSQL.
- Periksa komponen dan utilitas yang sudah ada sebelum membuat yang baru.

## 03 General Rules
- **Frontend:** Gunakan Next.js (App Router), TypeScript strict, dan Tailwind CSS di dalam folder `frontend/`.
- **Backend:** Gunakan Go (Golang) idiomatis dengan arsitektur berlapis (`handler` → `service` → `repository`) di dalam folder `backend/`.
- **Database:** User mengeksekusi query PostgreSQL secara manual di **DBeaver**. Jangan menjalankan auto-migrate destruktif dari kode. Setiap perubahan skema wajib didokumentasikan dan diperbarui di `document/DATABASE_SQL.md` terlebih dahulu agar user dapat mengeksekusinya.
- **Patuhi Design System secara ketat:** Gunakan hanya palet warna `#071B2B`, `#167D8D`, `#B9E4E8`, base `#EEEEEE`, `#FFFFFF`, dan warna semantik yang tercantum di `document/DESIGN_SYSTEM.md`. Jangan menambah warna atau font baru.
- **Patuhi PRD:** Hanya bangun fitur yang ada di `document/PRD.md`. Tanyakan dulu sebelum menambahkan fitur di luar ruang lingkup.
- **Modular & Bersih:** Satu komponen/file satu tanggung jawab. Jangan membuat file yang tidak perlu.

## 04 Code Guidelines
- **Frontend (Next.js / React):**
  - Gunakan functional components dan TypeScript interface yang eksplisit (hindari `any`).
  - Setiap halaman & daftar wajib menangani 3 state: **Loading (Skeleton Screen)**, **Empty**, dan **Error** dalam Bahasa Indonesia.
  - Terapkan paginasi pada semua daftar pengajuan dan tabel inventaris.
  - Gunakan format gambar modern (SVG/WebP/AVIF) dan `loading="lazy"` hanya untuk gambar di bawah layar (*below the fold*).
  - Pastikan semua halaman responsif (mobile-first).
- **Backend (Golang):**
  - Selalu teruskan `context.Context` dari HTTP handler hingga query `pgx` dan panggilan eksternal (pasang timeout 5–10 detik untuk call eksternal).
  - Gunakan transaksi database (`pgx.Tx`) dengan row locking (`SELECT ... FOR UPDATE`) untuk setiap operasi perubahan stok (setujui peminjaman & pengembalian).
  - Pisahkan validasi request DTO, logika bisnis, dan query SQL.
  - Kembalikan format respons JSON yang konsisten (`data`, `meta` untuk paginasi, `error` dengan pesan ramah Bahasa Indonesia).

## 05 Security
Aturan wajib berbasis *Checklist Pra-Peluncuran Aplikasi Web*:
- **Jangan pernah** menaruh API key, JWT secret, atau kredensial di kode frontend atau commit ke Git (`.env`, `*.pem`, `*.key` wajib masuk `.gitignore`).
- **Wajib cegah IDOR:** Setiap query data milik karyawan harus memfilter `user_id` dan `company_id` dari token/sesi server, bukan dari payload client.
- **Wajib validasi sisi server:** Validasi tipe data, panjang teks, rentang tanggal, batas stok, dan aturan status di backend Go.
- **Wajib Argon2id:** Hash kata sandi hanya menggunakan **Argon2id** (dilarang keras MD5/SHA-256/plain text).
- **Wajib Parameterized Queries:** Semua query PostgreSQL wajib memakai placeholder `$1, $2, ...` via `pgx`. Dilarang string concatenation pada SQL.
- **Cookie & CSRF:** Simpan sesi/token pada cookie `HttpOnly`, `Secure` (prod), `SameSite=Lax`, dan verifikasi `X-CSRF-Token` pada semua metode `POST`, `PUT`, `PATCH`, `DELETE`.
- **Rate Limiting & CORS:** Pasang rate limiter pada endpoint login & reset kata sandi; kunci CORS hanya ke `FRONTEND_URL` (jangan `*`).
- **Safe Logging & Error:** Jangan pernah mencatat password, token, atau cookie ke log. Sembunyikan stack trace pada respons error produksi (HTTP 500).
- **Security Headers:** Pastikan `HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, dan `X-Frame-Options: DENY` aktif.
- **Upload (jika ada):** Validasi batas ukuran (maks. 2 MB), cek *magic bytes*, acak nama file, dan simpan di luar direktori eksekusi.
- **Pra-Rilis:** Bersihkan akun dummy/test dan flag debug sebelum deploy produksi, serta jalankan audit dependensi.

## 06 Useful Commands
```bash
# Frontend (jalankan di folder frontend/)
npm install              # Install dependencies
npm run dev              # Jalankan dev server Next.js
npm run build            # Build produksi & cek TypeScript
npm run lint             # Cek ESLint
npm audit                # Audit kerentanan dependensi frontend

# Backend (jalankan di folder backend/)
go mod tidy              # Sinkronisasi modul Go
go run ./cmd/api         # Jalankan REST API server lokal
go test ./...            # Jalankan seluruh unit & integration test
go build ./cmd/api       # Build binary produksi
govulncheck ./...        # Audit kerentanan dependensi Go
```

## 07 When Unsure
- Periksa `document/PRD.md`, `document/DESIGN_SYSTEM.md`, `document/ARCHITECTURE.md`, dan `document/DATABASE_SQL.md` terlebih dahulu.
- Lihat pola implementasi yang sudah ada di codebase (`frontend/` atau `backend/`).
- Jika ada ambiguitas aturan bisnis, perubahan skema database, atau penambahan fitur baru, **tanyakan ke user terlebih dahulu** sebelum menebak.
