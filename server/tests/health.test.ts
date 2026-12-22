import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: 'your_mongodb_connection_string',
  JSON_BODY_LIMIT: '100kb'
});

const app = createApp(testEnv);

describe('Phase 1 Backend Foundation', () => {
  it('GET /api/health returns exact { status: "ok" } with HTTP 200', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ status: 'ok' });
    expect(Object.keys(res.body as Record<string, unknown>)).toStrictEqual(['status']);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/health/ready honestly reports not_ready when MongoDB is not connected', async () => {
    const res = await request(app).get('/api/health/ready');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.database.connected).toBe(false);
    expect(res.body.database.state).toBe('unconfigured');
  });

  it('returns 404 JSON error for unknown routes', async () => {
    const res = await request(app).get('/api/non-existent');

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(res.body.error).toContain('/api/non-existent');
  });

  it('allows configured CLIENT_URL CORS origin', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('denies unconfigured CORS origin with HTTP 403', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.example.com');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CORS_ORIGIN_DENIED');
  });

  it('returns HTTP 400 for malformed JSON payloads', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{ invalid json');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
  });
});
