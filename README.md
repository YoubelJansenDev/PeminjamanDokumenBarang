# Titip (Portal Peminjaman Dokumen & Barang)

**Titip (`titip.`)** adalah aplikasi web SaaS internal untuk mengelola **peminjaman dokumen penting** dan **peminjaman barang kantor** dengan tampilan korporat yang bersih, tenang, dan mudah dipindai (**`#071B2B`**, **`#167D8D`**, **`#B9E4E8`**, dengan warna dasar **`#EEEEEE`**).

> **Konsep Utama:** Titip dirancang untuk perusahaan pengelola arsip dan aset (sub-induk) agar seluruh alur peminjaman berkas fisik (**SOP, kontrak, kebijakan, panduan**) serta barang kantor (**laptop, proyektor, kamera, perangkat rapat**) tercatat terpusat dalam satu ruang kerja. Karyawan dapat memeriksa **ketersediaan stok secara real-time** dan mengajukan peminjaman mandiri, sementara admin inventaris meninjau, **menyetujui/menolak dengan alasan wajib**, serta memantau serah terima hingga pengembalian.

---

## Preview Desain UI

| Halaman Masuk (Split-Screen Login) | Portal Karyawan — Beranda |
| :---: | :---: |
| ![Titip Login](design/mockups/01-login.png) | ![Titip Beranda Karyawan](design/mockups/02-karyawan-beranda.png) |

| Portal Karyawan — Pinjam Dokumen | Portal Karyawan — Pinjam Barang |
| :---: | :---: |
| ![Titip Pinjam Dokumen](design/mockups/03-karyawan-pinjam-dokumen.png) | ![Titip Pinjam Barang](design/mockups/04-karyawan-pinjam-barang.png) |

| Panel Admin — Permintaan Dokumen | Panel Admin — Permintaan Barang |
| :---: | :---: |
| ![Titip Permintaan Dokumen](design/mockups/05-admin-permintaan-dokumen.png) | ![Titip Permintaan Barang](design/mockups/06-admin-permintaan-barang.png) |

| Panel Admin — Modal Tolak Permintaan | Panel Admin — Ketersediaan Inventaris |
| :---: | :---: |
| ![Titip Modal Tolak](design/mockups/07-admin-modal-tolak.png) | ![Titip Ketersediaan Inventaris](design/mockups/08-admin-ketersediaan.png) |

---

## Fitur Utama

- **Portal Karyawan & Routing Otomatis Berbasis Peran:** Setelah masuk melalui halaman login split-screen, karyawan otomatis diarahkan ke **Beranda** (`/dashboard`) sementara admin inventaris diarahkan ke **Panel Admin** (`/admin/requests/documents`).
- **Ringkasan KPI & Peminjaman Terbaru:** Beranda menampilkan 3 kartu KPI (**Menunggu persetujuan**, **Sedang dipinjam**, **Selesai**), tombol cepat pengajuan, serta daftar pengajuan terakhir yang dapat diklik untuk melihat detail maupun alasan penolakan.
- **Formulir Pinjam Dokumen & Barang Terpisah:** Menampilkan panel **Ketersediaan saat ini** secara real-time (kode aset, kategori, rasio stok `tersedia / total`, status `Tersedia`/`Stok rendah`/`Habis`), validasi tanggal & jumlah di server, serta info lokasi pengambilan.
- **Master-Detail Permintaan Admin:** Tampilan 2 kolom terpisah untuk **Permintaan dokumen** (`PM-D-xxxx`) dan **Permintaan barang** (`PM-B-xxxx`), lengkap dengan pencarian, filter status, dan paginasi.
- **Alur Status Lengkap & Alasan Penolakan Wajib:** Admin dapat **Menyetujui** (mereservasi stok secara atomik), **Menolak** melalui modal khusus dengan **Alasan penolakan** wajib yang terlihat oleh pemohon, menandai **Dipinjam (Serah Terima)**, dan menandai **Selesai (Dikembalikan)** agar stok kembali otomatis.
- **Manajemen Ketersediaan Inventaris:** Kartu KPI ketersediaan dokumen & barang, pencarian aset, dua tabel terpisah (**Dokumen** dan **Barang**), serta fitur tambah/edit aset dan stok.

---

## Tech Stack

| Layer | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Frontend** | **Next.js (App Router)** | React, TypeScript strict, Tailwind CSS (`#EEEEEE` base), `lucide-react`, `Plus Jakarta Sans` |
| **Backend REST API** | **Golang** | `chi/v5`, `pgx/v5`, `validator/v10`, `golang-jwt/jwt/v5`, `golang.org/x/crypto/argon2`, `log/slog` |
| **Database** | **PostgreSQL** | Dikelola manual via **DBeaver**, parameterized queries `$1, $2, ...`, transaksi ACID `SELECT ... FOR UPDATE` |

---

## Fondasi Keamanan

Seluruh sistem dibangun mengacu pada *Checklist Pra-Peluncuran Aplikasi Web* (terdokumentasi di `document/ARCHITECTURE.md`):
- **Password Hashing:** **Argon2id** (`m=64MB`, `t=3`, `p=2`) dengan salt kriptografis acak per pengguna & verifikasi *constant-time*.
- **Autentikasi & Proteksi Sesi:** Access Token **JWT** berumur pendek (15 menit) + rotasi Refresh Token disimpan pada cookie **`HttpOnly`**, **`SameSite=Lax`**, dan **`Secure`** (produksi), serta verifikasi double-submit **`X-CSRF-Token`** pada seluruh metode perubahan data (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Anti-IDOR & Tenant Isolation:** Setiap query SQL memfilter `company_id` dan `user_id` dari sesi server, bukan dari payload client, dengan perubahan stok dilakukan dalam transaksi row-locked (`FOR UPDATE`).
- **Proteksi API:** Rate limiting pada endpoint autentikasi (`429 Too Many Requests`), CORS whitelist ketat ke `FRONTEND_URL`, parameterized queries 100% (anti SQL Injection), HTTP Security Headers (`HSTS`, `CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`), safe JSON logging (tanpa password/token/cookie), serta pesan error ramah tanpa stack trace.
- **Secret Hygiene:** File `.env`, `.env.local`, dan skema database lokal `document/DATABASE_SQL.md` diblokir di `.gitignore` dan tidak disertakan di repositori.

---

## Struktur Proyek

```text
peminjamandokumen/
├── backend/            # Golang REST API (handler -> service -> repository) & CLI seeder Argon2id
├── frontend/           # Next.js App Router (Portal Karyawan, Panel Admin, & Autentikasi)
├── design/
│   └── mockups/        # 8 screenshot desain UI (login hingga halaman ketersediaan admin)
├── document/           # PRD.md, DESIGN_SYSTEM.md, ARCHITECTURE.md, AGENTS.md
└── AGENTS.md           # Panduan kerja & aturan keamanan AI coding agent
```

---

## Menjalankan Secara Lokal

### 1. Backend (Golang)
Salin `backend/.env.example` menjadi `backend/.env`, isi konfigurasi PostgreSQL serta `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` minimal 32 karakter, lalu jalankan:

```powershell
cd backend
go mod tidy
go test ./...
go run ./cmd/api
```

*(Opsional, khusus development)* Untuk mengisi akun demo ber-hash Argon2id dan sampel pengajuan:

```powershell
cd backend
go run ./cmd/seed
```

### 2. Frontend (Next.js)
Salin `frontend/.env.example` menjadi `frontend/.env.local` (pastikan `NEXT_PUBLIC_API_URL` mengarah ke `http://localhost:8080/api/v1`), lalu jalankan:

```powershell
cd frontend
npm install
npm run lint
npm run build
npm run dev
```

Buka `http://localhost:3000` di browser Anda.
