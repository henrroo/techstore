import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { GetDeliveryUseCase } from '../../application/get-delivery.use-case.js';
import { DeliveryResponseDto } from './dto/delivery.response.dto.js';

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly getDelivery: GetDeliveryUseCase) {}

  @Get(':id')
  @ApiOkResponse({ type: DeliveryResponseDto })
  @ApiNotFoundResponse({ description: 'Delivery not found' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<DeliveryResponseDto> {
    const result = await this.getDelivery.execute(id);
    return unwrapOrThrow(result.map((d) => DeliveryResponseDto.from(d)));
  }
}
