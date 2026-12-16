import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result.mapper.js';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case.js';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case.js';
import { PayTransactionUseCase } from '../../application/pay-transaction.use-case.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { PayTransactionDto } from './dto/pay-transaction.dto.js';
import { TransactionResponseDto } from './dto/transaction.response.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly payTransaction: PayTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a PENDING transaction (with customer and delivery data)',
  })
  @ApiCreatedResponse({ type: TransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid input' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async create(
    @Body() dto: CreateTransactionDto,
  ): Promise<TransactionResponseDto> {
    const result = await this.createTransaction.execute(dto);
    return unwrapOrThrow(result.map((t) => TransactionResponseDto.from(t)));
  }

  @Post(':id/payments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pay a PENDING transaction with a card token',
    description:
      'Returns the transaction; its status may still be PENDING while the gateway processes the payment — poll GET /transactions/:id.',
  })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiConflictResponse({ description: 'Transaction already paid or finalized' })
  @ApiBadGatewayResponse({
    description: 'Payment gateway unavailable, safe to retry',
  })
  async pay(
    @Param('id', uuid) id: string,
    @Body() dto: PayTransactionDto,
  ): Promise<TransactionResponseDto> {
    const result = await this.payTransaction.execute(id, {
      cardToken: dto.cardToken,
      installments: dto.installments,
    });
    return unwrapOrThrow(result.map((t) => TransactionResponseDto.from(t)));
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a transaction with its delivery (syncs status while PENDING)',
  })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ description: 'Transaction not found' })
  async findOne(
    @Param('id', uuid) id: string,
  ): Promise<TransactionResponseDto> {
    const result = await this.getTransaction.execute(id);
    return unwrapOrThrow(
      result.map(({ transaction, delivery }) =>
        TransactionResponseDto.from(transaction, delivery),
      ),
    );
  }
}
