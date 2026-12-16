import type { ProductRepositoryPort } from '../domain/product.repository.port.js';
import { isInStock } from '../domain/product.js';
import { buildProduct } from '../products.spec-helpers.js';
import { GetProductByIdUseCase } from './get-product-by-id.use-case.js';
import { GetProductsUseCase } from './get-products.use-case.js';

const repoMock = (
  overrides: Partial<ProductRepositoryPort> = {},
): ProductRepositoryPort => ({
  findAll: jest.fn().mockResolvedValue([buildProduct()]),
  findById: jest.fn().mockResolvedValue(buildProduct()),
  ...overrides,
});

describe('Product use cases', () => {
  describe('GetProductsUseCase', () => {
    it('returns the catalog on the success track', async () => {
      const result = await new GetProductsUseCase(repoMock()).execute();
      expect(result.unwrapOr([])).toHaveLength(1);
    });

    it('returns an UNEXPECTED error when the repository fails', async () => {
      const repo = repoMock({
        findAll: jest.fn().mockRejectedValue(new Error('db')),
      });
      const result = await new GetProductsUseCase(repo).execute();
      expect(result.match({ ok: () => null, err: (e) => e.type })).toBe(
        'UNEXPECTED',
      );
    });
  });

  describe('GetProductByIdUseCase', () => {
    it('returns the product when it exists', async () => {
      const result = await new GetProductByIdUseCase(repoMock()).execute('id');
      expect(result.isOk()).toBe(true);
    });

    it('returns NOT_FOUND when it does not exist', async () => {
      const repo = repoMock({ findById: jest.fn().mockResolvedValue(null) });
      const result = await new GetProductByIdUseCase(repo).execute('missing');
      expect(result.match({ ok: () => null, err: (e) => e.type })).toBe(
        'NOT_FOUND',
      );
    });

    it('returns UNEXPECTED when the repository fails', async () => {
      const repo = repoMock({
        findById: jest.fn().mockRejectedValue(new Error('db')),
      });
      const result = await new GetProductByIdUseCase(repo).execute('id');
      expect(result.match({ ok: () => null, err: (e) => e.type })).toBe(
        'UNEXPECTED',
      );
    });
  });

  describe('isInStock', () => {
    it('checks the available units', () => {
      expect(isInStock(buildProduct({ stock: 2 }), 2)).toBe(true);
      expect(isInStock(buildProduct({ stock: 1 }), 2)).toBe(false);
      expect(isInStock(buildProduct({ stock: 5 }), 0)).toBe(false);
      expect(isInStock(buildProduct({ stock: 0 }))).toBe(false);
    });
  });
});
