import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetDeliveryUseCase } from './application/get-delivery.use-case.js';
import { DELIVERY_REPOSITORY } from './domain/delivery.repository.port.js';
import { DeliveriesController } from './infrastructure/http/deliveries.controller.js';
import { DeliveryOrmEntity } from './infrastructure/persistence/delivery.orm-entity.js';
import { TypeOrmDeliveryRepository } from './infrastructure/persistence/typeorm-delivery.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([DeliveryOrmEntity])],
  controllers: [DeliveriesController],
  providers: [
    GetDeliveryUseCase,
    { provide: DELIVERY_REPOSITORY, useClass: TypeOrmDeliveryRepository },
  ],
  exports: [DELIVERY_REPOSITORY],
})
export class DeliveriesModule {}
