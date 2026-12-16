import 'reflect-metadata';
import { validateEnv } from './env.validation.js';

const baseEnv = {
  DB_HOST: 'localhost',
  DB_USER: 'u',
  DB_PASSWORD: 'p',
  DB_NAME: 'db',
  BASE_FEE_IN_CENTS: '300000',
  DELIVERY_FEE_IN_CENTS: '1000000',
  PAYMENT_API_URL: 'https://gateway.example/v1',
  PAYMENT_PUBLIC_KEY: 'pub',
  PAYMENT_PRIVATE_KEY: 'prv',
  PAYMENT_INTEGRITY_KEY: 'int',
  PAYMENT_EVENTS_KEY: 'evt',
};

describe('validateEnv - ASSETS_BASE_URL', () => {
  it('defaults to an empty string (relative image paths)', () => {
    expect(validateEnv(baseEnv).ASSETS_BASE_URL).toBe('');
  });

  it('accepts an empty value', () => {
    expect(
      validateEnv({ ...baseEnv, ASSETS_BASE_URL: '' }).ASSETS_BASE_URL,
    ).toBe('');
  });

  it('accepts an https CDN URL', () => {
    const url = 'https://d111111abcdef8.cloudfront.net';
    expect(
      validateEnv({ ...baseEnv, ASSETS_BASE_URL: url }).ASSETS_BASE_URL,
    ).toBe(url);
  });

  it.each(['d111111abcdef8.cloudfront.net', 'ftp://cdn.example', 'not a url'])(
    'rejects %s',
    (value) => {
      expect(() => validateEnv({ ...baseEnv, ASSETS_BASE_URL: value })).toThrow(
        /ASSETS_BASE_URL/,
      );
    },
  );
});

describe('validateEnv - deployment settings', () => {
  it('defaults to no trusted proxies and no migrations at boot', () => {
    expect(validateEnv(baseEnv)).toMatchObject({
      TRUST_PROXY: 0,
      DB_MIGRATIONS_RUN: 'false',
    });
  });

  it('accepts proxy hops, migrations at boot and a CA path', () => {
    expect(
      validateEnv({
        ...baseEnv,
        TRUST_PROXY: '2',
        DB_MIGRATIONS_RUN: 'true',
        DB_SSL_CA: '/ca.pem',
      }),
    ).toMatchObject({
      TRUST_PROXY: 2,
      DB_MIGRATIONS_RUN: 'true',
      DB_SSL_CA: '/ca.pem',
    });
  });

  it('rejects a negative proxy count', () => {
    expect(() => validateEnv({ ...baseEnv, TRUST_PROXY: '-1' })).toThrow(
      /TRUST_PROXY/,
    );
  });
});
