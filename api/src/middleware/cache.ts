import { MiddlewareHandler } from 'hono';

/**
 * ETag caching middleware.
 *
 * Uses Web Crypto API (available in Cloudflare Workers) to hash responses.
 * Since the Thirukkural data is static, we can cache responses indefinitely.
 */

async function hashBody(body: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(body);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

export const etag: MiddlewareHandler = async (c, next) => {
  await next();

  // Only cache GET 200 responses
  if (c.req.method !== 'GET' || c.res.status !== 200) return;

  const body = await c.res.clone().text();
  // Hash only the `data` field — `meta.timestamp` changes per-request and would
  // make the ETag different on every call, breaking conditional GET.
  let hashInput = body;
  try {
    const parsed = JSON.parse(body);
    if (parsed.data !== undefined) {
      hashInput = JSON.stringify(parsed.data);
    }
  } catch { /* fall back to full body */ }
  const hash = await hashBody(hashInput);
  const etagValue = `"${hash}"`;

  const ifNoneMatch = c.req.header('if-none-match');
  if (ifNoneMatch === etagValue) {
    c.res = new Response(null, { status: 304, headers: { ETag: etagValue } });
    return;
  }

  c.header('ETag', etagValue);
  // Only set a default cache policy if the route hasn't already set one.
  // e.g. /api/random sets no-store, /api/kurals?q= sets a short TTL.
  if (!c.res.headers.get('Cache-Control')) {
    c.header('Cache-Control', 'public, max-age=31536000, immutable');
  }
};
