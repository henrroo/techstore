import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CustomerOrmEntity } from '../../../customers/infrastructure/persistence/customer.orm-entity.js';
import { ProductOrmEntity } from '../../../products/infrastructure/persistence/product.orm-entity.js';
import type { TransactionStatus } from '../../domain/transaction.js';

@Entity({ name: 'transactions' })
@Check('"quantity" > 0')
@Check(
  '"total_amount_in_cents" = "product_amount_in_cents" + "base_fee_in_cents" + "delivery_fee_in_cents"',
)
export class TransactionOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  reference: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => ProductOrmEntity)
  @JoinColumn({ name: 'product_id' })
  product?: ProductOrmEntity;

  @Index()
  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => CustomerOrmEntity)
  @JoinColumn({ name: 'customer_id' })
  customer?: CustomerOrmEntity;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ name: 'unit_price_in_cents', type: 'integer' })
  unitPriceInCents: number;

  @Column({ name: 'product_amount_in_cents', type: 'integer' })
  productAmountInCents: number;

  @Column({ name: 'base_fee_in_cents', type: 'integer' })
  baseFeeInCents: number;

  @Column({ name: 'delivery_fee_in_cents', type: 'integer' })
  deliveryFeeInCents: number;

  @Column({ name: 'total_amount_in_cents', type: 'integer' })
  totalAmountInCents: number;

  @Column({ type: 'char', length: 3 })
  currency: string;

  @Index()
  @Column({ type: 'varchar', length: 10, default: 'PENDING' })
  status: TransactionStatus;

  @Column({
    name: 'status_message',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  statusMessage: string | null;

  @Column({
    name: 'gateway_transaction_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  gatewayTransactionId: string | null;

  @Column({
    name: 'payment_method_type',
    type: 'varchar',
    length: 30,
    nullable: true,
  })
  paymentMethodType: string | null;

  @Column({ name: 'card_brand', type: 'varchar', length: 20, nullable: true })
  cardBrand: string | null;

  @Column({ name: 'card_last_four', type: 'char', length: 4, nullable: true })
  cardLastFour: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'finalized_at', type: 'timestamptz', nullable: true })
  finalizedAt: Date | null;
}
