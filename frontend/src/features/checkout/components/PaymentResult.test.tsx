import { act, fireEvent, screen } from '@testing-library/react';
import { buildPayment, buildProduct, buildTransaction, renderWithStore } from '../../../../test/test-utils';
import App from '../../../App';
import { productsApi } from '../../products/products.api';
import { initialCheckoutState } from '../checkoutSlice';
import { REDIRECT_SECONDS } from './PaymentResult';

const renderResult = (status: 'APPROVED' | 'DECLINED' | 'PENDING') => {
  jest.spyOn(productsApi, 'list').mockResolvedValue([buildProduct({ stock: 11 })]);
  return renderWithStore(<App />, {
    preloadedState: {
      products: { items: [buildProduct()], status: 'succeeded', error: null },
      checkout: {
        ...initialCheckoutState,
        step: 'RESULT',
        productId: 'p-1',
        transaction: buildTransaction({ status, payment: buildPayment() }),
      },
    },
  });
};

describe('PaymentResult', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('returns to the store on its own after the countdown', async () => {
    const { store } = renderResult('APPROVED');
    expect(screen.getByRole('timer')).toHaveTextContent(`${REDIRECT_SECONDS}s`);
    expect(screen.getByText(/Aurora ANC Headphones × 1/)).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByRole('timer')).toHaveTextContent(`${REDIRECT_SECONDS - 1}s`);

    await act(async () => jest.advanceTimersByTime(REDIRECT_SECONDS * 1000));
    expect(store.getState().checkout.step).toBe('PRODUCT');
    expect(productsApi.list).toHaveBeenCalled();
  });

  it('lets the customer stay on the result', () => {
    const { store } = renderResult('DECLINED');
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime((REDIRECT_SECONDS + 5) * 1000));
    expect(store.getState().checkout.step).toBe('RESULT');
  });

  it('never leaves a pending payment on its own', () => {
    renderResult('PENDING');
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});
