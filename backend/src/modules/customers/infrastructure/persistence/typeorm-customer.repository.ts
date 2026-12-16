import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { Customer, CustomerData } from '../../domain/customer.js';
import type { CustomerRepositoryPort } from '../../domain/customer.repository.port.js';
import { CustomerOrmEntity } from './customer.orm-entity.js';

const toDomainCustomer = (row: CustomerOrmEntity): Customer => ({
  id: row.id,
  email: row.email,
  fullName: row.fullName,
  phoneNumber: row.phoneNumber,
});

@Injectable()
export class TypeOrmCustomerRepository implements CustomerRepositoryPort {
  constructor(
    @InjectRepository(CustomerOrmEntity)
    private readonly repo: Repository<CustomerOrmEntity>,
  ) {}

  /** INSERT ... ON CONFLICT (email) DO UPDATE: race-free under concurrent checkouts. */
  async upsertByEmail(data: CustomerData): Promise<Customer> {
    await this.repo
      .createQueryBuilder()
      .insert()
      .into(CustomerOrmEntity)
      .values(data)
      .orUpdate(['full_name', 'phone_number', 'updated_at'], ['email'])
      .execute();
    return toDomainCustomer(
      await this.repo.findOneOrFail({ where: { email: data.email } }),
    );
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toDomainCustomer(row) : null;
  }
}
