import { fireEvent, screen, waitFor } from '@testing-library/react';
import { buildProduct, renderWithStore } from '../../../test/test-utils';
import App from '../../App';
import { productsApi } from './products.api';

describe('ProductPage', () => {
  it('loads and shows products with their stock', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue([
      buildProduct(),
      buildProduct({ id: 'p-2', name: 'Boom Mini Speaker', stock: 0 }),
    ]);

    renderWithStore(<App />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    expect(await screen.findByText('Aurora ANC Headphones')).toBeInTheDocument();
    expect(screen.getByText('12 in stock')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    const list = jest
      .spyOn(productsApi, 'list')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([buildProduct()]);

    renderWithStore(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Aurora ANC Headphones')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('does not refetch when products are already loaded', () => {
    const list = jest.spyOn(productsApi, 'list');
    renderWithStore(<App />, {
      preloadedState: { products: { items: [buildProduct()], status: 'succeeded', error: null } },
    });
    expect(list).not.toHaveBeenCalled();
  });

  it('falls back to a placeholder when an image fails to load', async () => {
    jest.spyOn(productsApi, 'list').mockResolvedValue([buildProduct()]);
    renderWithStore(<App />);
    const img = await screen.findByRole('img', { name: 'Aurora ANC Headphones' });
    fireEvent.error(img);
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Aurora ANC Headphones' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('img', { name: 'Aurora ANC Headphones, view 2' })).toBeInTheDocument();
  });
});

describe('productsApi', () => {
  it('builds the expected endpoints', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    await productsApi.getById('a/b');
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/products/a%2Fb');
  });
});
