import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_UNITS_PER_ORDER } from '../../../application/create-transaction.use-case.js';

const PHONE_PATTERN = /^\+?\d{7,15}$/;

export class CustomerInputDto {
  @ApiProperty({ example: 'pedro.perez@mail.com' })
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'Pedro Perez' })
  @IsString()
  @Length(3, 120)
  fullName: string;

  @ApiProperty({ example: '+573001234567' })
  @Matches(PHONE_PATTERN, {
    message: 'phoneNumber must be a valid phone number',
  })
  phoneNumber: string;
}

export class DeliveryInputDto {
  @ApiPropertyOptional({ description: 'Defaults to the customer name' })
  @IsOptional()
  @IsString()
  @Length(3, 120)
  recipientName?: string;

  @ApiPropertyOptional({ description: 'Defaults to the customer phone' })
  @IsOptional()
  @Matches(PHONE_PATTERN, {
    message: 'phoneNumber must be a valid phone number',
  })
  phoneNumber?: string;

  @ApiProperty({ example: 'Calle 10 # 43-12' })
  @IsString()
  @Length(5, 200)
  addressLine1: string;

  @ApiPropertyOptional({ example: 'Apto 501' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine2?: string;

  @ApiProperty({ example: 'Medellín' })
  @IsString()
  @Length(2, 80)
  city: string;

  @ApiProperty({ example: 'Antioquia' })
  @IsString()
  @Length(2, 80)
  region: string;

  @ApiPropertyOptional({ example: '050021' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'postalCode must have 6 digits' })
  postalCode?: string;
}

export class CreateTransactionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  productId: string;

  @ApiProperty({ minimum: 1, maximum: MAX_UNITS_PER_ORDER, example: 1 })
  @IsInt()
  @Min(1)
  @Max(MAX_UNITS_PER_ORDER)
  quantity: number;

  @ApiProperty({ type: CustomerInputDto })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => CustomerInputDto)
  customer: CustomerInputDto;

  @ApiProperty({ type: DeliveryInputDto })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => DeliveryInputDto)
  delivery: DeliveryInputDto;
}
