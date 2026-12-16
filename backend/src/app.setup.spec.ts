import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { API_PREFIX, configureApp } from './app.setup.js';

describe('configureApp', () => {
  const fakeApp = (corsOrigin?: string, trustProxy?: number) => {
    const express = { set: jest.fn() };
    const env: Record<string, unknown> = {
      CORS_ORIGIN: corsOrigin,
      TRUST_PROXY: trustProxy,
    };
    const app = {
      express,
      get: jest.fn(() => ({ get: jest.fn((key: string) => env[key]) })),
      getHttpAdapter: jest.fn(() => ({ getInstance: () => express })),
      use: jest.fn(),
      enableCors: jest.fn(),
      setGlobalPrefix: jest.fn(),
      useGlobalPipes: jest.fn(),
      enableShutdownHooks: jest.fn(),
    };
    return app;
  };

  it('applies security middleware, CORS whitelist, prefix and validation', () => {
    const app = fakeApp('http://a.test, http://b.test');
    expect(configureApp(app as unknown as INestApplication)).toBe(app);

    expect(app.use).toHaveBeenCalledTimes(2); // helmet + rate limit
    expect(app.enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ origin: ['http://a.test', 'http://b.test'] }),
    );
    expect(app.setGlobalPrefix).toHaveBeenCalledWith(API_PREFIX);
    expect(app.useGlobalPipes.mock.calls[0][0]).toBeInstanceOf(ValidationPipe);
    expect(app.enableShutdownHooks).toHaveBeenCalled();
  });

  it('allows no cross-origin requests when CORS_ORIGIN is empty', () => {
    const app = fakeApp(undefined);
    configureApp(app as unknown as INestApplication);
    expect(app.enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ origin: [] }),
    );
  });

  it('trusts the configured number of proxy hops for client IPs', () => {
    const app = fakeApp(undefined, 2);
    configureApp(app as unknown as INestApplication);
    expect(app.express.set).toHaveBeenCalledWith('trust proxy', 2);
  });

  it('does not trust proxies by default', () => {
    const app = fakeApp('http://a.test');
    configureApp(app as unknown as INestApplication);
    expect(app.express.set).not.toHaveBeenCalled();
  });
});
