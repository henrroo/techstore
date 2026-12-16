import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { ProductCategory } from '../../domain/product.js';

@Entity({ name: 'products' })
@Check('"stock" >= 0')
@Check('"price_in_cents" > 0')
export class ProductOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  sku: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'price_in_cents', type: 'integer' })
  priceInCents: number;

  @Column({ type: 'char', length: 3, default: 'COP' })
  currency: string;

  @Column({ type: 'integer', default: 0 })
  stock: number;

  @Column({ name: 'image_url', type: 'varchar', length: 500 })
  imageUrl: string;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  images: string[];

  @Column({ type: 'varchar', length: 30, default: 'accessories' })
  category: ProductCategory;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  highlights: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
