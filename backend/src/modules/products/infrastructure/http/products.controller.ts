import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ASSETS_BASE_URL } from '../../../../shared/infrastructure/http/asset-url.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { GetProductByIdUseCase } from '../../application/get-product-by-id.use-case.js';
import type { Product } from '../../domain/product.js';
import { GetProductsUseCase } from '../../application/get-products.use-case.js';
import { ProductResponseDto } from './dto/product.response.dto.js';

/**
 * Driving adapter: exposes product use cases over HTTP. No business logic here.
 * Image paths are stored relative and resolved against the CDN base URL in the response.
 */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly getProducts: GetProductsUseCase,
    private readonly getProductById: GetProductByIdUseCase,
    @Inject(ASSETS_BASE_URL) private readonly assetsBaseUrl: string,
  ) {}

  private toDto = (product: Product): ProductResponseDto =>
    ProductResponseDto.from(product, this.assetsBaseUrl);

  @Get()
  @ApiOkResponse({ type: ProductResponseDto, isArray: true })
  async findAll(): Promise<ProductResponseDto[]> {
    const result = await this.getProducts.execute();
    return unwrapOrThrow(result.map((products) => products.map(this.toDto)));
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ description: 'Product not found' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ProductResponseDto> {
    const result = await this.getProductById.execute(id);
    return unwrapOrThrow(result.map(this.toDto));
  }
}
