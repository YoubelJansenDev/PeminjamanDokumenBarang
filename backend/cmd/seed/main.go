package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	"titip/backend/internal/config"
	"titip/backend/internal/database"
	"titip/backend/internal/security"
)

const seedCompanyID = "11111111-1111-1111-1111-111111111111"

type seedUser struct {
	FullName   string
	Email      string
	Password   string
	Role       string
	Department string
}

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("gagal memuat konfigurasi: %v", err)
	}
	if cfg.IsProduction {
		log.Fatal("seeder development DITOLAK berjalan pada APP_ENV=production (Checklist Pra-Peluncuran #18)")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	pool, err := database.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("gagal terhubung ke database: %v", err)
	}
	defer pool.Close()

	// Pastikan company contoh tersedia
	_, err = pool.Exec(ctx, `
		INSERT INTO companies (id, name, slug, domain)
		VALUES ($1, 'PT Arunika Nusantara', 'arunika-nusantara', 'arunika.co.id')
		ON CONFLICT (slug) DO NOTHING
	`, seedCompanyID)
	if err != nil {
		log.Fatalf("gagal seed perusahaan: %v", err)
	}

	users := []seedUser{
		{FullName: "Raka Pratama", Email: "raka@arunika.co.id", Password: "AdminTitip2026!", Role: "admin", Department: "Admin inventaris"},
		{FullName: "Nadia Putri", Email: "nadia@arunika.co.id", Password: "KaryawanTitip2026!", Role: "employee", Department: "Operasional"},
		{FullName: "Bima Kurnia", Email: "bima@arunika.co.id", Password: "KaryawanTitip2026!", Role: "employee", Department: "Pengadaan"},
		{FullName: "Ayu Wulandari", Email: "ayu@arunika.co.id", Password: "KaryawanTitip2026!", Role: "employee", Department: "Logistik"},
		{FullName: "Dimas Prasetyo", Email: "dimas@arunika.co.id", Password: "KaryawanTitip2026!", Role: "employee", Department: "Keuangan"},
	}

	userIDs := make(map[string]string)
	for _, u := range users {
		hash, err := security.HashPassword(u.Password)
		if err != nil {
			log.Fatalf("gagal hash password untuk %s: %v", u.Email, err)
		}
		var id string
		err = pool.QueryRow(ctx, `
			INSERT INTO users (company_id, full_name, email, password_hash, role, department)
			VALUES ($1, $2, $3, $4, $5::user_role, $6)
			ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
			RETURNING id
		`, seedCompanyID, u.FullName, u.Email, hash, u.Role, u.Department).Scan(&id)
		if err != nil {
			log.Fatalf("gagal seed user %s: %v", u.Email, err)
		}
		userIDs[u.Email] = id
		fmt.Printf("Seeded user: %s (%s)\n", u.Email, u.Role)
	}

	// Cek apakah sudah ada loan_requests; jika kosong, seed data contoh sesuai mockup.
	var existingLoans int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM loan_requests WHERE company_id = $1`, seedCompanyID).Scan(&existingLoans); err != nil {
		log.Fatalf("gagal cek loan_requests: %v", err)
	}
	if existingLoans > 0 {
		fmt.Printf("Melewati seed loan_requests (sudah ada %d data).\n", existingLoans)
		os.Exit(0)
	}

	assetIDs := make(map[string]string)
	rows, err := pool.Query(ctx, `SELECT code, id FROM assets WHERE company_id = $1`, seedCompanyID)
	if err != nil {
		log.Fatalf("gagal membaca assets: %v", err)
	}
	for rows.Next() {
		var code, id string
		if err := rows.Scan(&code, &id); err == nil {
			assetIDs[code] = id
		}
	}
	rows.Close()

	type seedLoan struct {
		Code       string
		Email      string
		AssetCode  string
		AssetType  string
		Qty        int
		BorrowDate string
		ReturnDate string
		Purpose    string
		Status     string
		Reason     *string
		DaysAgo    int
	}

	rejectReasonItem := "Perangkat dialokasikan untuk rapat evaluasi direksi pada tanggal tersebut."
	rejectReasonDoc := "Salinan sedang diaudit oleh tim keuangan pusat."

	samples := []seedLoan{
		// Dokumen
		{Code: "PM-D-0241", Email: "nadia@arunika.co.id", AssetCode: "DOC-014", AssetType: "document", Qty: 1, BorrowDate: "2026-12-23", ReturnDate: "2026-12-29", Purpose: "Referensi untuk pemeriksaan dokumen pengadaan kuartal IV.", Status: "pending", DaysAgo: 0},
		{Code: "PM-D-0240", Email: "bima@arunika.co.id", AssetCode: "DOC-021", AssetType: "document", Qty: 1, BorrowDate: "2026-12-23", ReturnDate: "2026-12-27", Purpose: "Tinjauan ulang klausul perpanjangan kontrak vendor logistik.", Status: "pending", DaysAgo: 1},
		{Code: "PM-D-0239", Email: "ayu@arunika.co.id", AssetCode: "DOC-008", AssetType: "document", Qty: 1, BorrowDate: "2026-12-20", ReturnDate: "2026-12-26", Purpose: "Panduan pembaruan alur penerimaan barang di gudang cabang.", Status: "approved", DaysAgo: 2},
		{Code: "PM-D-0238", Email: "dimas@arunika.co.id", AssetCode: "DOC-030", AssetType: "document", Qty: 1, BorrowDate: "2026-12-19", ReturnDate: "2026-12-22", Purpose: "Pengecekan standar biaya perjalanan dinas tahun berjalan.", Status: "rejected", Reason: &rejectReasonDoc, DaysAgo: 3},
		{Code: "PM-D-0237", Email: "nadia@arunika.co.id", AssetCode: "DOC-008", AssetType: "document", Qty: 1, BorrowDate: "2026-12-16", ReturnDate: "2026-12-18", Purpose: "Referensi penyusunan laporan operasional mingguan.", Status: "completed", DaysAgo: 4},
		// Barang
		{Code: "PM-B-0186", Email: "nadia@arunika.co.id", AssetCode: "BRG-032", AssetType: "item", Qty: 2, BorrowDate: "2026-12-23", ReturnDate: "2026-12-24", Purpose: "Presentasi evaluasi operasional akhir tahun di dua ruang rapat.", Status: "pending", DaysAgo: 1},
		{Code: "PM-B-0185", Email: "bima@arunika.co.id", AssetCode: "BRG-016", AssetType: "item", Qty: 1, BorrowDate: "2026-12-22", ReturnDate: "2026-12-25", Purpose: "Perangkat cadangan untuk kunjungan negosiasi vendor luar kota.", Status: "pending", DaysAgo: 1},
		{Code: "PM-B-0184", Email: "ayu@arunika.co.id", AssetCode: "BRG-048", AssetType: "item", Qty: 1, BorrowDate: "2026-12-21", ReturnDate: "2026-12-24", Purpose: "Dokumentasi kegiatan audit stok gudang akhir tahun.", Status: "approved", DaysAgo: 2},
		{Code: "PM-B-0183", Email: "dimas@arunika.co.id", AssetCode: "BRG-055", AssetType: "item", Qty: 1, BorrowDate: "2026-12-20", ReturnDate: "2026-12-21", Purpose: "Kebutuhan sesi briefing internal departemen keuangan.", Status: "rejected", Reason: &rejectReasonItem, DaysAgo: 3},
		{Code: "PM-B-0182", Email: "nadia@arunika.co.id", AssetCode: "BRG-048", AssetType: "item", Qty: 1, BorrowDate: "2026-12-19", ReturnDate: "2026-12-23", Purpose: "Dokumentasi kegiatan townhall internal divisi operasional.", Status: "borrowed", DaysAgo: 3},
		{Code: "PM-B-0181", Email: "nadia@arunika.co.id", AssetCode: "BRG-032", AssetType: "item", Qty: 1, BorrowDate: "2026-12-14", ReturnDate: "2026-12-15", Purpose: "Presentasi hasil evaluasi triwulan IV.", Status: "completed", DaysAgo: 7},
	}

	adminID := userIDs["raka@arunika.co.id"]
	for _, s := range samples {
		uID, uOK := userIDs[s.Email]
		aID, aOK := assetIDs[s.AssetCode]
		if !uOK || !aOK {
			continue
		}
		createdAt := time.Now().Add(-time.Duration(s.DaysAgo*24) * time.Hour)
		var revBy *string
		var revAt *time.Time
		if s.Status != "pending" {
			revBy = &adminID
			revAt = &createdAt
		}
		_, err := pool.Exec(ctx, `
			INSERT INTO loan_requests (
				company_id, request_code, user_id, asset_id, asset_type,
				quantity, borrow_date, return_date, purpose, status,
				reviewed_by, reviewed_at, rejection_reason, created_at
			) VALUES (
				$1, $2, $3, $4, $5::asset_type,
				$6, $7::date, $8::date, $9, $10::loan_status,
				$11, $12, $13, $14
			)
			ON CONFLICT (company_id, request_code) DO NOTHING
		`, seedCompanyID, s.Code, uID, aID, s.AssetType,
			s.Qty, s.BorrowDate, s.ReturnDate, s.Purpose, s.Status,
			revBy, revAt, s.Reason, createdAt,
		)
		if err != nil {
			log.Fatalf("gagal seed loan %s: %v", s.Code, err)
		}
	}

	// Sinkronkan sequence agar kode pengajuan baru melanjutkan nomor seeded
	_, _ = pool.Exec(ctx, `SELECT setval('seq_loan_document', 241, true)`)
	_, _ = pool.Exec(ctx, `SELECT setval('seq_loan_item', 186, true)`)

	fmt.Println("Seeding selesai dengan sukses!")
}
