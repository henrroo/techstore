import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { Product } from '../../domain/product.js';
import type { ProductRepositoryPort } from '../../domain/product.repository.port.js';
import { ProductOrmEntity } from './product.orm-entity.js';

export const toDomainProduct = (row: ProductOrmEntity): Product => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  description: row.description,
  priceInCents: row.priceInCents,
  currency: row.currency,
  stock: row.stock,
  imageUrl: row.imageUrl,
  images: row.images.length > 0 ? row.images : [row.imageUrl],
  category: row.category,
  highlights: row.highlights,
});

/** Driven adapter: implements the product port with TypeORM + PostgreSQL. */
@Injectable()
export class TypeOrmProductRepository implements ProductRepositoryPort {
  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repo: Repository<ProductOrmEntity>,
  ) {}

  async findAll(): Promise<Product[]> {
    const rows = await this.repo.find({ order: { name: 'ASC' } });
    return rows.map(toDomainProduct);
  }

  async findById(id: string): Promise<Product | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toDomainProduct(row) : null;
  }
}
