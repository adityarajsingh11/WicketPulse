import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

describe('Environment validation', () => {
  it('applies safe defaults and treats placeholder MONGODB_URI as unconfigured', () => {
    const parsed = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URI: 'your_mongodb_connection_string'
    });

    expect(parsed.port).toBe(5000);
    expect(parsed.isMongoConfigured).toBe(false);
    expect(parsed.mongodbUri).toBe('');
    expect(parsed.allowedOrigins).toStrictEqual(['http://localhost:5173']);
    expect(parsed.integrations.jwtConfigured).toBe(false);
    expect(parsed.integrations.redisConfigured).toBe(false);
    expect(parsed.integrations.geminiConfigured).toBe(false);
    expect(parsed.integrations.groqConfigured).toBe(false);
  });

  it('rejects invalid PORT values', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        PORT: '99999'
      })
    ).toThrow(/Invalid environment configuration/);
  });

  it('rejects invalid CLIENT_URL origins', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        CLIENT_URL: 'not-a-url'
      })
    ).toThrow(/Invalid CLIENT_URL origin/);
  });

  it('rejects non-MongoDB URI schemes', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'test',
        MONGODB_URI: 'postgres://localhost:5432/db'
      })
    ).toThrow(/MONGODB_URI must start with/);
  });
});
