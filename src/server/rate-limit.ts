interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Counts attempts per key in memory (the site runs as one process).
 * Returns the seconds to wait, or 0 when the attempt is allowed.
 */
export function createRateLimit(limit: number, windowSeconds: number) {
  const buckets = new Map<string, Bucket>();
  return {
    hit(key: string, now = Date.now()): number {
      if (buckets.size > 5000) {
        for (const [k, b] of buckets) {
          if (b.resetAt <= now) {
            buckets.delete(k);
          }
        }
      }
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
        return 0;
      }
      bucket.count += 1;
      return bucket.count > limit
        ? Math.ceil((bucket.resetAt - now) / 1000)
        : 0;
    },
    clear: (key: string) => buckets.delete(key),
  };
}
