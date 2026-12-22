package security

import (
	"strings"
	"testing"
)

func TestHashAndVerifyPassword(t *testing.T) {
	password := "TitipAman2026!"

	hash, err := HashPassword(password)
	if err != nil {
		t.Fatalf("HashPassword error: %v", err)
	}
	if !strings.HasPrefix(hash, "$argon2id$") {
		t.Fatalf("expected Argon2id PHC prefix, got: %s", hash)
	}

	ok, err := VerifyPassword(password, hash)
	if err != nil {
		t.Fatalf("VerifyPassword error: %v", err)
	}
	if !ok {
		t.Fatal("expected password verification to succeed")
	}

	okWrong, err := VerifyPassword("SalahPassword123", hash)
	if err != nil {
		t.Fatalf("VerifyPassword wrong error: %v", err)
	}
	if okWrong {
		t.Fatal("expected wrong password verification to fail")
	}
}
