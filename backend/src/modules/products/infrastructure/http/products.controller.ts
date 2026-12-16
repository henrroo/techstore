import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { GetProductByIdUseCase } from '../../application/get-product-by-id.use-case.js';
import { GetProductsUseCase } from '../../application/get-products.use-case.js';
import { ProductResponseDto } from './dto/product.response.dto.js';

/** Driving adapter: exposes product use cases over HTTP. No business logic here. */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly getProducts: GetProductsUseCase,
    private readonly getProductById: GetProductByIdUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: ProductResponseDto, isArray: true })
  async findAll(): Promise<ProductResponseDto[]> {
    const result = await this.getProducts.execute();
    return unwrapOrThrow(
      result.map((products) => products.map((p) => ProductResponseDto.from(p))),
    );
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse({ description: 'Product not found' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<ProductResponseDto> {
    const result = await this.getProductById.execute(id);
    return unwrapOrThrow(result.map((p) => ProductResponseDto.from(p)));
  }
}
