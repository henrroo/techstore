import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Product } from '../domain/product.js';
import {
  PRODUCT_REPOSITORY,
  type ProductRepositoryPort,
} from '../domain/product.repository.port.js';

@Injectable()
export class GetProductByIdUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly products: ProductRepositoryPort,
  ) {}

  async execute(id: string): Promise<Result<Product, AppError>> {
    const found = await fromPromise(this.products.findById(id), (cause) =>
      AppErrors.unexpected('Could not load product', cause),
    );
    return found.andThen((product) =>
      product
        ? ok(product)
        : err(AppErrors.notFound(`Product ${id} not found`)),
    );
  }
}
