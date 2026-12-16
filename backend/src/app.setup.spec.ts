import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { API_PREFIX, configureApp } from './app.setup.js';

describe('configureApp', () => {
  const fakeApp = (corsOrigin?: string) => {
    const app = {
      get: jest.fn(() => ({ get: jest.fn(() => corsOrigin) })),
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
});
