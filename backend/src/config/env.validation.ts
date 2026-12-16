import { plainToInstance, Type } from 'class-transformer';
import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  ValidateIf,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'production', 'test'])
  NODE_ENV = 'development';

  @Type(() => Number)
  @IsInt()
  PORT = 3000;

  @IsString()
  CORS_ORIGIN = 'http://localhost:5173';

  /** Proxy hops in front of the API (CloudFront + load balancer = 2). 0 = trust none. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  TRUST_PROXY = 0;

  @IsString()
  DB_HOST: string;

  @Type(() => Number)
  @IsInt()
  DB_PORT = 5432;

  @IsString()
  DB_USER: string;

  @IsString()
  DB_PASSWORD: string;

  @IsString()
  DB_NAME: string;

  @IsOptional()
  @IsBooleanString()
  DB_SYNCHRONIZE = 'false';

  /** Apply pending migrations at boot (deployed environments). */
  @IsOptional()
  @IsBooleanString()
  DB_MIGRATIONS_RUN = 'false';

  /** CA bundle used to verify the database TLS certificate in production. */
  @IsOptional()
  @IsString()
  DB_SSL_CA?: string;

  /** Public base URL of the static assets CDN. Empty = images stay relative to the web app. */
  @ValidateIf((env: EnvironmentVariables) => env.ASSETS_BASE_URL !== '')
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
  })
  ASSETS_BASE_URL = '';

  @Type(() => Number)
  @IsInt()
  @Min(0)
  BASE_FEE_IN_CENTS: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  DELIVERY_FEE_IN_CENTS: number;

  @IsUrl({ require_tld: false })
  PAYMENT_API_URL: string;

  @IsString()
  PAYMENT_PUBLIC_KEY: string;

  @IsString()
  PAYMENT_PRIVATE_KEY: string;

  @IsString()
  PAYMENT_INTEGRITY_KEY: string;

  @IsString()
  PAYMENT_EVENTS_KEY: string;
}

/** Fails fast at boot when the environment is incomplete or malformed. */
export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');
    throw new Error(`Invalid environment configuration -> ${details}`);
  }
  return validated;
}
