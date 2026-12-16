import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import { fromPromise, type Result } from '../../../shared/domain/result.js';
import type { Product } from '../domain/product.js';
import {
  PRODUCT_REPOSITORY,
  type ProductRepositoryPort,
} from '../domain/product.repository.port.js';

@Injectable()
export class GetProductsUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly products: ProductRepositoryPort,
  ) {}

  execute(): Promise<Result<Product[], AppError>> {
    return fromPromise(this.products.findAll(), (cause) =>
      AppErrors.unexpected('Could not load products', cause),
    );
  }
}
