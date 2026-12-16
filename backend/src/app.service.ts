import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
  timestamp: string;
}

@Injectable()
export class AppService {
  getHealth(now: Date = new Date()): HealthStatus {
    return { status: 'ok', timestamp: now.toISOString() };
  }
}
