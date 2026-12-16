import { Controller, Get } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case.js';
import { CheckoutConfigResponseDto } from './dto/checkout-config.response.dto.js';

@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly getConfig: GetCheckoutConfigUseCase) {}

  @Get('config')
  @ApiOkResponse({ type: CheckoutConfigResponseDto })
  @ApiBadGatewayResponse({ description: 'Payment gateway unavailable' })
  async config(): Promise<CheckoutConfigResponseDto> {
    return unwrapOrThrow(await this.getConfig.execute());
  }
}
