import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import { ok, err } from './response.ts';
import { errJson, okJson } from '../test-utils.ts';

function makeApp() {
  return new Hono();
}

describe('ok()', () => {
  it('wraps data in { data, meta }', async () => {
    const app = makeApp();
    app.get('/', (c) => ok(c, { foo: 'bar' }));
    const res = await app.request('/');
    const body = await okJson(res);
    expect(res.status).toBe(200);
    expect(body.data).toEqual({ foo: 'bar' });
    expect(body.meta).toBeDefined();
    expect(typeof body.meta.timestamp).toBe('string');
  });

  it('merges extra meta fields', async () => {
    const app = makeApp();
    app.get('/', (c) => ok(c, [], { total: 42 }));
    const res = await app.request('/');
    const body = await okJson(res);
    expect(body.meta.total).toBe(42);
    expect(body.meta.timestamp).toBeDefined();
  });
});

describe('err()', () => {
  it('returns 400 with correct Tamil message', async () => {
    const app = makeApp();
    app.get('/', (c) => err(c, 400, 'bad input'));
    const res = await app.request('/');
    expect(res.status).toBe(400);
    const body = await errJson(res);
    expect(body.error.status).toBe(400);
    expect(body.error.message).toBe('bad input');
    expect(body.error.tamil_message).toBe('தவறான கோரிக்கை — Invalid request');
  });

  it('returns 404 with correct Tamil message', async () => {
    const app = makeApp();
    app.get('/', (c) => err(c, 404, 'not found'));
    const res = await app.request('/');
    expect(res.status).toBe(404);
    const body = await errJson(res);
    expect(body.error.tamil_message).toBe('கண்டுபிடிக்கவில்லை — Not found');
  });

  it('returns 429 with correct Tamil message', async () => {
    const app = makeApp();
    app.get('/', (c) => err(c, 429, 'slow down'));
    const res = await app.request('/');
    expect(res.status).toBe(429);
    const body = await errJson(res);
    expect(body.error.tamil_message).toBe('மிகவும் அதிகமான கோரிக்கைகள் — Too many requests');
  });

  it('returns 500 with correct Tamil message', async () => {
    const app = makeApp();
    app.get('/', (c) => err(c, 500, 'oops'));
    const res = await app.request('/');
    expect(res.status).toBe(500);
    const body = await errJson(res);
    expect(body.error.tamil_message).toBe('உள்ளக பிழை — Internal server error');
  });

  it('error shape contains status, message, tamil_message', async () => {
    const app = makeApp();
    app.get('/', (c) => err(c, 404, 'missing'));
    const res = await app.request('/');
    const body = await errJson(res);
    expect(body.error).toHaveProperty('status');
    expect(body.error).toHaveProperty('message');
    expect(body.error).toHaveProperty('tamil_message');
  });
});
