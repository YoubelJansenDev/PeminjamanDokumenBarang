package middleware

import (
	"encoding/json"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

type rateBucket struct {
	attempts []time.Time
}

// RateLimiter membatasi jumlah percobaan per key (IP / akun) dalam jendela waktu tertentu.
type RateLimiter struct {
	mu      sync.Mutex
	buckets map[string]*rateBucket
	limit   int
	window  time.Duration
}

func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	rl := &RateLimiter{
		buckets: make(map[string]*rateBucket),
		limit:   limit,
		window:  window,
	}
	go rl.cleanupLoop()
	return rl
}

func (rl *RateLimiter) Allow(key string) bool {
	now := time.Now()
	cutoff := now.Add(-rl.window)

	rl.mu.Lock()
	defer rl.mu.Unlock()

	bucket, exists := rl.buckets[key]
	if !exists {
		return true
	}

	valid := bucket.attempts[:0]
	for _, ts := range bucket.attempts {
		if ts.After(cutoff) {
			valid = append(valid, ts)
		}
	}
	bucket.attempts = valid

	if len(bucket.attempts) == 0 {
		delete(rl.buckets, key)
		return true
	}
	return len(bucket.attempts) < rl.limit
}

func (rl *RateLimiter) RecordFailure(key string) {
	now := time.Now()
	cutoff := now.Add(-rl.window)

	rl.mu.Lock()
	defer rl.mu.Unlock()

	bucket, exists := rl.buckets[key]
	if !exists {
		rl.buckets[key] = &rateBucket{attempts: []time.Time{now}}
		return
	}

	valid := bucket.attempts[:0]
	for _, ts := range bucket.attempts {
		if ts.After(cutoff) {
			valid = append(valid, ts)
		}
	}
	valid = append(valid, now)
	bucket.attempts = valid
}

func (rl *RateLimiter) Reset(key string) {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	delete(rl.buckets, key)
}

func (rl *RateLimiter) cleanupLoop() {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		cutoff := time.Now().Add(-rl.window)
		rl.mu.Lock()
		for k, bucket := range rl.buckets {
			valid := bucket.attempts[:0]
			for _, ts := range bucket.attempts {
				if ts.After(cutoff) {
					valid = append(valid, ts)
				}
			}
			if len(valid) == 0 {
				delete(rl.buckets, k)
			} else {
				bucket.attempts = valid
			}
		}
		rl.mu.Unlock()
	}
}

func ClientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		if len(parts) > 0 {
			ip := strings.TrimSpace(parts[0])
			if ip != "" {
				return ip
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func WriteTooManyRequests(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusTooManyRequests)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"error": "Terlalu banyak percobaan. Silakan tunggu satu menit sebelum mencoba lagi.",
	})
}
