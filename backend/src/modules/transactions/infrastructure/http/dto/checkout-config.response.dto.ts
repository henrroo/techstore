import { ApiProperty } from '@nestjs/swagger';

class TermsDto {
  @ApiProperty() endUserPolicyUrl: string;
  @ApiProperty() personalDataAuthUrl: string;
}

class PaymentGatewayPublicDto {
  @ApiProperty({
    description: 'Public key used by the browser to tokenize cards',
  })
  publicKey: string;

  @ApiProperty() apiUrl: string;
}

export class CheckoutConfigResponseDto {
  @ApiProperty({ example: 'COP' }) currency: string;
  @ApiProperty({ example: 300000 }) baseFeeInCents: number;
  @ApiProperty({ example: 1000000 }) deliveryFeeInCents: number;
  @ApiProperty({ type: TermsDto }) terms: TermsDto;
  @ApiProperty({ type: PaymentGatewayPublicDto })
  paymentGateway: PaymentGatewayPublicDto;
}
