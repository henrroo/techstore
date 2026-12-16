import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryResponseDto } from '../../../../deliveries/infrastructure/http/dto/delivery.response.dto.js';
import type { Delivery } from '../../../../deliveries/domain/delivery.js';
import {
  TRANSACTION_STATUSES,
  type Transaction,
  type TransactionStatus,
} from '../../../domain/transaction.js';

export class AmountsDto {
  @ApiProperty({ example: 34990000 }) unitPriceInCents: number;
  @ApiProperty({ example: 34990000 }) productAmountInCents: number;
  @ApiProperty({ example: 300000 }) baseFeeInCents: number;
  @ApiProperty({ example: 1000000 }) deliveryFeeInCents: number;
  @ApiProperty({ example: 36290000 }) totalAmountInCents: number;
  @ApiProperty({ example: 'COP' }) currency: string;
}

export class PaymentInfoDto {
  @ApiPropertyOptional({ nullable: true, example: 'CARD' })
  method: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'VISA' })
  cardBrand: string | null;

  @ApiPropertyOptional({ nullable: true, example: '4242' })
  cardLastFour: string | null;
}

export class TransactionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    example: 'TS-20261216-9f2c4a1b7e3d',
    description: 'Transaction number',
  })
  reference: string;

  @ApiProperty({ enum: TRANSACTION_STATUSES })
  status: TransactionStatus;

  @ApiPropertyOptional({ nullable: true })
  statusMessage: string | null;

  @ApiProperty({ format: 'uuid' })
  productId: string;

  @ApiProperty({ format: 'uuid' })
  customerId: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ type: AmountsDto })
  amounts: AmountsDto;

  @ApiPropertyOptional({ type: PaymentInfoDto, nullable: true })
  payment: PaymentInfoDto | null;

  @ApiPropertyOptional({ type: DeliveryResponseDto, nullable: true })
  delivery?: DeliveryResponseDto | null;

  @ApiProperty()
  createdAt: string;

  @ApiPropertyOptional({ nullable: true })
  finalizedAt: string | null;

  static from(
    t: Transaction,
    delivery?: Delivery | null,
  ): TransactionResponseDto {
    return Object.assign(new TransactionResponseDto(), {
      id: t.id,
      reference: t.reference,
      status: t.status,
      statusMessage: t.statusMessage,
      productId: t.productId,
      customerId: t.customerId,
      quantity: t.quantity,
      amounts: {
        unitPriceInCents: t.unitPriceInCents,
        productAmountInCents: t.productAmountInCents,
        baseFeeInCents: t.baseFeeInCents,
        deliveryFeeInCents: t.deliveryFeeInCents,
        totalAmountInCents: t.totalAmountInCents,
        currency: t.currency,
      },
      payment: t.gatewayTransactionId
        ? {
            method: t.paymentMethodType,
            cardBrand: t.cardBrand,
            cardLastFour: t.cardLastFour,
          }
        : null,
      ...(delivery !== undefined && {
        delivery: delivery ? DeliveryResponseDto.from(delivery) : null,
      }),
      createdAt: t.createdAt.toISOString(),
      finalizedAt: t.finalizedAt ? t.finalizedAt.toISOString() : null,
    });
  }
}
