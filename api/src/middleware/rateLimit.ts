import { MiddlewareHandler } from 'hono';
import { err } from '../utils/response.ts';

interface Entry {
  count: number;
  resetAt: number;
}

// In-memory store — works for a single Fly.io machine.
// CF WAF provides the outer burst-protection layer.
const store = new Map<string, Entry>();

// Prune expired entries every 5 minutes so the Map doesn't grow unbounded.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 5 * 60_000).unref();

export const rateLimit: MiddlewareHandler = async (c, next) => {
  const limit = parseInt(process.env.RATE_LIMIT_PER_MINUTE ?? '100', 10);
  // When behind Cloudflare, real IP is in cf-connecting-ip.
  // When behind Fly.io proxy only, it's in x-forwarded-for.
  const ip =
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-forwarded-for')?.split(',')[0].trim() ??
    'unknown';

  const now = Date.now();
  const windowMs = 60_000;
  const key = `rate:${ip}`;

  let entry = store.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
  } else {
    entry.count++;
  }
  store.set(key, entry);

  c.header('X-RateLimit-Limit', String(limit));
  c.header('X-RateLimit-Remaining', String(Math.max(0, limit - entry.count)));
  c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

  if (entry.count > limit) {
    c.header('Retry-After', '60');
    return err(c, 429, 'Rate limit exceeded. Max 100 requests per minute.');
  }

  await next();
};
