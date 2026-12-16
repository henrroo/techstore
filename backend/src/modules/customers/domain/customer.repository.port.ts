import type { Customer, CustomerData } from './customer.js';

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');

export interface CustomerRepositoryPort {
  /** Creates the customer or refreshes its contact data when the email already exists. */
  upsertByEmail(data: CustomerData): Promise<Customer>;
  findById(id: string): Promise<Customer | null>;
}
