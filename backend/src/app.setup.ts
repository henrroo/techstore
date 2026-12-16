import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

export const API_PREFIX = 'api/v1';

/**
 * HTTP hardening shared by the real server and the e2e tests:
 * security headers (OWASP), strict CORS, rate limiting and input whitelisting.
 */
export function configureApp(app: INestApplication): INestApplication {
  const config = app.get(ConfigService);

  // Behind CloudFront + a load balancer, the client IP is N hops back in X-Forwarded-For.
  // Without this every request would share the proxy's IP (and one rate-limit bucket).
  const trustProxy = Number(config.get('TRUST_PROXY') ?? 0);
  if (trustProxy > 0) {
    (
      app.getHttpAdapter().getInstance() as {
        set: (k: string, v: number) => void;
      }
    ).set('trust proxy', trustProxy);
  }

  app.use(helmet());
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 100,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );
  app.enableCors({
    origin: (config.get<string>('CORS_ORIGIN') ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    methods: ['GET', 'POST', 'PATCH'],
  });
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
  return app;
}
