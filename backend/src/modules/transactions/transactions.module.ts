import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module.js';
import { DeliveriesModule } from '../deliveries/deliveries.module.js';
import { ProductsModule } from '../products/products.module.js';
import { CreateTransactionUseCase } from './application/create-transaction.use-case.js';
import { GetCheckoutConfigUseCase } from './application/get-checkout-config.use-case.js';
import { GetTransactionUseCase } from './application/get-transaction.use-case.js';
import { HandlePaymentEventUseCase } from './application/handle-payment-event.use-case.js';
import { PayTransactionUseCase } from './application/pay-transaction.use-case.js';
import { PaymentResultService } from './application/payment-result.service.js';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.port.js';
import { CHECKOUT_FEES, type CheckoutFees } from './domain/pricing.js';
import { TRANSACTION_REPOSITORY } from './domain/transaction.repository.port.js';
import { CheckoutController } from './infrastructure/http/checkout.controller.js';
import { PaymentWebhookController } from './infrastructure/http/payment-webhook.controller.js';
import { TransactionsController } from './infrastructure/http/transactions.controller.js';
import { HttpPaymentGateway } from './infrastructure/payment-gateway/http-payment-gateway.js';
import { TransactionOrmEntity } from './infrastructure/persistence/transaction.orm-entity.js';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/typeorm-transaction.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
    ProductsModule,
    CustomersModule,
    DeliveriesModule,
  ],
  controllers: [
    TransactionsController,
    CheckoutController,
    PaymentWebhookController,
  ],
  providers: [
    CreateTransactionUseCase,
    PayTransactionUseCase,
    GetTransactionUseCase,
    HandlePaymentEventUseCase,
    GetCheckoutConfigUseCase,
    PaymentResultService,
    { provide: TRANSACTION_REPOSITORY, useClass: TypeOrmTransactionRepository },
    { provide: PAYMENT_GATEWAY, useClass: HttpPaymentGateway },
    {
      provide: CHECKOUT_FEES,
      inject: [ConfigService],
      useFactory: (config: ConfigService): CheckoutFees => ({
        baseFeeInCents: Number(config.getOrThrow('BASE_FEE_IN_CENTS')),
        deliveryFeeInCents: Number(config.getOrThrow('DELIVERY_FEE_IN_CENTS')),
      }),
    },
  ],
})
export class TransactionsModule {}
