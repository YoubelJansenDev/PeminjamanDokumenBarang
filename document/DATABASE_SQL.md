# PostgreSQL Database Schema (Untuk Eksekusi Manual di DBeaver)

File ini berisi skrip SQL lengkap untuk database **Titip** di PostgreSQL (disarankan **PostgreSQL 15+**).
Anda dapat menyalin dan mengeksekusi blok SQL di bawah ini secara berurutan di **DBeaver**.

---

## 01 Persiapan Database

Buat database baru di DBeaver (atau jalankan query berikut di koneksi default `postgres`, lalu pindahkan koneksi aktif ke database `titip_db`):

```sql
CREATE DATABASE titip_db
    WITH
    ENCODING = 'UTF8'
    LC_COLLATE = 'en_US.UTF-8'
    LC_CTYPE = 'en_US.UTF-8'
    TEMPLATE = template0;
```

> **Catatan Windows PostgreSQL:** Jika muncul error locale `en_US.UTF-8` di Windows, cukup jalankan `CREATE DATABASE titip_db ENCODING 'UTF8';` lalu buka SQL Editor baru pada database `titip_db`.

---

## 02 Ekstensi, Enum Types & Helper Function

Eksekusi blok ini di dalam database `titip_db`:

```sql
-- Ekstensi untuk UUID dan pencarian case-insensitive
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enum peran pengguna
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('employee', 'admin');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Enum jenis aset
DO $$ BEGIN
    CREATE TYPE asset_type AS ENUM ('document', 'item');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Enum status peminjaman
DO $$ BEGIN
    CREATE TYPE loan_status AS ENUM (
        'pending',    -- Menunggu persetujuan admin
        'approved',   -- Disetujui admin (stok sudah direservasi, siap diambil)
        'borrowed',   -- Sedang dipinjam (sudah serah terima)
        'completed',  -- Selesai (sudah dikembalikan, stok kembali)
        'rejected',   -- Ditolak admin (wajib ada rejection_reason)
        'cancelled'   -- Dibatalkan pemohon sebelum ditinjau
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Fungsi trigger untuk memperbarui kolom updated_at otomatis
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 03 Pembuatan Tabel Utama (DDL)

Eksekusi blok ini untuk membuat seluruh tabel beserta constraint keamanan dan integritas data:

```sql
-- 1. Tabel Perusahaan (Multi-tenant SaaS)
CREATE TABLE IF NOT EXISTS companies (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(150) NOT NULL,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    domain      VARCHAR(150),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Pengguna (Karyawan & Admin Inventaris)
-- Catatan Keamanan: password_hash WAJIB diisi hash Argon2id dari backend Go (bukan plain text/MD5/SHA-256).
CREATE TABLE IF NOT EXISTS users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    full_name      VARCHAR(150) NOT NULL,
    email          VARCHAR(255) NOT NULL,
    password_hash  TEXT NOT NULL,
    role           user_role NOT NULL DEFAULT 'employee',
    department     VARCHAR(100) NOT NULL,
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);

-- 3. Tabel Sesi Refresh Token (Token disimpan dalam bentuk SHA-256 hash, bukan raw token)
CREATE TABLE IF NOT EXISTS user_sessions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash  VARCHAR(128) NOT NULL UNIQUE,
    user_agent          VARCHAR(255),
    ip_address          VARCHAR(64),
    remember_me         BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at          TIMESTAMPTZ NOT NULL,
    revoked_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Token Reset Kata Sandi (Token disimpan dalam bentuk hash)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(128) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Aset (Dokumen & Barang Inventaris)
CREATE TABLE IF NOT EXISTS assets (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id            UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    code                  VARCHAR(32) NOT NULL,         -- Contoh: DOC-014, BRG-032
    name                  VARCHAR(200) NOT NULL,
    asset_type            asset_type NOT NULL,          -- 'document' atau 'item'
    category              VARCHAR(100) NOT NULL,        -- Contoh: Prosedur internal, Peralatan rapat
    unit_label            VARCHAR(32) NOT NULL,         -- 'salinan' untuk dokumen, 'unit' untuk barang
    pickup_location       VARCHAR(200) NOT NULL,        -- Contoh: Ruang Arsip · Lantai 2 / Meja GA · Lantai 1
    total_quantity        INTEGER NOT NULL,
    available_quantity    INTEGER NOT NULL,
    low_stock_threshold   INTEGER NOT NULL DEFAULT 1,
    description           TEXT,
    is_active             BOOLEAN NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_assets_company_code UNIQUE (company_id, code),
    CONSTRAINT chk_assets_total_non_negative CHECK (total_quantity >= 0),
    CONSTRAINT chk_assets_available_bounds CHECK (
        available_quantity >= 0 AND available_quantity <= total_quantity
    ),
    CONSTRAINT chk_assets_low_stock_non_negative CHECK (low_stock_threshold >= 0)
);

-- 6. Sequence untuk Kode Pengajuan Unik (PM-D-xxxx dan PM-B-xxxx)
CREATE SEQUENCE IF NOT EXISTS seq_loan_document START 1 INCREMENT 1;
CREATE SEQUENCE IF NOT EXISTS seq_loan_item START 1 INCREMENT 1;

-- 7. Tabel Pengajuan Peminjaman
CREATE TABLE IF NOT EXISTS loan_requests (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id         UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    request_code       VARCHAR(32) NOT NULL,            -- Contoh: PM-D-0241, PM-B-0186
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    asset_id           UUID NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
    asset_type         asset_type NOT NULL,
    quantity           INTEGER NOT NULL,
    borrow_date        DATE NOT NULL,
    return_date        DATE NOT NULL,
    purpose            TEXT NOT NULL,
    status             loan_status NOT NULL DEFAULT 'pending',
    reviewed_by        UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at        TIMESTAMPTZ,
    rejection_reason   TEXT,
    handover_by        UUID REFERENCES users(id) ON DELETE SET NULL,
    handover_at        TIMESTAMPTZ,
    returned_by        UUID REFERENCES users(id) ON DELETE SET NULL,
    returned_at        TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_loan_company_code UNIQUE (company_id, request_code),
    CONSTRAINT chk_loan_quantity_positive CHECK (quantity > 0),
    CONSTRAINT chk_loan_dates_valid CHECK (return_date >= borrow_date),
    CONSTRAINT chk_loan_rejection_reason_required CHECK (
        status <> 'rejected'
        OR (rejection_reason IS NOT NULL AND LENGTH(TRIM(rejection_reason)) > 0)
    )
);

-- 8. Tabel Audit Log Status Peminjaman & Inventaris
CREATE TABLE IF NOT EXISTS audit_logs (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id   UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    actor_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    entity_type  VARCHAR(50) NOT NULL,   -- 'loan_request', 'asset', 'auth'
    entity_id    UUID,
    action       VARCHAR(64) NOT NULL,   -- 'created', 'approved', 'rejected', 'handover', 'returned', 'stock_updated'
    metadata     JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address   VARCHAR(64),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 04 Trigger & Indexes (Performa & Paginasi)

Eksekusi blok ini untuk memasang trigger `updated_at` dan indeks query:

```sql
-- Triggers updated_at
DROP TRIGGER IF EXISTS trg_companies_updated_at ON companies;
CREATE TRIGGER trg_companies_updated_at
    BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_assets_updated_at ON assets;
CREATE TRIGGER trg_assets_updated_at
    BEFORE UPDATE ON assets FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_loan_requests_updated_at ON loan_requests;
CREATE TRIGGER trg_loan_requests_updated_at
    BEFORE UPDATE ON loan_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Indexes untuk tenant isolation, pencarian, filter & paginasi cepat
CREATE INDEX IF NOT EXISTS idx_users_company_role
    ON users (company_id, role) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_sessions_user_active
    ON user_sessions (user_id, expires_at) WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_assets_company_type_active
    ON assets (company_id, asset_type, name) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_loans_company_type_status_created
    ON loan_requests (company_id, asset_type, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_loans_company_user_created
    ON loan_requests (company_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_loans_asset_status
    ON loan_requests (asset_id, status);

CREATE INDEX IF NOT EXISTS idx_audit_company_created
    ON audit_logs (company_id, created_at DESC);
```

---

## 05 Seed Data Awal (KHUSUS LINGKUNGAN DEVELOPMENT)

> **PERINGATAN PRA-PELUNCURAN (Checklist #18):** Data contoh di bawah ini hanya untuk pengembangan lokal agar tampilan awal sesuai desain (*PT Arunika Nusantara*). **Wajib hapus akun uji coba sebelum rilis ke produksi.**
>
> **Catatan Password Hash:** Jangan pernah memasukkan kata sandi plain text ke database. Setelah backend Go berjalan, kita akan menyediakan perintah CLI seeder (`go run ./cmd/seed`) yang membuat akun admin & karyawan contoh dengan hash **Argon2id** yang valid. Untuk sekarang, blok di bawah mengisi data **perusahaan** dan **8 aset inventaris** sesuai desain.

```sql
-- 1. Seed Perusahaan Contoh
INSERT INTO companies (id, name, slug, domain)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'PT Arunika Nusantara',
    'arunika-nusantara',
    'arunika.co.id'
)
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed 4 Aset Dokumen
INSERT INTO assets (
    company_id, code, name, asset_type, category, unit_label,
    pickup_location, total_quantity, available_quantity, low_stock_threshold
) VALUES
(
    '11111111-1111-1111-1111-111111111111',
    'DOC-014', 'SOP Pengadaan 2026', 'document', 'Prosedur internal',
    'salinan', 'Ruang Arsip · Lantai 2', 6, 4, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'DOC-021', 'Kontrak Vendor Logistik', 'document', 'Kontrak',
    'salinan', 'Ruang Arsip · Lantai 2', 3, 2, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'DOC-008', 'Panduan Operasional Gudang', 'document', 'Panduan',
    'salinan', 'Ruang Arsip · Lantai 2', 8, 6, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'DOC-030', 'Kebijakan Perjalanan Dinas', 'document', 'Kebijakan',
    'salinan', 'Ruang Arsip · Lantai 2', 2, 0, 1
)
ON CONFLICT (company_id, code) DO NOTHING;

-- 3. Seed 4 Aset Barang
INSERT INTO assets (
    company_id, code, name, asset_type, category, unit_label,
    pickup_location, total_quantity, available_quantity, low_stock_threshold
) VALUES
(
    '11111111-1111-1111-1111-111111111111',
    'BRG-032', 'Proyektor Epson EB-X06', 'item', 'Peralatan rapat',
    'unit', 'Meja GA · Lantai 1', 5, 3, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'BRG-016', 'Laptop Lenovo ThinkPad', 'item', 'Elektronik',
    'unit', 'Meja GA · Lantai 1', 8, 1, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'BRG-048', 'Kamera Sony A6400', 'item', 'Dokumentasi',
    'unit', 'Meja GA · Lantai 1', 7, 5, 1
),
(
    '11111111-1111-1111-1111-111111111111',
    'BRG-055', 'Set mikrofon nirkabel', 'item', 'Peralatan rapat',
    'unit', 'Meja GA · Lantai 1', 4, 0, 1
)
ON CONFLICT (company_id, code) DO NOTHING;
```

---

## 06 Verifikasi Hasil Eksekusi di DBeaver

Jalankan query berikut untuk memastikan seluruh tabel dan data awal berhasil dibuat:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

SELECT code, name, asset_type, available_quantity, total_quantity
FROM assets
ORDER BY asset_type, code;
```
