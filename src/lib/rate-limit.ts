import { AppError } from "./http";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Pluggable rate limiter contract.
 * Swap InMemorySlidingWindowRateLimiter for an Upstash/Redis-backed
 * implementation when running across multiple server instances.
 */
export interface RateLimiter {
  check(key: string): RateLimitResult | Promise<RateLimitResult>;
}

export class InMemorySlidingWindowRateLimiter implements RateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: { windowMs: number; maxRequests: number }) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const windowStart = now - this.windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter(
      (ts) => ts > windowStart,
    );

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0] ?? now;
      this.buckets.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        resetAt: oldest + this.windowMs,
      };
    }

    timestamps.push(now);
    this.buckets.set(key, timestamps);
    this.pruneStaleBuckets(windowStart);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      resetAt: timestamps[0] + this.windowMs,
    };
  }

  private pruneStaleBuckets(windowStart: number): void {
    if (this.buckets.size < 500) {
      return;
    }
    for (const [bucketKey, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        this.buckets.delete(bucketKey);
      } else {
        this.buckets.set(bucketKey, active);
      }
    }
  }
}

export const createDocumentRateLimiter =
  new InMemorySlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
  });

export const importDocumentRateLimiter =
  new InMemorySlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
  });

export const shareInviteRateLimiter =
  new InMemorySlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 40,
  });

export const realtimeSyncRateLimiter =
  new InMemorySlidingWindowRateLimiter({
    windowMs: 10_000,
    maxRequests: 240,
  });

/**
 * Enforces a rate limiter for a caller key, throwing a 429 AppError if exceeded.
 */
export async function enforceRateLimit(
  limiter: RateLimiter,
  key: string,
): Promise<RateLimitResult> {
  const result = await limiter.check(key);
  if (!result.allowed) {
    throw new AppError(
      "Too many requests. Please wait a moment before trying again.",
      429,
      "RATE_LIMITED",
    );
  }
  return result;
}
