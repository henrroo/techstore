import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetCustomerUseCase } from './application/get-customer.use-case.js';
import { CUSTOMER_REPOSITORY } from './domain/customer.repository.port.js';
import { CustomersController } from './infrastructure/http/customers.controller.js';
import { CustomerOrmEntity } from './infrastructure/persistence/customer.orm-entity.js';
import { TypeOrmCustomerRepository } from './infrastructure/persistence/typeorm-customer.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([CustomerOrmEntity])],
  controllers: [CustomersController],
  providers: [
    GetCustomerUseCase,
    { provide: CUSTOMER_REPOSITORY, useClass: TypeOrmCustomerRepository },
  ],
  exports: [CUSTOMER_REPOSITORY],
})
export class CustomersModule {}
