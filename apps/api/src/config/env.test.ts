import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv, resetEnvCache } from './env.js';

function createBaseEnv(overrides: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://minieshop:minieshop@localhost:5432/app',
    S3_ENDPOINT: 'http://localhost:8333',
    S3_PUBLIC_ENDPOINT: 'http://localhost:8333',
    S3_ACCESS_KEY_ID: 'key',
    S3_SECRET_ACCESS_KEY: 'secret',
    S3_PUBLIC_BUCKET: 'public-bucket',
    S3_PRIVATE_BUCKET: 'private-bucket',
    ...overrides,
  };
}

describe('loadEnv (Zod 4 + stringbool + prettifyError)', () => {
  it('parses boolean env flags using z.stringbool() across common representations', () => {
    resetEnvCache();
    const env = loadEnv(
      createBaseEnv({
        COOKIE_SECURE: '1',
        TRUST_PROXY: 'yes',
        CHAOS_ENABLED: 'OFF',
      }),
    );

    assert.equal(env.COOKIE_SECURE, true);
    assert.equal(env.TRUST_PROXY, true);
    assert.equal(env.CHAOS_ENABLED, false);
  });

  it('defaults boolean env flags to false when omitted', () => {
    resetEnvCache();
    const env = loadEnv(createBaseEnv());

    assert.equal(env.COOKIE_SECURE, false);
    assert.equal(env.TRUST_PROXY, false);
    assert.equal(env.CHAOS_ENABLED, false);
  });

  it('formats invalid env configuration with z.prettifyError()', () => {
    resetEnvCache();
    assert.throws(
      () =>
        loadEnv(
          createBaseEnv({
            DATABASE_URL: 'not-a-url',
            CHAOS_ENABLED: 'maybe',
          }),
        ),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /Invalid environment configuration:/);
        assert.match(err.message, /at DATABASE_URL/);
        assert.match(err.message, /at CHAOS_ENABLED/);
        return true;
      },
    );
  });
});
