import { MiddlewareHandler } from 'hono';

/**
 * Security headers middleware.
 * Sets standard defensive headers on every response.
 */
export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'interest-cohort=()');
  c.header('X-DNS-Prefetch-Control', 'off');
};
