import { beforeEach, describe, expect, it, vi } from "vitest";
import { InMemorySlidingWindowRateLimiter, enforceRateLimit } from "../rate-limit";

describe("InMemorySlidingWindowRateLimiter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("allows requests up to the limit and blocks excess requests in the window", () => {
    const limiter = new InMemorySlidingWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 3,
    });

    expect(limiter.check("user-1", 1000).allowed).toBe(true);
    expect(limiter.check("user-1", 2000).allowed).toBe(true);
    expect(limiter.check("user-1", 3000)).toMatchObject({
      allowed: true,
      remaining: 0,
    });

    const blocked = limiter.check("user-1", 4000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // Different user key has an independent window
    expect(limiter.check("user-2", 4000).allowed).toBe(true);

    // Once the earliest request ages out of the 10s window, requests resume
    expect(limiter.check("user-1", 11_001).allowed).toBe(true);
  });

  it("throws a 429 AppError via enforceRateLimit when blocked", async () => {
    const limiter = new InMemorySlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });

    await expect(enforceRateLimit(limiter, "u1")).resolves.toMatchObject({
      allowed: true,
    });
    await expect(enforceRateLimit(limiter, "u1")).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
    });
  });
});
