import type { ApiError, ApiSuccess } from './types';

/**
 * `Response.json()` returns `unknown`, so every property access on the parsed
 * body is a type error under `--noEmit`. These helpers name the envelope once
 * instead of asserting at each of the fifteen call sites.
 *
 * `data` is intentionally loose: the tests exist to assert its shape at
 * runtime, so pinning it statically here would only restate the assertions.
 */
export async function okJson<T = any>(res: Response): Promise<ApiSuccess<T>> {
  return (await res.json()) as ApiSuccess<T>;
}

export async function errJson(res: Response): Promise<ApiError> {
  return (await res.json()) as ApiError;
}
