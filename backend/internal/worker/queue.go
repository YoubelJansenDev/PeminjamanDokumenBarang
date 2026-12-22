package worker

import (
	"context"
	"log/slog"
	"sync"
	"time"
)

type Job struct {
	Name    string
	Handler func(ctx context.Context) error
}

// Queue memproses tugas lambat (email/notifikasi) di luar siklus HTTP request.
type Queue struct {
	ch     chan Job
	wg     sync.WaitGroup
	logger *slog.Logger
}

func NewQueue(bufferSize int, logger *slog.Logger) *Queue {
	if bufferSize <= 0 {
		bufferSize = 64
	}
	return &Queue{
		ch:     make(chan Job, bufferSize),
		logger: logger,
	}
}

func (q *Queue) Start(ctx context.Context, workers int) {
	if workers <= 0 {
		workers = 2
	}
	for i := 0; i < workers; i++ {
		q.wg.Add(1)
		go func(workerID int) {
			defer q.wg.Done()
			for {
				select {
				case <-ctx.Done():
					return
				case job, ok := <-q.ch:
					if !ok {
						return
					}
					jobCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
					if err := job.Handler(jobCtx); err != nil {
						q.logger.Error("background job failed",
							"worker", workerID,
							"job", job.Name,
							"error", err.Error(),
						)
					}
					cancel()
				}
			}
		}(i + 1)
	}
}

func (q *Queue) Enqueue(job Job) {
	select {
	case q.ch <- job:
	default:
		q.logger.Warn("background queue full, dropping job", "job", job.Name)
	}
}

func (q *Queue) Close() {
	close(q.ch)
	q.wg.Wait()
}
