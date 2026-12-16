import { readFileSync } from 'node:fs';
import type { TlsOptions } from 'node:tls';
import { CustomerOrmEntity } from '../modules/customers/infrastructure/persistence/customer.orm-entity.js';
import { DeliveryOrmEntity } from '../modules/deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { TransactionOrmEntity } from '../modules/transactions/infrastructure/persistence/transaction.orm-entity.js';
import { InitialSchema1797442615312 } from './migrations/1797442615312-InitialSchema.js';
import { ProductGallery1797450000000 } from './migrations/1797450000000-ProductGallery.js';

/** Reads one setting; same shape as `ConfigService.get` so both Nest and the CLI can use it. */
export type ConfigReader = (key: string) => string | number | undefined;

export const ORM_ENTITIES = [
  ProductOrmEntity,
  CustomerOrmEntity,
  TransactionOrmEntity,
  DeliveryOrmEntity,
];

/** Versioned schema changes, applied in order (`DB_MIGRATIONS_RUN=true` runs them at boot). */
export const MIGRATIONS = [
  InitialSchema1797442615312,
  ProductGallery1797450000000,
];

/**
 * TLS to PostgreSQL. In production the server certificate is verified against `DB_SSL_CA`
 * (e.g. the Amazon RDS CA bundle); without a CA the connection is encrypted but unverified.
 */
export function buildSslOptions(
  read: ConfigReader,
  readFile: (path: string) => string = (p) => readFileSync(p, 'utf8'),
): false | TlsOptions {
  if (read('NODE_ENV') !== 'production') return false;
  const caPath = read('DB_SSL_CA');
  return caPath
    ? { ca: readFile(String(caPath)), rejectUnauthorized: true }
    : { rejectUnauthorized: false };
}

/** Connection settings shared by the Nest app and the TypeORM CLI data source. */
export function buildTypeOrmOptions(read: ConfigReader) {
  const required = (key: string): string => {
    const value = read(key);
    if (value === undefined || value === '') {
      throw new Error(`Missing database setting ${key}`);
    }
    return String(value);
  };
  return {
    type: 'postgres' as const,
    host: required('DB_HOST'),
    port: Number(read('DB_PORT') ?? 5432),
    username: required('DB_USER'),
    password: required('DB_PASSWORD'),
    database: required('DB_NAME'),
    // Only for local development; deployed environments use migrations.
    synchronize: read('DB_SYNCHRONIZE') === 'true',
    migrations: MIGRATIONS,
    migrationsRun: read('DB_MIGRATIONS_RUN') === 'true',
    ssl: buildSslOptions(read),
  };
}
