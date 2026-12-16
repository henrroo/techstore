import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { AppErrors } from '../../../shared/domain/app-error.js';
import { err, ok } from '../../../shared/domain/result.js';
import type { GetProductByIdUseCase } from '../application/get-product-by-id.use-case.js';
import type { GetProductsUseCase } from '../application/get-products.use-case.js';
import { buildProduct } from '../products.spec-helpers.js';
import { ProductsController } from './http/products.controller.js';
import type { ProductOrmEntity } from './persistence/product.orm-entity.js';
import { TypeOrmProductRepository } from './persistence/typeorm-product.repository.js';

describe('Products adapters', () => {
  describe('ProductsController', () => {
    const product = buildProduct();
    const build = (
      all = ok([product]),
      one: unknown = ok(product),
      assetsBaseUrl = '',
    ) =>
      new ProductsController(
        {
          execute: jest.fn().mockResolvedValue(all),
        } as unknown as GetProductsUseCase,
        {
          execute: jest.fn().mockResolvedValue(one),
        } as unknown as GetProductByIdUseCase,
        assetsBaseUrl,
      );

    it('GET /products returns DTOs', async () => {
      await expect(build().findAll()).resolves.toEqual([
        expect.objectContaining({ id: product.id, stock: 12 }),
      ]);
    });

    it('GET /products/:id returns a DTO', async () => {
      await expect(build().findOne(product.id)).resolves.toMatchObject({
        sku: 'TS-HP-001',
      });
    });

    it('keeps relative image paths when no assets base URL is set', async () => {
      const [dto] = await build().findAll();
      expect(dto.imageUrl).toBe('/images/products/headphones.svg');
    });

    it('resolves image paths against the assets base URL', async () => {
      const cdn = 'https://d111111abcdef8.cloudfront.net';
      const controller = build(ok([product]), ok(product), cdn);
      const [listed] = await controller.findAll();
      const one = await controller.findOne(product.id);
      expect(listed.imageUrl).toBe(`${cdn}/images/products/headphones.svg`);
      expect(one.imageUrl).toBe(`${cdn}/images/products/headphones.svg`);
      expect(product.imageUrl).toBe('/images/products/headphones.svg');
      expect(listed.images).toEqual([
        `${cdn}/images/products/headphones.svg`,
        `${cdn}/images/products/headphones-2.svg`,
      ]);
      expect(listed.category).toBe('audio');
    });

    it('GET /products/:id answers 404 when not found', async () => {
      const controller = build(ok([]), err(AppErrors.notFound('nope')));
      await expect(controller.findOne(product.id)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('TypeOrmProductRepository', () => {
    const row = {
      ...buildProduct(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as ProductOrmEntity;
    const ormRepo = {
      find: jest.fn().mockResolvedValue([row]),
      findOne: jest.fn(),
    };
    const repository = new TypeOrmProductRepository(
      ormRepo as unknown as Repository<ProductOrmEntity>,
    );

    it('maps rows to domain products without persistence fields', async () => {
      const [product] = await repository.findAll();
      expect(product).toEqual(buildProduct());
      expect(ormRepo.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
    });

    it('falls back to the cover when a row has no gallery yet', async () => {
      ormRepo.find.mockResolvedValueOnce([{ ...row, images: [] }]);
      const [product] = await repository.findAll();
      expect(product.images).toEqual([row.imageUrl]);
    });

    it('returns null when a product is missing', async () => {
      ormRepo.findOne.mockResolvedValueOnce(null);
      await expect(repository.findById('x')).resolves.toBeNull();
    });

    it('returns the product by id', async () => {
      ormRepo.findOne.mockResolvedValueOnce(row);
      await expect(repository.findById(row.id)).resolves.toEqual(
        buildProduct(),
      );
    });
  });
});
