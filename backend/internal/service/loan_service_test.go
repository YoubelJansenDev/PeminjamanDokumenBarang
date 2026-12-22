package service

import "testing"

func TestValidateLoanDates(t *testing.T) {
	if err := ValidateLoanDates("2026-12-23", "2026-12-29"); err != nil {
		t.Fatalf("expected valid date range, got: %v", err)
	}
	if err := ValidateLoanDates("2026-12-23", "2026-12-23"); err != nil {
		t.Fatalf("same-day return should be allowed, got: %v", err)
	}
	if err := ValidateLoanDates("2026-12-29", "2026-12-23"); err == nil {
		t.Fatal("expected error when return date is before borrow date")
	}
}

func TestValidateRejectionReason(t *testing.T) {
	if err := ValidateRejectionReason("   "); err == nil {
		t.Fatal("empty rejection reason must be rejected")
	}
	if err := ValidateRejectionReason("no"); err == nil {
		t.Fatal("too short rejection reason must be rejected")
	}
	if err := ValidateRejectionReason("Alat sedang digunakan untuk rapat direksi."); err != nil {
		t.Fatalf("expected valid rejection reason, got: %v", err)
	}
}
