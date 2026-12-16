import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductByIdUseCase } from './application/get-product-by-id.use-case.js';
import { GetProductsUseCase } from './application/get-products.use-case.js';
import { PRODUCT_REPOSITORY } from './domain/product.repository.port.js';
import { ProductsController } from './infrastructure/http/products.controller.js';
import { ProductOrmEntity } from './infrastructure/persistence/product.orm-entity.js';
import { TypeOrmProductRepository } from './infrastructure/persistence/typeorm-product.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOrmEntity])],
  controllers: [ProductsController],
  providers: [
    GetProductsUseCase,
    GetProductByIdUseCase,
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductsModule {}
