import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { buildTypeOrmOptions } from './typeorm.options.js';
import { ProductSeeder } from './seeds/product.seeder.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildTypeOrmOptions((key) => config.get(key)),
        autoLoadEntities: true,
      }),
    }),
    TypeOrmModule.forFeature([ProductOrmEntity]),
  ],
  providers: [ProductSeeder],
})
export class DatabaseModule {}
