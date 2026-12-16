import { ApiProperty } from '@nestjs/swagger';
import { resolveAssetUrl } from '../../../../../shared/infrastructure/http/asset-url.js';
import {
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
} from '../../../domain/product.js';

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
      'https://d111111abcdef8.cloudfront.net/images/catalog/headphones-1.webp',
    description:
      'Absolute CDN URL when ASSETS_BASE_URL is set, otherwise a path relative to the web app',
  })
  imageUrl: string;

  @ApiProperty({
    type: [String],
    description:
      'Gallery, cover first. Each file also exists at 640px wide with a "-640" suffix before the extension.',
  })
  images: string[];

  @ApiProperty({ enum: PRODUCT_CATEGORIES, example: 'audio' })
  category: ProductCategory;

  @ApiProperty({ type: [String], example: ['40h battery', 'Adaptive ANC'] })
  highlights: string[];

  static from(product: Product, assetsBaseUrl?: string): ProductResponseDto {
    return Object.assign(new ProductResponseDto(), product, {
      imageUrl: resolveAssetUrl(product.imageUrl, assetsBaseUrl),
      images: product.images.map((path) =>
        resolveAssetUrl(path, assetsBaseUrl),
      ),
      highlights: [...product.highlights],
    });
  }
}
