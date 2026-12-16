import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { GetCustomerUseCase } from '../../application/get-customer.use-case.js';
import { CustomerResponseDto } from './dto/customer.response.dto.js';

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly getCustomer: GetCustomerUseCase) {}

  @Get(':id')
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiNotFoundResponse({ description: 'Customer not found' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<CustomerResponseDto> {
    const result = await this.getCustomer.execute(id);
    return unwrapOrThrow(result.map((c) => CustomerResponseDto.from(c)));
  }
}
