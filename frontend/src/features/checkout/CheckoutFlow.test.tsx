import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  buildConfig,
  buildExtra,
  buildPayment,
  buildProduct,
  buildTransaction,
  renderWithStore,
} from '../../../test/test-utils';
import App from '../../App';
import type { RootState } from '../../app/store';
import { productsApi } from '../products/products.api';
import type { CheckoutState } from './checkoutSlice';
import { initialCheckoutState } from './checkoutSlice';

const loadedProducts = (items = [buildProduct()]): RootState['products'] => ({
  items,
  status: 'succeeded',
  error: null,
});

const withCheckout = (checkout: Partial<CheckoutState>, items = [buildProduct()]): Partial<RootState> => ({
  products: loadedProducts(items),
  checkout: { ...initialCheckoutState, productId: 'p-1', config: buildConfig(), ...checkout },
});

const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillCard() {
  type('Card number', '4242424242424242');
  type('Name on card', 'Pedro Perez');
  type('Expiry', '1229');
  type('CVC', '123a4');
}

const next = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function fillDelivery() {
  type('Full name', 'Pedro Perez');
  type('Email', 'pedro@example.com');
  type('Mobile', '300 123 4567');
  type('Address', 'Calle 10 # 43-12');
  type('City', 'Medellín');
  type('Department', 'Antioquia');
  type('Postal code (optional)', '05a0021');
}


describe('checkout flow', () => {
  it('keeps focus in a field while typing one key at a time', async () => {
    const user = userEvent.setup();
    renderWithStore(<App />, { preloadedState: withCheckout({ step: 'DETAILS' }) });

    const number = screen.getByLabelText('Card number');
    await user.click(number);
    await user.keyboard('4242424242424242');
    expect(number).toHaveFocus();
    expect(number).toHaveValue('4242 4242 4242 4242');

    type('Name on card', 'Ana Gomez');
    type('Expiry', '1229');
    type('CVC', '123');
    await user.click(screen.getByRole('button', { name: /continue to delivery/i }));
    const name = screen.getByLabelText('Full name');
    await user.click(name);
    await user.keyboard('Ana');
    expect(name).toHaveFocus();
    expect(name).toHaveValue('Ana');
  });

  it('goes from the product page to an approved payment and back with fresh stock', async () => {
    const list = jest
      .spyOn(productsApi, 'list')
      .mockResolvedValueOnce([buildProduct()])
      .mockResolvedValueOnce([buildProduct({ stock: 11 })]);
    const getTransaction = jest
      .fn()
      .mockResolvedValue(
        buildTransaction({
          status: 'APPROVED',
          payment: buildPayment(),
          delivery: {
            id: 'd-1',
            status: 'ASSIGNED',
            recipientName: 'Pedro Perez',
            addressLine1: 'Calle 10 # 43-12',
            city: 'Medellín',
            region: 'Antioquia',
          },
        }),
      );
    const extra = buildExtra({ checkoutApi: { ...buildExtra().checkoutApi, getTransaction } });
    renderWithStore(<App />, { extra });

    // Step 1: product page
    fireEvent.click(await screen.findByRole('button', { name: /pay with credit card: aurora/i }));

    // Step 2a: card stage of the modal, validated before moving on
    const dialog = screen.getByRole('dialog', { name: 'Pay with credit card' });
    next(/continue to delivery/i);
    expect(within(dialog).getByText('Enter a valid card number')).toBeInTheDocument();
    next(/^2 delivery$/i); // the stage tab is validated the same way
    expect(screen.queryByLabelText('Address')).not.toBeInTheDocument();

    fillCard();
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByLabelText('Expiry')).toHaveValue('12/29');
    expect(screen.getByLabelText('CVC')).toHaveValue('123');
    expect(within(dialog).getAllByRole('img', { name: 'VISA' }).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Installments'), { target: { value: '3' } });
    next(/continue to delivery/i);

    // Step 2b: contact + delivery stage
    expect(screen.getByRole('heading', { name: 'Contact and delivery' })).toHaveFocus();
    next(/continue to summary/i);
    expect(within(dialog).getByText('Choose a department')).toBeInTheDocument();
    expect(extra.tokenizeCard).not.toHaveBeenCalled();
    fillDelivery();
    expect(screen.getByLabelText('Postal code (optional)')).toHaveValue('050021');

    // The card stays filled when going back to it.
    next(/← card/i);
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
    next(/continue to delivery/i);

    fireEvent.click(screen.getByRole('button', { name: /increase quantity/i }));
    fireEvent.click(screen.getByRole('button', { name: /increase quantity/i }));
    fireEvent.click(screen.getByRole('button', { name: /decrease quantity/i }));
    expect(screen.getByLabelText('Units')).toHaveTextContent('2');

    fireEvent.click(within(dialog).getByRole('button', { name: /continue to summary/i }));

    // Step 3: summary backdrop
    const summary = await screen.findByRole('dialog', { name: 'Payment summary' });
    expect(extra.tokenizeCard).toHaveBeenCalledTimes(1);
    expect(within(summary).getByText('•••• 4242')).toBeInTheDocument();
    expect(within(summary).getByText(/3 installments/)).toBeInTheDocument();
    expect(within(summary).getByText(/Aurora ANC Headphones × 2/)).toBeInTheDocument();
    expect(within(summary).getByText('Product amount')).toBeInTheDocument();
    expect(within(summary).getByText('Base fee')).toBeInTheDocument();
    expect(within(summary).getByText('Delivery fee')).toBeInTheDocument();
    expect(within(summary).getByText(/Flat rate to Medellín/)).toBeInTheDocument();
    expect(within(summary).getByText(/Estimated arrival/)).toBeInTheDocument();

    const pay = within(summary).getByRole('button', { name: /^pay/i });
    expect(pay).toHaveTextContent('712.800'); // 2 × 349.900 + 3.000 + 10.000
    expect(pay).toBeDisabled();
    fireEvent.click(within(summary).getByLabelText(/terms and conditions/i));
    fireEvent.click(within(summary).getByLabelText(/personal data/i));
    expect(pay).toBeEnabled();
    fireEvent.click(pay);

    // Step 4: final status
    expect(await screen.findByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
    expect(screen.getByText('TS-20261216-abcdef123456')).toBeInTheDocument();
    expect(screen.getByText('VISA •••• 4242')).toBeInTheDocument();
    expect(screen.getByText(/reserved for delivery/)).toBeInTheDocument();

    // Step 5: back to the product page with the updated stock
    fireEvent.click(screen.getByRole('button', { name: /back to the store/i }));
    expect(await screen.findByText('11 in stock')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('closes the modal with Escape, the close button and the overlay', () => {
    const { store } = renderWithStore(<App />, {
      preloadedState: { products: loadedProducts() },
    });
    const open = () =>
      fireEvent.click(screen.getByRole('button', { name: /pay with credit card: aurora/i }));

    open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    open();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(store.getState().checkout.step).toBe('PRODUCT');

    open();
    const overlay = screen.getByRole('dialog').parentElement as HTMLElement;
    fireEvent.mouseDown(screen.getByRole('dialog')); // inside: stays open
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(overlay);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows field errors on blur and tokenization errors after submit', async () => {
    const extra = buildExtra({
      tokenizeCard: jest.fn().mockRejectedValue(new Error('The card was not accepted.')),
    });
    renderWithStore(<App />, { preloadedState: withCheckout({ step: 'DETAILS' }), extra });

    fillCard();
    next(/continue to delivery/i);
    fireEvent.blur(screen.getByLabelText('Email'));
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();

    fillDelivery();
    fireEvent.click(screen.getByRole('button', { name: /continue to summary/i }));
    expect(await screen.findByText('The card was not accepted.')).toBeInTheDocument();
  });

  it('flips the card preview while the CVC is typed and masks it', () => {
    const { container } = renderWithStore(<App />, { preloadedState: withCheckout({ step: 'DETAILS' }) });
    const cvc = screen.getByLabelText('CVC');
    const card = () => document.body.querySelector('.scene > div');
    fireEvent.focus(cvc);
    expect(card()).toHaveClass('flipped');
    type('CVC', '987');
    expect(document.body).not.toHaveTextContent('987');
    expect(document.body).toHaveTextContent('•••');
    fireEvent.blur(cvc);
    expect(card()).not.toHaveClass('flipped');
    expect(container).toBeTruthy();
  });

  it('goes back to the card stage from the stage tabs', () => {
    renderWithStore(<App />, { preloadedState: withCheckout({ step: 'DETAILS' }) });
    fillCard();
    next(/^2 delivery$/i);
    expect(screen.getByLabelText('Address')).toBeInTheDocument();
    next(/^✓ card$/i);
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
  });

  it('caps the quantity at the available stock', () => {
    renderWithStore(<App />, {
      preloadedState: withCheckout({ step: 'DETAILS' }, [buildProduct({ stock: 1 })]),
    });
    expect(screen.getByRole('button', { name: /increase quantity/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /decrease quantity/i })).toBeDisabled();
  });

  it('disables buying sold-out products', () => {
    renderWithStore(<App />, { preloadedState: { products: loadedProducts([buildProduct({ stock: 0 })]) } });
    expect(screen.getByRole('button', { name: /pay with credit card/i })).toBeDisabled();
  });

  it('goes back from the summary to edit the details', async () => {
    renderWithStore(<App />, {
      preloadedState: withCheckout({
        step: 'SUMMARY',
        card: { token: 'tok_1', gatewayKey: 'pub_test_x', brand: 'MASTERCARD', lastFour: '4444', holder: 'A B', installments: 1 },
        delivery: { addressLine1: 'Calle 1', addressLine2: '', city: 'Cali', region: 'Valle del Cauca', postalCode: '' },
      }),
    });
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
    expect(screen.getByText(/1 payment/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /edit details/i }));
    expect(await screen.findByRole('dialog', { name: 'Pay with credit card' })).toBeInTheDocument();
    expect(screen.getByLabelText('Card number')).toHaveValue('');
    fillCard();
    next(/continue to delivery/i);
    expect(screen.getByLabelText('City')).toHaveValue('Cali');
  });

  it('shows payment errors on the summary and loads a missing config', async () => {
    const extra = buildExtra({
      checkoutApi: {
        ...buildExtra().checkoutApi,
        pay: jest.fn().mockRejectedValue(new Error('Payment provider unavailable')),
      },
    });
    renderWithStore(<App />, {
      extra,
      preloadedState: withCheckout({
        step: 'SUMMARY',
        config: null,
        acceptTerms: true,
        acceptPersonalData: true,
        card: { token: 'tok_1', gatewayKey: 'pub_test_x', brand: 'VISA', lastFour: '4242', holder: 'A B', installments: 1 },
      }),
    });
    const summary = screen.getByRole('dialog', { name: 'Payment summary' });
    const pay = within(summary).getByRole('button', { name: /^pay/i });
    expect(pay).toBeDisabled(); // config still loading
    await waitFor(() => expect(pay).toBeEnabled());
    expect(extra.checkoutApi.getConfig).toHaveBeenCalled();

    fireEvent.click(pay);
    expect(await screen.findByText('Payment provider unavailable')).toBeInTheDocument();
  });

  it('resumes a payment that was in flight when the page was refreshed', async () => {
    const extra = buildExtra();
    renderWithStore(<App />, {
      extra,
      preloadedState: withCheckout({
        step: 'SUMMARY',
        card: { token: 'tok_1', gatewayKey: 'pub_test_x', brand: 'VISA', lastFour: '4242', holder: 'A B', installments: 1 },
        transaction: buildTransaction({ payment: buildPayment() }),
      }),
    });
    expect(await screen.findByRole('heading', { name: 'Payment approved' })).toBeInTheDocument();
    expect(extra.checkoutApi.pay).not.toHaveBeenCalled();
  });

  it('lets the user check a pending payment again', async () => {
    const getTransaction = jest
      .fn()
      .mockResolvedValue(buildTransaction({ status: 'DECLINED', statusMessage: 'Rejected by the bank', payment: buildPayment() }));
    const extra = buildExtra({ checkoutApi: { ...buildExtra().checkoutApi, getTransaction } });
    renderWithStore(<App />, {
      extra,
      preloadedState: withCheckout({
        step: 'RESULT',
        transaction: buildTransaction({
          delivery: { id: 'd', status: 'PENDING', recipientName: 'A', addressLine1: 'x', city: 'y', region: 'z' },
        }),
      }),
    });
    expect(screen.getByRole('heading', { name: 'Payment in process' })).toBeInTheDocument();
    expect(screen.getByText('Waiting for the payment')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /check status again/i }));
    expect(await screen.findByRole('heading', { name: 'Payment declined' })).toBeInTheDocument();
    expect(screen.getByText('Rejected by the bank')).toBeInTheDocument();
  });

  it('returns to the catalog when the chosen product no longer exists', async () => {
    const { store } = renderWithStore(<App />, {
      preloadedState: withCheckout({ step: 'DETAILS', productId: 'gone' }),
    });
    await waitFor(() => expect(store.getState().checkout.step).toBe('PRODUCT'));
  });
});
