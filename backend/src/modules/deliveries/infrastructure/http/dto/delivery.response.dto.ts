import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Delivery, DeliveryStatus } from '../../../domain/delivery.js';

export class DeliveryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  transactionId: string;

  @ApiProperty({ format: 'uuid' })
  productId: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ enum: ['PENDING', 'ASSIGNED', 'BACKORDER', 'CANCELLED'] })
  status: DeliveryStatus;

  @ApiProperty({ example: 'Pedro Perez' })
  recipientName: string;

  @ApiProperty({ example: 'Calle 10 # 43-12' })
  addressLine1: string;

  @ApiPropertyOptional({ nullable: true, example: 'Apto 501' })
  addressLine2: string | null;

  @ApiProperty({ example: 'Medellín' })
  city: string;

  @ApiProperty({ example: 'Antioquia' })
  region: string;

  @ApiPropertyOptional({ nullable: true, example: '050021' })
  postalCode: string | null;

  @ApiProperty({ example: 'CO' })
  country: string;

  static from(d: Delivery): DeliveryResponseDto {
    return Object.assign(new DeliveryResponseDto(), {
      id: d.id,
      transactionId: d.transactionId,
      productId: d.productId,
      quantity: d.quantity,
      status: d.status,
      recipientName: d.recipientName,
      addressLine1: d.addressLine1,
      addressLine2: d.addressLine2,
      city: d.city,
      region: d.region,
      postalCode: d.postalCode,
      country: d.country,
    });
  }
}
