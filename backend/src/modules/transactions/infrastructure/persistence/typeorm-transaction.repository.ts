import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { DeliveryStatus } from '../../../deliveries/domain/delivery.js';
import { DeliveryOrmEntity } from '../../../deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type { PaymentDetails, Transaction } from '../../domain/transaction.js';
import type {
  FinalizeCommand,
  FinalizeOutcome,
  NewTransaction,
  TransactionRepositoryPort,
} from '../../domain/transaction.repository.port.js';
import { TransactionOrmEntity } from './transaction.orm-entity.js';

export const toDomainTransaction = (
  row: TransactionOrmEntity,
): Transaction => ({
  id: row.id,
  reference: row.reference,
  productId: row.productId,
  customerId: row.customerId,
  quantity: row.quantity,
  unitPriceInCents: row.unitPriceInCents,
  productAmountInCents: row.productAmountInCents,
  baseFeeInCents: row.baseFeeInCents,
  deliveryFeeInCents: row.deliveryFeeInCents,
  totalAmountInCents: row.totalAmountInCents,
  currency: row.currency,
  status: row.status,
  statusMessage: row.statusMessage,
  gatewayTransactionId: row.gatewayTransactionId,
  paymentMethodType: row.paymentMethodType,
  cardBrand: row.cardBrand,
  cardLastFour: row.cardLastFour,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  finalizedAt: row.finalizedAt,
});

const paymentColumns = (payment: PaymentDetails | null) =>
  payment
    ? {
        gatewayTransactionId: payment.gatewayTransactionId,
        paymentMethodType: payment.paymentMethodType,
        cardBrand: payment.cardBrand,
        cardLastFour: payment.cardLastFour,
      }
    : {};

@Injectable()
export class TypeOrmTransactionRepository implements TransactionRepositoryPort {
  constructor(
    @InjectRepository(TransactionOrmEntity)
    private readonly repo: Repository<TransactionOrmEntity>,
  ) {}

  create(data: NewTransaction): Promise<Transaction> {
    return this.repo.manager.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(TransactionOrmEntity, {
          reference: data.reference,
          productId: data.productId,
          customerId: data.customerId,
          quantity: data.quantity,
          currency: data.currency,
          status: 'PENDING',
          ...data.amounts,
        }),
      );
      await manager.insert(DeliveryOrmEntity, {
        ...data.delivery,
        transactionId: saved.id,
        customerId: data.customerId,
        productId: data.productId,
        quantity: data.quantity,
        status: 'PENDING',
      });
      return toDomainTransaction(saved);
    });
  }

  async findById(id: string): Promise<Transaction | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toDomainTransaction(row) : null;
  }

  async findByReference(reference: string): Promise<Transaction | null> {
    const row = await this.repo.findOne({ where: { reference } });
    return row ? toDomainTransaction(row) : null;
  }

  async attachPayment(
    id: string,
    payment: PaymentDetails,
  ): Promise<Transaction> {
    await this.repo
      .createQueryBuilder()
      .update(TransactionOrmEntity)
      .set(paymentColumns(payment))
      .where('id = :id AND status = :pending', { id, pending: 'PENDING' })
      .execute();
    return toDomainTransaction(
      await this.repo.findOneOrFail({ where: { id } }),
    );
  }

  finalize(command: FinalizeCommand): Promise<FinalizeOutcome> {
    return this.repo.manager.transaction(async (manager) => {
      // Conditional update = optimistic lock: only one caller wins PENDING -> final.
      const updated = await manager
        .createQueryBuilder()
        .update(TransactionOrmEntity)
        .set({
          status: command.status,
          statusMessage: command.statusMessage,
          finalizedAt: () => 'now()',
          ...paymentColumns(command.payment),
        })
        .where('id = :id AND status = :pending', {
          id: command.transactionId,
          pending: 'PENDING',
        })
        .execute();
      if (!updated.affected) return 'ALREADY_FINAL';

      const deliveryStatus: DeliveryStatus =
        command.status === 'APPROVED'
          ? await this.takeStock(manager, command.transactionId)
          : 'CANCELLED';

      await manager.update(
        DeliveryOrmEntity,
        { transactionId: command.transactionId },
        { status: deliveryStatus },
      );
      return 'APPLIED';
    });
  }

  /** Decrements stock only if enough units remain; never goes negative. */
  private async takeStock(
    manager: EntityManager,
    transactionId: string,
  ): Promise<DeliveryStatus> {
    const tx = await manager.findOneOrFail(TransactionOrmEntity, {
      where: { id: transactionId },
    });
    const decremented = await manager
      .createQueryBuilder()
      .update(ProductOrmEntity)
      .set({ stock: () => 'stock - :quantity' })
      .where('id = :productId AND stock >= :quantity')
      .setParameters({ productId: tx.productId, quantity: tx.quantity })
      .execute();
    return decremented.affected ? 'ASSIGNED' : 'BACKORDER';
  }
}
