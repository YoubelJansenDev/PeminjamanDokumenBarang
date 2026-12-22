# Titip (`titip.`)

Portal internal berbasis web SaaS untuk mengelola **peminjaman dokumen penting** dan **peminjaman barang kantor** (seperti laptop, proyektor, kamera, dan perlengkapan rapat) dalam satu ruang kerja terpusat.

---

## Fitur Utama

### Portal Karyawan
- **Beranda:** Ringkasan KPI (*Menunggu persetujuan*, *Sedang dipinjam*, *Selesai*), tombol cepat pengajuan, dan tabel riwayat peminjaman terbaru.
- **Pinjam Dokumen & Pinjam Barang:** Formulir pengajuan terpisah dengan informasi **ketersediaan stok real-time**, validasi tanggal & jumlah, serta lokasi pengambilan aset.
- **Detail Pengajuan:** Pantau status (`Menunggu`, `Disetujui`, `Dipinjam`, `Selesai`, `Ditolak`, `Dibatalkan`), lihat alasan penolakan dari admin, atau batalkan pengajuan yang masih menunggu.

### Panel Admin Inventaris
- **Permintaan Dokumen & Permintaan Barang:** Tampilan *master-detail* 2 kolom dengan pencarian, filter status, dan paginasi.
- **Persetujuan & Penolakan Atomik:**
  - **Setujui:** Mereservasi stok secara aman menggunakan transaksi PostgreSQL (`SELECT ... FOR UPDATE`).
  - **Tolak:** Membuka modal wajib isi **Alasan penolakan** yang langsung terlihat oleh pemohon.
  - **Serah Terima & Pengembalian:** Perbarui status ke *Dipinjam* lalu *Selesai* (stok otomatis kembali ke inventaris).
- **Ketersediaan Inventaris:** Ringkasan KPI stok dokumen & barang, pencarian aset, tabel terpisah *Dokumen* & *Barang*, serta fitur tambah/edit aset dan stok.

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React |
| **Backend** | Go (Golang), Chi Router (`chi/v5`), `validator/v10`, `log/slog` |
| **Database** | PostgreSQL (`jackc/pgx/v5` connection pool, parameterized queries) |
| **Keamanan** | Argon2id, JWT (`HttpOnly` + `SameSite=Lax` + `Secure` Cookie), Double-Submit CSRF, Rate Limiter |

---

## Sorotan Keamanan

- **Argon2id Password Hashing:** Kata sandi di-hash menggunakan Argon2id dengan salt acak dan verifikasi *constant-time*.
- **Proteksi Sesi & CSRF:** Access token & refresh token disimpan di cookie `HttpOnly` (bukan `localStorage`), dengan rotasi refresh token dan verifikasi header `X-CSRF-Token` pada seluruh metode perubahan data.
- **Anti-IDOR & Tenant Isolation:** Seluruh query PostgreSQL memfilter `company_id` dan `user_id` dari sesi server, bukan dari payload client.
- **Transaksi Stok Atomik:** Operasi persetujuan dan pengembalian menggunakan row-level locking (`SELECT ... FOR UPDATE`) untuk mencegah bentrok stok.
- **Rate Limiting & CORS Terkunci:** Pembatasan percobaan gagal pada endpoint login dan reset kata sandi, serta CORS terkunci ke origin `FRONTEND_URL`.
- **Parameterized Queries & Safe Logging:** Seluruh query menggunakan placeholder `$1, $2, ...`, tidak mencatat kata sandi/token/cookie ke log, dan menyembunyikan stack trace pada error produksi.

---

## Struktur Proyek

```text
peminjamandokumen/
├── backend/              # REST API Golang (handler -> service -> repository)
│   ├── cmd/api/          # Entrypoint HTTP server
│   ├── cmd/seed/         # Seeder akun & data contoh khusus development
│   ├── internal/         # Config, database, security, middleware, model, repo, service, handler, worker
│   └── .env.example      # Template variabel lingkungan backend
├── frontend/             # Aplikasi Next.js (App Router)
│   ├── src/app/          # Halaman auth, portal karyawan, dan panel admin
│   ├── src/components/   # Komponen UI reusable (layout, badge, modal, skeleton)
│   ├── src/hooks/        # Auth context & hooks
│   ├── src/lib/          # API client wrapper (CSRF + auto-refresh) & formatter
│   └── .env.example      # Template variabel lingkungan frontend
├── document/             # Dokumentasi produk & arsitektur
│   ├── PRD.md            # Spesifikasi produk & fitur
│   ├── DESIGN_SYSTEM.md  # Palet warna, tipografi & panduan komponen UI
│   └── ARCHITECTURE.md   # Arsitektur sistem, alur data & kontrak REST API
└── AGENTS.md             # Panduan kerja & aturan keamanan proyek
```

---

## Menjalankan Secara Lokal

### 1. Prasyarat
- **Go** `1.23+`
- **Node.js** `20+` & `npm`
- **PostgreSQL** `15+`

### 2. Konfigurasi Backend (Golang)
```bash
cd backend
cp .env.example .env
# Sesuaikan DATABASE_URL, JWT_ACCESS_SECRET, dan JWT_REFRESH_SECRET pada file .env
go mod tidy
go run ./cmd/api
```
Backend berjalan secara default di `http://localhost:8080`.

*(Opsional, khusus development)* Untuk mengisi akun demo dengan hash Argon2id:
```bash
go run ./cmd/seed
```

### 3. Konfigurasi Frontend (Next.js)
```bash
cd frontend
cp .env.example .env.local
# Pastikan NEXT_PUBLIC_API_URL mengarah ke backend (default: http://localhost:8080/api/v1)
npm install
npm run dev
```
Frontend berjalan di `http://localhost:3000`.

---

## Pengujian & Pemeriksaan

```bash
# Backend
cd backend
go test ./...
go build ./cmd/api

# Frontend
cd frontend
npm run lint
npm run build
npm audit --omit=dev
```

---

## Dokumentasi Terkait
- [Product Requirements Document (`document/PRD.md`)](document/PRD.md)
- [Design System (`document/DESIGN_SYSTEM.md`)](document/DESIGN_SYSTEM.md)
- [Architecture & REST API (`document/ARCHITECTURE.md`)](document/ARCHITECTURE.md)
