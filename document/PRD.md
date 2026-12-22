# Product Requirements Document

## 01 Product Overview
- **Product Name:** Titip (`titip.`)
- **Tagline:** Portal internal peminjaman dokumen penting dan barang kantor dalam satu ruang kerja.
- **Description:** Titip adalah aplikasi web SaaS internal bagi perusahaan sub-induk pengelola arsip dan aset untuk mendigitalisasi alur peminjaman dokumen penting (SOP, kontrak, kebijakan, panduan) dan barang kantor (laptop, proyektor, kamera, perangkat rapat). Karyawan dapat memeriksa ketersediaan stok secara real-time dan mengajukan peminjaman secara mandiri, sementara admin inventaris meninjau, menyetujui atau menolak dengan alasan jelas, serta memantau status serah terima dan pengembalian.

## 02 Problem
Perusahaan pengelola berkas fisik dan aset kantor masih mengandalkan pencatatan manual (spreadsheet, formulir kertas, atau pesan chat) untuk peminjaman dokumen dan barang. Akibatnya:
- Karyawan tidak mengetahui ketersediaan salinan dokumen atau unit barang sebelum meminjam.
- Admin inventaris dan arsip kesulitan melacak siapa yang sedang meminjam aset, kapan harus dikembalikan, serta riwayat persetujuan.
- Risiko kehilangan dokumen penting dan bentrok jadwal peminjaman barang operasional tinggi karena tidak ada kontrol stok yang atomik dan terpusat.

## 03 Goal
Memungkinkan karyawan mengajukan peminjaman dokumen atau barang dalam waktu kurang dari 2 menit dengan visibilitas stok real-time, serta membantu admin memproses persetujuan atau penolakan secara transparan dan akurat tanpa konflik stok.

## 04 Target Users
- **Karyawan (Pemohon):** Pegawai dari berbagai divisi (Operasional, Pengadaan, Logistik, Keuangan, dll.) yang membutuhkan peminjaman dokumen arsip atau barang kantor melalui **Portal Karyawan**.
- **Admin Inventaris (GA & Arsip):** Staf pengelola gudang arsip dan aset kantor yang memverifikasi stok, menyetujui/menolak permintaan, mencatat serah terima dan pengembalian, serta memantau ketersediaan melalui **Panel Admin**.
- **Perusahaan / Tenant (SaaS):** Entitas perusahaan (contoh: *PT Arunika Nusantara*) yang datanya terisolasi per organisasi (`company_id`) agar sistem siap dikembangkan secara multi-tenant.

## 05 Core Features (Version 1)
- **Autentikasi Perusahaan & Manajemen Sesi:**
  - Halaman masuk split-screen dengan email perusahaan, kata sandi (toggle lihat/sembunyikan), opsi *Ingat saya*, dan alur *Lupa kata sandi*.
  - Routing otomatis berdasarkan peran: Karyawan diarahkan ke Portal Karyawan (`/dashboard`), Admin ke Panel Admin (`/admin/requests/documents`).
  - Isolasi data ketat berbasis tenant (`company_id`) dan kepemilikan data (`user_id`).

- **Portal Karyawan — Beranda:**
  - Banner sambutan personal dengan tanggal berjalan dan tombol cepat **Pinjam dokumen** serta **Pinjam barang**.
  - 3 kartu ringkasan KPI: **Menunggu persetujuan**, **Sedang dipinjam**, dan **Selesai**.
  - Daftar **Peminjaman terbaru** (dengan paginasi) yang menampilkan nama aset, jenis (`Dokumen`/`Barang`), tanggal pengajuan, dan badge status (`Menunggu`, `Disetujui`, `Dipinjam`, `Selesai`, `Ditolak`).
  - Detail pengajuan bagi pemohon termasuk **alasan penolakan** apabila permintaan ditolak admin, serta opsi membatalkan permintaan yang masih berstatus `Menunggu`.

- **Portal Karyawan — Pengajuan Pinjam Dokumen & Pinjam Barang:**
  - Formulir terpisah untuk **Pinjam dokumen** (`Jumlah salinan`, lokasi ambil mis. *Ruang Arsip · Lantai 2*) dan **Pinjam barang** (`Jumlah unit`, lokasi ambil mis. *Meja GA · Lantai 1*).
  - Panel samping **Ketersediaan saat ini** yang memperbarui otomatis saat aset dipilih (kode aset, kategori, rasio stok `tersedia / total`, badge status `Tersedia`, `Stok rendah`, atau `Habis`) dan panduan ringkas **Setelah pengajuan dikirim**.
  - Validasi ketat di server: tanggal kembali >= tanggal pinjam, jumlah > 0 dan <= stok tersedia.

- **Panel Admin — Permintaan Dokumen & Permintaan Barang:**
  - Tampilan master-detail 2 kolom terpisah untuk **Permintaan dokumen** (`PM-D-xxxx`) dan **Permintaan barang** (`PM-B-xxxx`).
  - Pencarian berdasarkan nama pemohon, nama aset, atau ID pengajuan, filter status (`Semua status`, `Menunggu`, `Disetujui`, `Dipinjam`, `Selesai`, `Ditolak`), dan paginasi daftar.
  - Panel detail menampilkan info lengkap pemohon & divisi, jumlah diminta, tanggal pinjam & kembali, keperluan, serta kotak stok **Tersedia saat ini**.
  - Aksi admin dengan transaksi stok atomik:
    - **Setujui:** Mengubah status `Menunggu` → `Disetujui` dan mereservasi stok tersedia secara aman di database.
    - **Tolak:** Membuka modal **Tolak permintaan** dengan kolom **Alasan penolakan** wajib diisi (terlihat oleh pemohon), mengubah status `Menunggu` → `Ditolak`.
    - **Tandai Dipinjam (Serah Terima):** Mengubah status `Disetujui` → `Dipinjam` saat aset diambil pemohon.
    - **Tandai Selesai (Dikembalikan):** Mengubah status `Dipinjam` → `Selesai` dan mengembalikan jumlah stok ke inventaris.

- **Panel Admin — Ketersediaan Inventaris:**
  - 3 kartu KPI inventaris: **Dokumen tersedia** (`tersedia / total salinan`), **Barang tersedia** (`tersedia / total unit`), dan **Tidak tersedia** (jumlah aset habis).
  - Pencarian aset berdasarkan nama atau kode aset (`DOC-xxx`, `BRG-xxx`).
  - Dua tabel terpisah (**Dokumen** dan **Barang**) berisi kode aset, nama aset, kategori, jumlah tersedia, total stok, dan status otomatis (`Tersedia`, `Stok rendah`, `Habis`).
  - Manajemen aset dasar oleh admin (tambah aset baru, perbarui detail & total stok, nonaktifkan aset).

## 06 Out of Scope (for now)
- Sistem billing, langganan berbayar, dan payment gateway SaaS.
- Aplikasi mobile native (Android/iOS) dan pemindaian QR/Barcode fisik.
- Pembaca dokumen digital (PDF viewer / DRM) — V1 khusus mengelola peminjaman salinan fisik/arsip.
- Persetujuan berjenjang (multi-level approval oleh manajer divisi sebelum admin).
- Integrasi SSO/LDAP/HRIS eksternal atau notifikasi WhatsApp/SMS.
- Manajemen denda keterlambatan finansial dan laporan analitik/BI lanjutan.

## 07 Success Metrics
- Waktu rata-rata pengajuan peminjaman oleh karyawan di bawah 2 menit.
- 0 kasus double-booking atau stok negatif berkat transaksi atomik di PostgreSQL.
- 100% permintaan yang ditolak memiliki alasan penolakan yang tercatat dan dapat dilihat pemohon.
- 100% lolos seluruh poin pada *Checklist Pra-Peluncuran Aplikasi Web* sebelum rilis ke produksi.
