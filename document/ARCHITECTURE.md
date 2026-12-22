# Architecture

## 01 System Overview
```text
Browser (Karyawan / Admin)
   │  HTTPS + HttpOnly Cookie + X-CSRF-Token
   ▼
Next.js Frontend (App Router, TypeScript, Tailwind CSS)
   │  REST API JSON (/api/v1/*)
   ▼
Golang Backend (Chi Router, Service Layer, Background Worker)
   │  Parameterized Queries (pgx/v5) + Atomic DB Transactions
   ▼
PostgreSQL Database (Schema dieksekusi manual via DBeaver)
```

## 02 Tech Stack
| Area | Tool |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React |
| Backend | Go (Golang 1.23+), `go-chi/chi/v5` (REST Router), `go-playground/validator/v10`, `log/slog` |
| Database | PostgreSQL 16+ (driver `jackc/pgx/v5` dengan connection pool `pgxpool`, skema dikelola manual di DBeaver via `document/DATABASE_SQL.md`) |
| Auth & Security | Argon2id (`golang.org/x/crypto/argon2`), JWT (`golang-jwt/jwt/v5`) di `HttpOnly` + `Secure` + `SameSite=Lax` Cookie, Double-Submit CSRF Token, Rate Limiter per IP/Akun |
| API Style | REST API (`/api/v1/*`), JSON payload, standar pagination `page` & `limit` |
| Async Jobs | Go internal background worker queue (pengiriman email notifikasi & reset kata sandi dengan timeout 10 detik) |
| Deployment | Reverse Proxy (Nginx/Caddy dengan HTTPS/HSTS & `autoindex off`), Frontend Node/Vercel, Backend Go binary/Docker, PostgreSQL managed/self-hosted |

## 03 Project Structure
```text
peminjamandokumen/
├── document/                     # Dokumentasi brief & skema SQL
│   ├── PRD.md                    # Spesifikasi produk & fitur
│   ├── DESIGN_SYSTEM.md          # Aturan visual, warna & komponen UI
│   ├── ARCHITECTURE.md           # Arsitektur sistem, API & keamanan
│   ├── AGENTS.md                 # Aturan kerja AI coding agent
│   └── DATABASE_SQL.md           # Script DDL & seed PostgreSQL untuk DBeaver
├── frontend/                     # Aplikasi Next.js (App Router)
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/login/     # Halaman Login & Lupa Kata Sandi
│   │   │   ├── (employee)/       # Beranda, Pinjam Dokumen, Pinjam Barang
│   │   │   └── (admin)/admin/    # Permintaan Dokumen, Permintaan Barang, Ketersediaan
│   │   ├── components/           # UI reusable (layout, badge, modal, skeleton, table)
│   │   ├── hooks/                # Custom React hooks (auth, pagination, debounce)
│   │   ├── lib/                  # API client wrapper, format tanggal, constants
│   │   └── types/                # TypeScript interfaces & DTO
│   └── public/                   # SVG & aset gambar WebP/AVIF
└── backend/                      # REST API Golang
    ├── cmd/api/main.go           # Entry point HTTP server & graceful shutdown
    ├── internal/
    │   ├── config/               # Loader .env & validasi konfigurasi
    │   ├── database/             # Koneksi pgxpool & health check
    │   ├── middleware/           # Auth JWT cookie, RBAC, CSRF, CORS, Rate Limit, Security Headers, Safe Logger
    │   ├── handler/              # HTTP handler (decode, validate, call service, format JSON)
    │   ├── service/              # Business logic, state machine peminjaman, transaksi stok
    │   ├── repository/           # Parameterized SQL queries (pgx)
    │   ├── model/                # Struct domain & request/response DTO
    │   ├── security/             # Argon2id hash/verify, JWT, CSRF helper, magic-byte validator
    │   └── worker/               # Background job queue (email/notifikasi async)
    ├── .env.example              # Template variabel lingkungan (tanpa rahasia asli)
    └── go.mod
```

## 04 Data Flow

### A. Autentikasi & Proteksi Sesi
1. User mengirim `email`, `password`, dan `remember_me` ke `POST /api/v1/auth/login`.
2. Middleware rate-limiter memeriksa batas percobaan (maks. 5 gagal/menit per IP/email).
3. Backend mengambil user berdasarkan email, memverifikasi kata sandi dengan **Argon2id** (constant-time compare).
4. Jika valid, backend menerbitkan Access Token + Refresh Token dalam cookie `HttpOnly`, `Secure` (produksi), `SameSite=Lax`, serta `csrf_token` cookie (readable oleh JS untuk header `X-CSRF-Token`).
5. Frontend menyimpan profil ringkas user di state/memory (tidak pernah menyimpan token di `localStorage`) dan mengarahkan sesuai `role`.

### B. Pengajuan Peminjaman (Karyawan)
1. Karyawan memilih aset di halaman **Pinjam dokumen** atau **Pinjam barang**; UI menampilkan stok real-time dari `GET /api/v1/assets`.
2. Karyawan mengirim formulir ke `POST /api/v1/loans` dengan header `X-CSRF-Token`.
3. Backend memvalidasi input (ID aset, `borrow_date`, `return_date >= borrow_date`, `quantity >= 1`, `purpose` wajib).
4. Backend memverifikasi aset milik `company_id` yang sama, status aktif, dan `quantity <= available_quantity`, lalu menyimpan record berstatus `pending` (`Menunggu`) dengan kode unik (`PM-D-xxxx` / `PM-B-xxxx`).

### C. Persetujuan, Penolakan, Serah Terima & Pengembalian (Admin)
1. Admin membuka halaman **Permintaan dokumen** atau **Permintaan barang** (`GET /api/v1/admin/loans?asset_type=document&status=...&search=...&page=1&limit=20`).
2. **Setujui (`PATCH /api/v1/admin/loans/:id/approve`):**
   - Backend memulai transaksi PostgreSQL (`BEGIN`).
   - Mengunci baris aset (`SELECT ... FROM assets WHERE id = $1 AND company_id = $2 FOR UPDATE`).
   - Memastikan `status == 'pending'` dan `available_quantity >= loan.quantity`.
   - Mengurangi `available_quantity` sebesar `loan.quantity`, mengubah status ke `approved`, mencatat audit log, lalu `COMMIT`.
3. **Tolak (`PATCH /api/v1/admin/loans/:id/reject`):**
   - Memvalidasi `rejection_reason` tidak kosong (min. 5 karakter).
   - Mengubah status `pending` → `rejected`, menyimpan `rejection_reason`, mencatat audit log.
4. **Serah Terima (`PATCH /api/v1/admin/loans/:id/handover`):** `approved` → `borrowed` (`Dipinjam`).
5. **Pengembalian (`PATCH /api/v1/admin/loans/:id/return`):** Transaksi atomik mengubah `borrowed` → `completed` (`Selesai`) dan menambahkan kembali `available_quantity += loan.quantity`.
6. Notifikasi email perubahan status (jika SMTP aktif) dikirim lewat Go background worker agar respons HTTP tetap cepat.

## 05 REST API Contract (v1)
Semua endpoint berada di bawah prefix `/api/v1`. Setiap endpoint terproteksi memverifikasi cookie sesi, `company_id` tenant, dan `role`.

| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `POST` | `/auth/login` | Public (Rate-limited) | Masuk dengan email & kata sandi (set HttpOnly cookies) |
| `POST` | `/auth/logout` | Auth | Hapus sesi & clear cookies |
| `POST` | `/auth/refresh` | Auth (Refresh cookie) | Perbarui access token |
| `GET` | `/auth/me` | Auth | Ambil profil user & informasi perusahaan aktif |
| `POST` | `/auth/forgot-password` | Public (Rate-limited) | Kirim permintaan reset kata sandi (async worker) |
| `POST` | `/auth/reset-password` | Public (Rate-limited) | Set kata sandi baru dengan token reset valid |
| `GET` | `/dashboard/summary` | Employee | KPI beranda (`pending`, `borrowed`, `completed`) & 5 pengajuan terbaru |
| `GET` | `/assets` | Auth | Daftar dokumen/barang aktif & stok real-time (filter `type`, `search`, paginated) |
| `GET` | `/loans` | Employee | Daftar pengajuan milik sendiri saja (paginated, cegah IDOR) |
| `GET` | `/loans/:id` | Employee | Detail pengajuan milik sendiri termasuk alasan penolakan |
| `POST` | `/loans` | Employee | Buat pengajuan peminjaman dokumen/barang baru |
| `PATCH` | `/loans/:id/cancel` | Employee | Batalkan pengajuan milik sendiri saat status masih `pending` |
| `GET` | `/admin/loans` | Admin | Daftar pengajuan tenant (filter `asset_type`, `status`, `search`, paginated) |
| `GET` | `/admin/loans/:id` | Admin | Detail pengajuan beserta ketersediaan aset saat ini |
| `PATCH` | `/admin/loans/:id/approve` | Admin | Setujui pengajuan & reservasi stok secara atomik |
| `PATCH` | `/admin/loans/:id/reject` | Admin | Tolak pengajuan (wajib `rejection_reason`) |
| `PATCH` | `/admin/loans/:id/handover` | Admin | Tandai aset telah diambil (`approved` → `borrowed`) |
| `PATCH` | `/admin/loans/:id/return` | Admin | Tandai aset dikembalikan (`borrowed` → `completed`, stok kembali) |
| `GET` | `/admin/inventory/summary` | Admin | KPI ketersediaan (dokumen tersedia, barang tersedia, aset habis) |
| `POST` | `/admin/assets` | Admin | Tambah dokumen atau barang baru ke inventaris |
| `PATCH` | `/admin/assets/:id` | Admin | Perbarui detail aset & total stok (validasi tidak < stok dipinjam) |

## 06 Security & Pre-Launch Architecture
Mengacu penuh pada *Checklist Pra-Peluncuran Aplikasi Web* (28 Poin):
- **Secrets & Env:** Semua API key, JWT secret, DSN PostgreSQL, dan kredensial SMTP hanya ada di `backend/.env` (masuk `.gitignore`). Tidak ada secret di `frontend` (`NEXT_PUBLIC_*` hanya untuk `API_BASE_URL`).
- **Anti-IDOR & Tenant Isolation:** Setiap query database wajib menyertakan filter `company_id = $tenantID` dan (untuk rute karyawan) `user_id = $authUserID`.
- **Server-Side Authority:** Server tidak pernah mempercayai status, jumlah stok, role, atau `user_id` dari body request client; semua diambil dari JWT/sesi dan diverifikasi terhadap PostgreSQL.
- **Password Hashing:** Wajib **Argon2id** (`memory=64MB`, `iterations=3`, `parallelism=2`, `salt=16B`, `keyLen=32B`). Dilarang memakai MD5, SHA-1, atau SHA-256.
- **Cookie & CSRF:** Cookie sesi menggunakan `HttpOnly`, `Secure` (di produksi), `SameSite=Lax`. Semua request mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) memvalidasi `X-CSRF-Token`.
- **Rate Limiting:** Pembatasan pada `/auth/login`, `/auth/forgot-password`, dan `/auth/reset-password` (maks. 5 percobaan gagal/menit per IP & akun).
- **CORS Terkunci:** `Access-Control-Allow-Origin` hanya mengizinkan origin frontend resmi (`FRONTEND_URL`), tidak pernah `*` dengan credentials. Autentikasi tetap divalidasi server-side di setiap request.
- **SQL Injection & XSS:** 100% query memakai parameterized query `pgx` (`$1, $2...`). Frontend menghindari `dangerouslySetInnerHTML` dan memakai CSP ketat.
- **HTTP Security Headers:** Middleware memasang `Strict-Transport-Security` (HSTS), `Content-Security-Policy` (CSP), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, dan `Referrer-Policy: strict-origin-when-cross-origin`.
- **Timeout & Error Handling:** Semua panggilan eksternal memakai `context.WithTimeout` (5–10 detik). Mode debug mati di produksi; respons HTTP 500 hanya menampilkan pesan umum ramah tanpa stack trace.
- **Safe Logging:** Logger `log/slog` menyaring/masking `password`, `token`, `authorization`, `cookie`, dan secret agar tidak pernah tertulis ke log.
- **Upload Safety (jika fitur lampiran/foto diaktifkan):** Batas ukuran maks. 2 MB, validasi isi biner asli (*magic bytes*), acak nama file (UUID), dan simpan di object storage terpisah (S3/R2) di luar direktori eksekusi.
- **Ops & Audit:** Nonaktifkan directory listing (`autoindex off`), hapus akun dummy sebelum rilis, jalankan `npm audit` & `govulncheck`, siapkan backup harian PostgreSQL + uji restore, serta monitoring error/uptime.

## 07 Scalability
- **Multi-Tenant Ready:** Seluruh tabel utama memiliki `company_id` dan indeks komposit sehingga ekspansi ke banyak perusahaan/anak usaha cukup menambah record di tabel `companies`.
- **Paginasi Wajib:** Semua endpoint daftar menggunakan paginasi (`page`, `limit` default `20`, maks `50`) agar query PostgreSQL dan memori browser tetap ringan.
- **Modular & Stateless API:** Backend Go bersifat stateless (menggunakan JWT + tabel refresh session) sehingga dapat di-scale horizontal di balik load balancer.
- Jangan menambahkan library, database tambahan, atau layanan pihak ketiga baru tanpa memperbarui file ini terlebih dahulu.
