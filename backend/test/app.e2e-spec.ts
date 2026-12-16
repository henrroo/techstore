import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

/** Requires PostgreSQL running (`docker compose up -d`) and backend/.env. */
describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health', () =>
    request(app.getHttpServer()).get('/api/v1/health').expect(200));

  it('GET /api/v1/products returns the seeded catalog', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/products')
      .expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty('stock');
  });

  it('GET /api/v1/products/:id rejects malformed ids', () =>
    request(app.getHttpServer())
      .get('/api/v1/products/not-a-uuid')
      .expect(400));
});
