import {
  buildSslOptions,
  buildTypeOrmOptions,
  MIGRATIONS,
} from './typeorm.options.js';

const reader =
  (env: Record<string, string | number | undefined>) => (key: string) =>
    env[key];

const db = {
  DB_HOST: 'db.internal',
  DB_PORT: 5432,
  DB_USER: 'app',
  DB_PASSWORD: 'secret',
  DB_NAME: 'techstore',
};

describe('buildSslOptions', () => {
  it('disables TLS outside production', () => {
    expect(buildSslOptions(reader({ NODE_ENV: 'development' }))).toBe(false);
  });

  it('verifies the server certificate with the configured CA in production', () => {
    const readFile = jest.fn(() => 'PEM');
    expect(
      buildSslOptions(
        reader({ NODE_ENV: 'production', DB_SSL_CA: '/ca.pem' }),
        readFile,
      ),
    ).toEqual({ ca: 'PEM', rejectUnauthorized: true });
    expect(readFile).toHaveBeenCalledWith('/ca.pem');
  });

  it('encrypts without verification in production when no CA is set', () => {
    expect(buildSslOptions(reader({ NODE_ENV: 'production' }))).toEqual({
      rejectUnauthorized: false,
    });
  });
});

describe('buildTypeOrmOptions', () => {
  it('builds local development settings', () => {
    expect(
      buildTypeOrmOptions(reader({ ...db, DB_SYNCHRONIZE: 'true' })),
    ).toMatchObject({
      type: 'postgres',
      host: 'db.internal',
      port: 5432,
      username: 'app',
      database: 'techstore',
      synchronize: true,
      migrationsRun: false,
      migrations: MIGRATIONS,
      ssl: false,
    });
  });

  it('runs migrations instead of synchronize in deployed environments', () => {
    const options = buildTypeOrmOptions(
      reader({ ...db, DB_PORT: undefined, DB_MIGRATIONS_RUN: 'true' }),
    );
    expect(options).toMatchObject({
      port: 5432,
      synchronize: false,
      migrationsRun: true,
    });
    expect(MIGRATIONS.length).toBeGreaterThan(0);
  });

  it.each(['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'])(
    'fails when %s is missing',
    (key) => {
      expect(() => buildTypeOrmOptions(reader({ ...db, [key]: '' }))).toThrow(
        key,
      );
    },
  );
});
