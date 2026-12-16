import { httpClient } from '../../../shared/api/http-client';
import type { CheckoutConfig, CustomerForm, DeliveryForm, Transaction } from '../checkout.types';

export interface CreateTransactionRequest {
  productId: string;
  quantity: number;
  customer: CustomerForm;
  delivery: Omit<DeliveryForm, 'addressLine2' | 'postalCode'> & {
    addressLine2?: string;
    postalCode?: string;
  };
}

export interface PayRequest {
  cardToken: string;
  installments: number;
  acceptTerms: boolean;
  acceptPersonalDataAuth: boolean;
}

export const checkoutApi = {
  getConfig: () => httpClient.get<CheckoutConfig>('/checkout/config'),
  createTransaction: (body: CreateTransactionRequest) =>
    httpClient.post<Transaction>('/transactions', { ...body }),
  pay: (id: string, body: PayRequest) =>
    httpClient.post<Transaction>(`/transactions/${encodeURIComponent(id)}/payments`, { ...body }),
  getTransaction: (id: string) =>
    httpClient.get<Transaction>(`/transactions/${encodeURIComponent(id)}`),
};

export type CheckoutApi = typeof checkoutApi;
