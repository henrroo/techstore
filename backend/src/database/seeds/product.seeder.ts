import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { ProductOrmEntity } from '../../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEEDS } from './products.seed-data.js';

/**
 * Seeds the dummy catalog on startup. Idempotent: only inserts SKUs that are
 * missing, so existing stock levels are never overwritten.
 */
@Injectable()
export class ProductSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductSeeder.name);

  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repo: Repository<ProductOrmEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seed();
  }

  async seed(): Promise<number> {
    const result = await this.repo
      .createQueryBuilder()
      .insert()
      .values(PRODUCT_SEEDS)
      .orIgnore() // ON CONFLICT DO NOTHING (unique sku)
      .execute();
    const inserted = result.identifiers.filter(Boolean).length;
    if (inserted > 0) this.logger.log(`Seeded ${inserted} product(s)`);
    return inserted;
  }
}
