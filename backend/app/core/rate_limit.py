import time
from collections import defaultdict, deque
from threading import Lock
from fastapi import Request, status

from app.core.responses import AppException


class InMemoryRateLimiter:
    def __init__(self, max_requests: int = 20, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                raise AppException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    message="Too many requests. Please wait a moment and try again.",
                    code="RATE_LIMIT_EXCEEDED",
                )
            bucket.append(now)


public_form_limiter = InMemoryRateLimiter(max_requests=15, window_seconds=60)
visit_limiter = InMemoryRateLimiter(max_requests=40, window_seconds=60)
auth_limiter = InMemoryRateLimiter(max_requests=25, window_seconds=60)


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"
