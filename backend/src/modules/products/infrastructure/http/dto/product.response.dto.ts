import { ApiProperty } from '@nestjs/swagger';
import { resolveAssetUrl } from '../../../../../shared/infrastructure/http/asset-url.js';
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

  @ApiProperty({
    example:
      'https://d111111abcdef8.cloudfront.net/images/products/headphones.svg',
    description:
      'Absolute CDN URL when ASSETS_BASE_URL is set, otherwise a path relative to the web app',
  })
  imageUrl: string;

  static from(product: Product, assetsBaseUrl?: string): ProductResponseDto {
    return Object.assign(new ProductResponseDto(), product, {
      imageUrl: resolveAssetUrl(product.imageUrl, assetsBaseUrl),
    });
  }
}
