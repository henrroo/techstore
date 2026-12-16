import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ASSETS_BASE_URL } from '../../shared/infrastructure/http/asset-url.js';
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
    // CDN base URL for product images (validated at boot); '' keeps paths relative.
    {
      provide: ASSETS_BASE_URL,
      inject: [ConfigService],
      useFactory: (config: ConfigService): string =>
        config.get<string>('ASSETS_BASE_URL') ?? '',
    },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductsModule {}
