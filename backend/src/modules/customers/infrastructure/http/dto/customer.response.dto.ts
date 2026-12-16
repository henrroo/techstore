import { ApiProperty } from '@nestjs/swagger';
import type { Customer } from '../../../domain/customer.js';
import { maskEmail, maskPhone } from '../../../domain/masking.js';

/** Public view of a customer: contact data is masked (no auth on this API). */
export class CustomerResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'p***@mail.com' })
  email: string;

  @ApiProperty({ example: 'Pedro Perez' })
  fullName: string;

  @ApiProperty({ example: '*********4567' })
  phoneNumber: string;

  static from(customer: Customer): CustomerResponseDto {
    return Object.assign(new CustomerResponseDto(), {
      id: customer.id,
      email: maskEmail(customer.email),
      fullName: customer.fullName,
      phoneNumber: maskPhone(customer.phoneNumber),
    });
  }
}
