import type { Repository } from 'typeorm';
import type { ProductOrmEntity } from '../../modules/products/infrastructure/persistence/product.orm-entity.js';
import { ProductSeeder } from './product.seeder.js';
import { PRODUCT_SEEDS } from './products.seed-data.js';

describe('ProductSeeder', () => {
  const setup = (identifiers: unknown[]) => {
    const qb = {
      insert: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orIgnore: jest.fn().mockReturnThis(),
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

  it('inserts the catalog ignoring existing SKUs', async () => {
    const { qb, seeder } = setup(
      PRODUCT_SEEDS.map((_, i) => ({ id: String(i) })),
    );
    await seeder.onApplicationBootstrap();
    expect(qb.values).toHaveBeenCalledWith(PRODUCT_SEEDS);
    expect(qb.orIgnore).toHaveBeenCalled();
  });

  it('reports zero when everything was already seeded', async () => {
    const { seeder } = setup([undefined, undefined]);
    await expect(seeder.seed()).resolves.toBe(0);
  });

  it('ships a valid catalog', () => {
    for (const p of PRODUCT_SEEDS) {
      expect(p.priceInCents).toBeGreaterThan(0);
      expect(p.stock).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(PRODUCT_SEEDS.map((p) => p.sku)).size).toBe(
      PRODUCT_SEEDS.length,
    );
  });
});
