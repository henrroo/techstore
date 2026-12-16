import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { ProductOrmEntity } from '../../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEEDS } from './products.seed-data.js';

/** Catalog columns refreshed on every boot; `stock` is deliberately absent. */
export const CATALOG_COLUMNS = [
  'name',
  'description',
  'price_in_cents',
  'currency',
  'image_url',
  'images',
  'category',
  'highlights',
];

/**
 * Seeds the dummy catalog on startup. Idempotent upsert by SKU: new products
 * are inserted with their initial stock, existing ones get their catalog
 * details (copy, price, images) refreshed while their stock is left alone.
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
      .values(
        PRODUCT_SEEDS.map((p) => ({
          ...p,
          images: [...p.images],
          highlights: [...p.highlights],
        })),
      )
      .orUpdate(CATALOG_COLUMNS, ['sku']) // ON CONFLICT (sku) DO UPDATE, stock untouched
      .execute();
    const synced = result.identifiers.filter(Boolean).length;
    this.logger.log(`Catalog synced: ${synced} product(s)`);
    return synced;
  }
}
