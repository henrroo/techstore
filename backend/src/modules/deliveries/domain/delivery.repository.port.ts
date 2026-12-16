import type { Delivery } from './delivery.js';

export const DELIVERY_REPOSITORY = Symbol('DELIVERY_REPOSITORY');

/** Deliveries are created/updated atomically with their transaction; this port is read-only. */
export interface DeliveryRepositoryPort {
  findById(id: string): Promise<Delivery | null>;
  findByTransactionId(transactionId: string): Promise<Delivery | null>;
}
