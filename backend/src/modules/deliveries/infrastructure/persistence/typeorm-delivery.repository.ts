import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { Delivery } from '../../domain/delivery.js';
import type { DeliveryRepositoryPort } from '../../domain/delivery.repository.port.js';
import { DeliveryOrmEntity } from './delivery.orm-entity.js';

export const toDomainDelivery = (row: DeliveryOrmEntity): Delivery => ({
  id: row.id,
  transactionId: row.transactionId,
  customerId: row.customerId,
  productId: row.productId,
  quantity: row.quantity,
  status: row.status,
  recipientName: row.recipientName,
  phoneNumber: row.phoneNumber,
  addressLine1: row.addressLine1,
  addressLine2: row.addressLine2,
  city: row.city,
  region: row.region,
  postalCode: row.postalCode,
  country: row.country,
});

@Injectable()
export class TypeOrmDeliveryRepository implements DeliveryRepositoryPort {
  constructor(
    @InjectRepository(DeliveryOrmEntity)
    private readonly repo: Repository<DeliveryOrmEntity>,
  ) {}

  async findById(id: string): Promise<Delivery | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toDomainDelivery(row) : null;
  }

  async findByTransactionId(transactionId: string): Promise<Delivery | null> {
    const row = await this.repo.findOne({ where: { transactionId } });
    return row ? toDomainDelivery(row) : null;
  }
}
