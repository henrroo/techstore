import { Test } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController (health)', () => {
  it('reports the service as up', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    const health = moduleRef.get(AppController).getHealth();
    expect(health.status).toBe('ok');
    expect(new Date(health.timestamp).toString()).not.toBe('Invalid Date');
  });
});
