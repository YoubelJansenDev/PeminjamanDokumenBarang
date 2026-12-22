package middleware

import (
	"testing"
	"time"
)

func TestRateLimiter(t *testing.T) {
	rl := NewRateLimiter(3, time.Minute)
	key := "login:test@arunika.co.id"

	for i := 0; i < 3; i++ {
		if !rl.Allow(key) {
			t.Fatalf("attempt %d should be allowed", i+1)
		}
		rl.RecordFailure(key)
	}

	if rl.Allow(key) {
		t.Fatal("4th attempt should be blocked after 3 failures")
	}

	rl.Reset(key)
	if !rl.Allow(key) {
		t.Fatal("attempt should be allowed after reset")
	}
}
