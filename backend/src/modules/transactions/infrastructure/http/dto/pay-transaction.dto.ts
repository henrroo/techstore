import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsInt, Matches, Max, Min } from 'class-validator';

export class PayTransactionDto {
  @ApiProperty({
    description:
      'Card token created by the browser directly with the payment gateway. Raw card data never reaches this API.',
    example: 'tok_stagtest_5113_xxxxxxxx',
  })
  @Matches(/^tok_[A-Za-z0-9_]{8,120}$/, {
    message: 'cardToken is not a valid card token',
  })
  cardToken: string;

  @ApiProperty({ minimum: 1, maximum: 36, example: 1 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments: number;

  @ApiProperty({
    description: 'Customer accepted the end user policy',
    example: true,
  })
  @Equals(true, { message: 'You must accept the terms and conditions' })
  acceptTerms: boolean;

  @ApiProperty({
    description: 'Customer authorized personal data processing',
    example: true,
  })
  @Equals(true, { message: 'You must authorize personal data processing' })
  acceptPersonalDataAuth: boolean;
}
