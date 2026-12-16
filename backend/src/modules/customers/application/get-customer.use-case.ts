import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Customer } from '../domain/customer.js';
import {
  CUSTOMER_REPOSITORY,
  type CustomerRepositoryPort,
} from '../domain/customer.repository.port.js';

@Injectable()
export class GetCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepositoryPort,
  ) {}

  async execute(id: string): Promise<Result<Customer, AppError>> {
    const found = await fromPromise(this.customers.findById(id), (cause) =>
      AppErrors.unexpected('Could not load customer', cause),
    );
    return found.andThen((customer) =>
      customer
        ? ok(customer)
        : err(AppErrors.notFound(`Customer ${id} not found`)),
    );
  }
}
