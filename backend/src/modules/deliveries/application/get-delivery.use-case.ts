import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Delivery } from '../domain/delivery.js';
import {
  DELIVERY_REPOSITORY,
  type DeliveryRepositoryPort,
} from '../domain/delivery.repository.port.js';

@Injectable()
export class GetDeliveryUseCase {
  constructor(
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepositoryPort,
  ) {}

  async execute(id: string): Promise<Result<Delivery, AppError>> {
    const found = await fromPromise(this.deliveries.findById(id), (cause) =>
      AppErrors.unexpected('Could not load delivery', cause),
    );
    return found.andThen((delivery) =>
      delivery
        ? ok(delivery)
        : err(AppErrors.notFound(`Delivery ${id} not found`)),
    );
  }
}
