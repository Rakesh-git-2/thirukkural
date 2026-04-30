import { MiddlewareHandler } from 'hono';
import type { Env } from '../types.ts';
import { err } from '../utils/response.ts';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export const rateLimit: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const limitPerMinute = parseInt(c.env.RATE_LIMIT_PER_MINUTE ?? '100', 10);
  const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const kvKey = `rate:${ip}`;

  let entry = await c.env.RATE_LIMIT_KV.get<RateLimitEntry>(kvKey, 'json');

  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
  } else {
    entry.count++;
  }

  // expirationTtl must be at least 60s; remaining window rounded up
  const ttl = Math.max(60, Math.ceil((entry.resetAt - now) / 1000));
  await c.env.RATE_LIMIT_KV.put(kvKey, JSON.stringify(entry), { expirationTtl: ttl });

  c.header('X-RateLimit-Limit', String(limitPerMinute));
  c.header('X-RateLimit-Remaining', String(Math.max(0, limitPerMinute - entry.count)));
  c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

  if (entry.count > limitPerMinute) {
    c.header('Retry-After', '60');
    return err(c, 429, 'Rate limit exceeded. Max 100 requests per minute.');
  }

  await next();
};
