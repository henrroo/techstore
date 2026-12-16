import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { err, ok, type Result } from '../../../../shared/domain/result.js';
import type {
  AcceptanceTokens,
  CardPaymentRequest,
  GatewayFailure,
  GatewayPayment,
  PaymentGatewayPort,
} from '../../domain/payment-gateway.port.js';
import {
  TRANSACTION_STATUSES,
  type TransactionStatus,
} from '../../domain/transaction.js';

const REQUEST_TIMEOUT_MS = 10_000;

interface GatewayTransactionJson {
  id: string;
  reference: string;
  status: string;
  status_message: string | null;
  amount_in_cents: number;
  payment_method_type?: string | null;
  payment_method?: { extra?: { brand?: string; last_four?: string } };
}

interface GatewayErrorJson {
  error?: {
    type?: string;
    reason?: string;
    messages?: Record<string, unknown>;
  };
}

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const safeEqualHex = (a: string, b: string) => {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
};

/** Reads a dotted path like "transaction.amount_in_cents" from an object. */
const readPath = (source: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      source,
    );

const signatureValue = (value: unknown): string =>
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean'
    ? String(value)
    : '';

export const toGatewayPayment = (
  json: GatewayTransactionJson,
): GatewayPayment => ({
  id: json.id,
  reference: json.reference,
  // Unknown statuses are treated as still pending so we never finalize on a guess.
  status: (TRANSACTION_STATUSES as readonly string[]).includes(json.status)
    ? (json.status as TransactionStatus)
    : 'PENDING',
  statusMessage: json.status_message ?? null,
  amountInCents: json.amount_in_cents,
  paymentMethodType: json.payment_method_type ?? null,
  cardBrand: json.payment_method?.extra?.brand ?? null,
  cardLastFour: json.payment_method?.extra?.last_four ?? null,
});

/** Flattens the gateway's validation messages, whatever their nesting. */
const flattenMessages = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(flattenMessages).join(', ');
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, nested]) => `${key}: ${flattenMessages(nested)}`)
      .join('; ');
  }
  return '';
};

export const describeGatewayError = (
  body: GatewayErrorJson | null,
  status: number,
): string => {
  const error = body?.error;
  if (!error) return `HTTP ${status}`;
  const details = error.messages
    ? flattenMessages(error.messages)
    : error.reason;
  return [error.type, details].filter(Boolean).join(' - ');
};

/** Driven adapter for the card payment gateway REST API (sandbox or production). */
@Injectable()
export class HttpPaymentGateway implements PaymentGatewayPort {
  private readonly logger = new Logger(HttpPaymentGateway.name);
  private readonly baseUrl: string;
  private readonly publicKey: string;
  private readonly privateKey: string;
  private readonly integrityKey: string;
  private readonly eventsKey: string;

  constructor(config: ConfigService) {
    this.baseUrl = config
      .getOrThrow<string>('PAYMENT_API_URL')
      .replace(/\/$/, '');
    this.publicKey = config.getOrThrow<string>('PAYMENT_PUBLIC_KEY');
    this.privateKey = config.getOrThrow<string>('PAYMENT_PRIVATE_KEY');
    this.integrityKey = config.getOrThrow<string>('PAYMENT_INTEGRITY_KEY');
    this.eventsKey = config.getOrThrow<string>('PAYMENT_EVENTS_KEY');
  }

  publicConfig() {
    return { publicKey: this.publicKey, apiUrl: this.baseUrl };
  }

  async getAcceptanceTokens(): Promise<
    Result<AcceptanceTokens, GatewayFailure>
  > {
    const response = await this.request<{
      data: {
        presigned_acceptance: { acceptance_token: string; permalink: string };
        presigned_personal_data_auth: {
          acceptance_token: string;
          permalink: string;
        };
      };
    }>(`/merchants/${this.publicKey}`, { method: 'GET' });

    return response.map(({ data }) => ({
      acceptanceToken: data.presigned_acceptance.acceptance_token,
      endUserPolicyUrl: data.presigned_acceptance.permalink,
      personalDataAuthToken: data.presigned_personal_data_auth.acceptance_token,
      personalDataAuthUrl: data.presigned_personal_data_auth.permalink,
    }));
  }

  async createCardPayment(
    req: CardPaymentRequest,
  ): Promise<Result<GatewayPayment, GatewayFailure>> {
    const body = {
      acceptance_token: req.acceptanceToken,
      accept_personal_auth: req.personalDataAuthToken,
      amount_in_cents: req.amountInCents,
      currency: req.currency,
      // Integrity signature proves the amount was set by the merchant, not the browser.
      signature: this.integritySignature(
        req.reference,
        req.amountInCents,
        req.currency,
      ),
      customer_email: req.customerEmail,
      reference: req.reference,
      payment_method: {
        type: 'CARD',
        token: req.cardToken,
        installments: req.installments,
      },
      customer_data: {
        full_name: req.customer.fullName,
        phone_number: req.customer.phoneNumber,
      },
      shipping_address: {
        address_line_1: req.shipping.addressLine1,
        ...(req.shipping.addressLine2
          ? { address_line_2: req.shipping.addressLine2 }
          : {}),
        country: req.shipping.country,
        region: req.shipping.region,
        city: req.shipping.city,
        name: req.shipping.recipientName,
        phone_number: req.shipping.phoneNumber.replace(/\D/g, ''),
        ...(req.shipping.postalCode
          ? { postal_code: req.shipping.postalCode }
          : {}),
      },
    };

    const response = await this.request<{ data: GatewayTransactionJson }>(
      '/transactions',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.privateKey}` },
        body: JSON.stringify(body),
      },
    );
    return response.map(({ data }) => toGatewayPayment(data));
  }

  async getPayment(
    id: string,
  ): Promise<Result<GatewayPayment, GatewayFailure>> {
    const response = await this.request<{ data: GatewayTransactionJson }>(
      `/transactions/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
    return response.map(({ data }) => toGatewayPayment(data));
  }

  parseEvent(payload: unknown): Result<GatewayPayment, GatewayFailure> {
    const event = payload as {
      event?: string;
      data?: { transaction?: GatewayTransactionJson };
      signature?: { properties?: string[]; checksum?: string };
      timestamp?: number;
    };
    const rejected = (message: string) =>
      err<GatewayFailure, GatewayPayment>({ kind: 'REJECTED', message });

    if (
      !event?.data?.transaction ||
      !Array.isArray(event.signature?.properties) ||
      typeof event.signature?.checksum !== 'string' ||
      event.timestamp === undefined
    ) {
      return rejected('Malformed payment event');
    }
    if (event.event !== 'transaction.updated') {
      return rejected(`Unsupported event ${String(event.event)}`);
    }

    const values = event.signature.properties
      .map((property) => signatureValue(readPath(event.data, property)))
      .join('');
    const expected = sha256(`${values}${event.timestamp}${this.eventsKey}`);
    if (!safeEqualHex(expected, event.signature.checksum.toLowerCase())) {
      return rejected('Invalid event signature');
    }
    return ok(toGatewayPayment(event.data.transaction));
  }

  integritySignature(
    reference: string,
    amountInCents: number,
    currency: string,
  ): string {
    return sha256(
      `${reference}${amountInCents}${currency}${this.integrityKey}`,
    );
  }

  private async request<T>(
    path: string,
    init: {
      method: 'GET' | 'POST';
      body?: string;
      headers?: Record<string, string>;
    },
  ): Promise<Result<T, GatewayFailure>> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (cause) {
      this.logger.warn(`Gateway unreachable on ${path}: ${String(cause)}`);
      return err({
        kind: 'UNAVAILABLE',
        message: 'Payment gateway unreachable',
      });
    }

    const body = (await response.json().catch(() => null)) as unknown;
    if (response.ok) return ok(body as T);

    const message = describeGatewayError(
      body as GatewayErrorJson | null,
      response.status,
    );
    // 4xx: the gateway refused this request for good. 5xx / 429: try again later.
    const retryable = response.status >= 500 || response.status === 429;
    return err({ kind: retryable ? 'UNAVAILABLE' : 'REJECTED', message });
  }
}
