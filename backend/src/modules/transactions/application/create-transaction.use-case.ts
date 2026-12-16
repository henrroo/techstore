import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Customer } from '../../customers/domain/customer.js';
import {
  CUSTOMER_REPOSITORY,
  type CustomerRepositoryPort,
} from '../../customers/domain/customer.repository.port.js';
import { isInStock, type Product } from '../../products/domain/product.js';
import {
  PRODUCT_REPOSITORY,
  type ProductRepositoryPort,
} from '../../products/domain/product.repository.port.js';
import {
  calculateAmounts,
  CHECKOUT_FEES,
  type CheckoutFees,
} from '../domain/pricing.js';
import { generateReference } from '../domain/reference.js';
import type { Transaction } from '../domain/transaction.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepositoryPort,
} from '../domain/transaction.repository.port.js';

export const MAX_UNITS_PER_ORDER = 5;
const DELIVERY_COUNTRY = 'CO';

export interface CreateTransactionInput {
  productId: string;
  quantity: number;
  customer: { email: string; fullName: string; phoneNumber: string };
  delivery: {
    recipientName?: string;
    phoneNumber?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    region: string;
    postalCode?: string;
  };
}

/** Step 5.1 of the checkout: register the order as PENDING and hand back its number. */
@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly products: ProductRepositoryPort,
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepositoryPort,
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
    @Inject(CHECKOUT_FEES) private readonly fees: CheckoutFees,
  ) {}

  async execute(
    input: CreateTransactionInput,
  ): Promise<Result<Transaction, AppError>> {
    const quantity = this.validateQuantity(input.quantity);
    const product = await quantity.andThenAsync(() =>
      this.loadProduct(input.productId),
    );
    const available = product.andThen((p) =>
      this.ensureStock(p, input.quantity),
    );
    const withCustomer = await available.andThenAsync(async (p) =>
      (await this.saveCustomer(input)).map((customer) => ({
        product: p,
        customer,
      })),
    );
    return withCustomer.andThenAsync(({ product: p, customer }) =>
      this.persist(input, p, customer),
    );
  }

  private validateQuantity(quantity: number): Result<number, AppError> {
    return Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= MAX_UNITS_PER_ORDER
      ? ok(quantity)
      : err(
          AppErrors.validation(
            `Quantity must be between 1 and ${MAX_UNITS_PER_ORDER}`,
          ),
        );
  }

  private async loadProduct(id: string): Promise<Result<Product, AppError>> {
    const found = await fromPromise(this.products.findById(id), (cause) =>
      AppErrors.unexpected('Could not load product', cause),
    );
    return found.andThen((p) =>
      p ? ok(p) : err(AppErrors.notFound(`Product ${id} not found`)),
    );
  }

  private ensureStock(
    product: Product,
    quantity: number,
  ): Result<Product, AppError> {
    return isInStock(product, quantity)
      ? ok(product)
      : err(
          AppErrors.conflict(
            product.stock === 0
              ? `${product.name} is sold out`
              : `Only ${product.stock} unit(s) of ${product.name} available`,
          ),
        );
  }

  private saveCustomer(
    input: CreateTransactionInput,
  ): Promise<Result<Customer, AppError>> {
    return fromPromise(
      this.customers.upsertByEmail({
        email: input.customer.email.trim().toLowerCase(),
        fullName: input.customer.fullName.trim(),
        phoneNumber: input.customer.phoneNumber.trim(),
      }),
      (cause) => AppErrors.unexpected('Could not save customer', cause),
    );
  }

  private persist(
    input: CreateTransactionInput,
    product: Product,
    customer: Customer,
  ): Promise<Result<Transaction, AppError>> {
    const { delivery } = input;
    return fromPromise(
      this.transactions.create({
        reference: generateReference(),
        productId: product.id,
        customerId: customer.id,
        quantity: input.quantity,
        currency: product.currency,
        amounts: calculateAmounts(
          product.priceInCents,
          input.quantity,
          this.fees,
        ),
        delivery: {
          recipientName: delivery.recipientName?.trim() || customer.fullName,
          phoneNumber: delivery.phoneNumber?.trim() || customer.phoneNumber,
          addressLine1: delivery.addressLine1.trim(),
          addressLine2: delivery.addressLine2?.trim() || null,
          city: delivery.city.trim(),
          region: delivery.region.trim(),
          postalCode: delivery.postalCode?.trim() || null,
          country: DELIVERY_COUNTRY,
        },
      }),
      (cause) => AppErrors.unexpected('Could not create transaction', cause),
    );
  }
}
