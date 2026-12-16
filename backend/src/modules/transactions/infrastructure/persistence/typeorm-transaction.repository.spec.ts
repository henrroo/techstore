import type { Repository } from 'typeorm';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { buildTransaction, TX_ID } from '../../transactions.spec-helpers.js';
import { TransactionOrmEntity } from './transaction.orm-entity.js';
import { TypeOrmTransactionRepository } from './typeorm-transaction.repository.js';

const row = () => buildTransaction() as unknown as TransactionOrmEntity;

/** Chainable query-builder double whose execute() results are queued. */
const queryBuilder = (affected: number[]) => {
  const qb: Record<string, jest.Mock> = {};
  for (const m of ['update', 'set', 'where', 'setParameters']) {
    qb[m] = jest.fn(() => qb);
  }
  qb.execute = jest.fn(() => Promise.resolve({ affected: affected.shift() }));
  return qb;
};

const setup = (affected: number[] = [1, 1]) => {
  const qb = queryBuilder(affected);
  const manager = {
    create: jest.fn((_entity: unknown, data: object) => data),
    save: jest.fn((data: object) => Promise.resolve({ ...row(), ...data })),
    insert: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({}),
    findOneOrFail: jest.fn().mockResolvedValue(row()),
    createQueryBuilder: jest.fn(() => qb),
  };
  const repo = {
    manager: {
      transaction: jest.fn((work: (m: typeof manager) => Promise<unknown>) =>
        work(manager),
      ),
    },
    findOne: jest.fn().mockResolvedValue(row()),
    findOneOrFail: jest.fn().mockResolvedValue(row()),
    createQueryBuilder: jest.fn(() => qb),
  };
  return {
    qb,
    manager,
    repo,
    repository: new TypeOrmTransactionRepository(
      repo as unknown as Repository<TransactionOrmEntity>,
    ),
  };
};

describe('TypeOrmTransactionRepository', () => {
  it('creates the transaction and its delivery in one DB transaction', async () => {
    const { repository, repo, manager } = setup();
    const t = buildTransaction();
    const created = await repository.create({
      reference: t.reference,
      productId: t.productId,
      customerId: t.customerId,
      quantity: 1,
      currency: 'COP',
      amounts: {
        unitPriceInCents: 1,
        productAmountInCents: 1,
        baseFeeInCents: 1,
        deliveryFeeInCents: 1,
        totalAmountInCents: 3,
      },
      delivery: {
        recipientName: 'Pedro',
        phoneNumber: '1',
        addressLine1: 'a',
        addressLine2: null,
        city: 'c',
        region: 'r',
        postalCode: null,
        country: 'CO',
      },
    });

    expect(repo.manager.transaction).toHaveBeenCalledTimes(1);
    expect(manager.create).toHaveBeenCalledWith(
      TransactionOrmEntity,
      expect.objectContaining({ status: 'PENDING', totalAmountInCents: 3 }),
    );
    expect(manager.insert).toHaveBeenCalledWith(
      DeliveryOrmEntity,
      expect.objectContaining({ transactionId: TX_ID, status: 'PENDING' }),
    );
    expect(created.totalAmountInCents).toBe(3);
  });

  it('finds transactions by id and reference', async () => {
    const { repository, repo } = setup();
    expect((await repository.findById(TX_ID))?.id).toBe(TX_ID);
    expect((await repository.findByReference('r'))?.id).toBe(TX_ID);
    repo.findOne.mockResolvedValue(null);
    expect(await repository.findById('x')).toBeNull();
    expect(await repository.findByReference('x')).toBeNull();
  });

  it('attaches payment details only while PENDING', async () => {
    const { repository, qb } = setup();
    await repository.attachPayment(TX_ID, {
      gatewayTransactionId: 'gw-1',
      paymentMethodType: 'CARD',
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });
    expect(qb.set).toHaveBeenCalledWith(
      expect.objectContaining({ gatewayTransactionId: 'gw-1' }),
    );
    expect(qb.where).toHaveBeenCalledWith('id = :id AND status = :pending', {
      id: TX_ID,
      pending: 'PENDING',
    });
  });

  describe('finalize', () => {
    const approve = {
      transactionId: TX_ID,
      status: 'APPROVED' as const,
      statusMessage: null,
      payment: null,
    };

    it('takes stock and assigns the delivery on approval', async () => {
      const { repository, qb, manager } = setup([1, 1]);
      await expect(repository.finalize(approve)).resolves.toBe('APPLIED');
      expect(qb.where).toHaveBeenLastCalledWith(
        'id = :productId AND stock >= :quantity',
      );
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        { transactionId: TX_ID },
        { status: 'ASSIGNED' },
      );
    });

    it('backorders the delivery if stock ran out meanwhile', async () => {
      const { repository, manager } = setup([1, 0]);
      await repository.finalize(approve);
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        { transactionId: TX_ID },
        { status: 'BACKORDER' },
      );
    });

    it('cancels the delivery and leaves stock untouched when not approved', async () => {
      const { repository, manager, qb } = setup([1]);
      await repository.finalize({
        ...approve,
        status: 'DECLINED',
        payment: {
          gatewayTransactionId: 'gw-1',
          paymentMethodType: 'CARD',
          cardBrand: 'VISA',
          cardLastFour: '1111',
        },
      });
      expect(qb.execute).toHaveBeenCalledTimes(1);
      expect(manager.update).toHaveBeenCalledWith(
        DeliveryOrmEntity,
        { transactionId: TX_ID },
        { status: 'CANCELLED' },
      );
    });

    it('is idempotent: does nothing if already finalized', async () => {
      const { repository, manager } = setup([0]);
      await expect(repository.finalize(approve)).resolves.toBe('ALREADY_FINAL');
      expect(manager.update).not.toHaveBeenCalled();
    });
  });
});
