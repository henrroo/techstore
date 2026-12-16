import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { GetCustomerUseCase } from './customers/application/get-customer.use-case.js';
import { CustomersController } from './customers/infrastructure/http/customers.controller.js';
import type { CustomerOrmEntity } from './customers/infrastructure/persistence/customer.orm-entity.js';
import { TypeOrmCustomerRepository } from './customers/infrastructure/persistence/typeorm-customer.repository.js';
import { GetDeliveryUseCase } from './deliveries/application/get-delivery.use-case.js';
import { DeliveriesController } from './deliveries/infrastructure/http/deliveries.controller.js';
import type { DeliveryOrmEntity } from './deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { TypeOrmDeliveryRepository } from './deliveries/infrastructure/persistence/typeorm-delivery.repository.js';
import {
  buildCustomer,
  buildDelivery,
  errorType,
  mockCustomerRepo,
  mockDeliveryRepo,
} from './transactions/transactions.spec-helpers.js';

describe('Customers', () => {
  it('returns customers with masked contact data', async () => {
    const controller = new CustomersController(
      new GetCustomerUseCase(mockCustomerRepo()),
    );
    await expect(controller.findOne('c-1')).resolves.toEqual({
      id: 'c-1',
      email: 'p***@mail.com',
      fullName: 'Pedro Perez',
      phoneNumber: '*********4567',
    });
  });

  it('answers 404 for unknown customers and UNEXPECTED on failures', async () => {
    const missing = new CustomersController(
      new GetCustomerUseCase(
        mockCustomerRepo({ findById: jest.fn().mockResolvedValue(null) }),
      ),
    );
    await expect(missing.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const failing = new GetCustomerUseCase(
      mockCustomerRepo({ findById: jest.fn().mockRejectedValue(new Error()) }),
    );
    expect(errorType(await failing.execute('x'))).toBe('UNEXPECTED');
  });

  it('upserts by email in a single statement and reads it back', async () => {
    const qb: Record<string, jest.Mock> = {};
    for (const m of ['insert', 'into', 'values', 'orUpdate']) {
      qb[m] = jest.fn(() => qb);
    }
    qb.execute = jest.fn().mockResolvedValue({});
    const repo = {
      createQueryBuilder: jest.fn(() => qb),
      findOneOrFail: jest.fn().mockResolvedValue(buildCustomer()),
      findOne: jest.fn().mockResolvedValue(null),
    };
    const repository = new TypeOrmCustomerRepository(
      repo as unknown as Repository<CustomerOrmEntity>,
    );

    const data = {
      email: 'pedro@mail.com',
      fullName: 'Pedro Perez',
      phoneNumber: '+573001234567',
    };
    await expect(repository.upsertByEmail(data)).resolves.toEqual(
      buildCustomer(),
    );
    expect(qb.orUpdate).toHaveBeenCalledWith(
      ['full_name', 'phone_number', 'updated_at'],
      ['email'],
    );
    expect(repo.findOneOrFail).toHaveBeenCalledWith({
      where: { email: 'pedro@mail.com' },
    });
    await expect(repository.findById('x')).resolves.toBeNull();
    repo.findOne.mockResolvedValue(buildCustomer());
    await expect(repository.findById('c-1')).resolves.toEqual(buildCustomer());
  });
});

describe('Deliveries', () => {
  it('returns a delivery', async () => {
    const controller = new DeliveriesController(
      new GetDeliveryUseCase(mockDeliveryRepo()),
    );
    await expect(controller.findOne('d-1')).resolves.toMatchObject({
      id: 'd-1',
      city: 'Medellín',
      status: 'PENDING',
    });
  });

  it('answers 404 for unknown deliveries and UNEXPECTED on failures', async () => {
    const missing = new DeliveriesController(
      new GetDeliveryUseCase(
        mockDeliveryRepo({ findById: jest.fn().mockResolvedValue(null) }),
      ),
    );
    await expect(missing.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const failing = new GetDeliveryUseCase(
      mockDeliveryRepo({ findById: jest.fn().mockRejectedValue(new Error()) }),
    );
    expect(errorType(await failing.execute('x'))).toBe('UNEXPECTED');
  });

  it('maps rows by id and by transaction', async () => {
    const delivery = buildDelivery();
    const repo = { findOne: jest.fn().mockResolvedValue(delivery) };
    const repository = new TypeOrmDeliveryRepository(
      repo as unknown as Repository<DeliveryOrmEntity>,
    );
    await expect(repository.findById('d-1')).resolves.toEqual(delivery);
    await expect(repository.findByTransactionId('t')).resolves.toEqual(
      delivery,
    );
    expect(repo.findOne).toHaveBeenLastCalledWith({
      where: { transactionId: 't' },
    });
    repo.findOne.mockResolvedValue(null);
    await expect(repository.findById('x')).resolves.toBeNull();
    await expect(repository.findByTransactionId('x')).resolves.toBeNull();
  });
});
