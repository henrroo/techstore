import { httpClient } from '../../shared/api/http-client';
import type { Product } from './products.types';

export const productsApi = {
  list: () => httpClient.get<Product[]>('/products'),
  getById: (id: string) => httpClient.get<Product>(`/products/${encodeURIComponent(id)}`),
};
