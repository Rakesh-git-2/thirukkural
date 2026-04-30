import { Context } from 'hono';

/**
 * Standard success response wrapper.
 */
export function ok<T>(c: Context, data: T, meta?: Record<string, unknown>) {
  return c.json({
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}

/**
 * Standard error response.
 */
export function err(c: Context, status: 400 | 404 | 429 | 500, message: string) {
  const tamilMessages: Record<number, string> = {
    400: 'தவறான கோரிக்கை — Invalid request',
    404: 'கண்டுபிடிக்கவில்லை — Not found',
    429: 'மிகவும் அதிகமான கோரிக்கைகள் — Too many requests',
    500: 'உள்ளக பிழை — Internal server error',
  };
  return c.json(
    {
      error: {
        status,
        message,
        tamil_message: tamilMessages[status] ?? message,
      },
    },
    status,
  );
}
