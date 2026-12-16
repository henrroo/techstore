import type { Repository } from 'typeorm';
import type { ProductOrmEntity } from '../../modules/products/infrastructure/persistence/product.orm-entity.js';
import { CATALOG_COLUMNS, ProductSeeder } from './product.seeder.js';
import { PRODUCT_CATEGORIES } from '../../modules/products/domain/product.js';
import { PRODUCT_SEEDS } from './products.seed-data.js';

describe('ProductSeeder', () => {
  const setup = (identifiers: unknown[]) => {
    const qb = {
      insert: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orUpdate: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ identifiers }),
    };
    const repo = { createQueryBuilder: jest.fn(() => qb) };
    return {
      qb,
      seeder: new ProductSeeder(
        repo as unknown as Repository<ProductOrmEntity>,
      ),
    };
  };

  it('upserts the catalog by SKU without touching stock', async () => {
    const { qb, seeder } = setup(
      PRODUCT_SEEDS.map((_, i) => ({ id: String(i) })),
    );
    await seeder.onApplicationBootstrap();
    expect(qb.values).toHaveBeenCalledWith(
      PRODUCT_SEEDS.map((p) => expect.objectContaining({ sku: p.sku })),
    );
    expect(qb.orUpdate).toHaveBeenCalledWith(CATALOG_COLUMNS, ['sku']);
    expect(CATALOG_COLUMNS).not.toContain('stock');
  });

  it('reports zero when nothing was written', async () => {
    const { seeder } = setup([undefined, undefined]);
    await expect(seeder.seed()).resolves.toBe(0);
  });

  it('ships a valid catalog', () => {
    for (const p of PRODUCT_SEEDS) {
      expect(p.priceInCents).toBeGreaterThan(0);
      expect(p.stock).toBeGreaterThanOrEqual(0);
      expect(p.images.length).toBeGreaterThanOrEqual(3);
      expect(p.images[0]).toBe(p.imageUrl);
      expect(PRODUCT_CATEGORIES).toContain(p.category);
      // 5 units (the per-order cap) plus fees must fit a 32-bit integer column.
      expect(p.priceInCents * 5 + 2_000_000).toBeLessThan(2 ** 31);
    }
    expect(new Set(PRODUCT_SEEDS.map((p) => p.sku)).size).toBe(
      PRODUCT_SEEDS.length,
    );
  });
});
