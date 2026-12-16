import { ApiProperty } from '@nestjs/swagger';
import type { Product } from '../../../domain/product.js';

export class ProductResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'TS-HP-001' })
  sku: string;

  @ApiProperty({ example: 'Aurora ANC Headphones' })
  name: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ example: 34990000, description: 'Price in COP cents' })
  priceInCents: number;

  @ApiProperty({ example: 'COP' })
  currency: string;

  @ApiProperty({ example: 12, description: 'Units available' })
  stock: number;

  @ApiProperty()
  imageUrl: string;

  static from(product: Product): ProductResponseDto {
    return Object.assign(new ProductResponseDto(), product);
  }
}
