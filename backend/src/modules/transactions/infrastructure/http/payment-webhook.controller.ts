import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case.js';

@ApiTags('webhooks')
@Controller('webhooks')
export class PaymentWebhookController {
  constructor(private readonly handleEvent: HandlePaymentEventUseCase) {}

  /** Receives `transaction.updated` events; authenticity is checked via the event checksum. */
  @Post('payments')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Event processed' })
  @ApiBadRequestResponse({
    description: 'Malformed event or invalid signature',
  })
  @ApiExcludeEndpoint(process.env.NODE_ENV === 'production')
  async receive(
    @Body() payload: Record<string, unknown>,
  ): Promise<{ received: true }> {
    unwrapOrThrow(await this.handleEvent.execute(payload));
    return { received: true };
  }
}
