import { fireEvent, screen, within } from '@testing-library/react';
import { buildProduct, renderWithStore } from '../../../test/test-utils';
import App from '../../App';

const catalog = [
  buildProduct({ id: 'a', name: 'Aurora ANC Headphones', priceInCents: 300, category: 'audio' }),
  buildProduct({ id: 'b', name: 'Prism Camera', priceInCents: 900, category: 'cameras', stock: 2 }),
  buildProduct({ id: 'c', name: 'Boom Speaker', priceInCents: 100, category: 'audio', stock: 0 }),
];

const renderCatalog = () =>
  renderWithStore(<App />, { preloadedState: { products: { items: catalog, status: 'succeeded', error: null } } });

const names = () =>
  within(screen.getByRole('region', { name: 'Products' }))
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent);

describe('catalog page', () => {
  it('searches, filters by category and stock, and sorts', () => {
    renderCatalog();
    expect(screen.getByRole('status')).toHaveTextContent('3 products');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), { target: { value: 'prism' } });
    expect(names()).toEqual(['Prism Camera']);
    expect(screen.getByRole('status')).toHaveTextContent('1 product');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    fireEvent.click(screen.getByRole('button', { name: /^audio/i }));
    expect(names()).toEqual(['Aurora ANC Headphones', 'Boom Speaker']);
    fireEvent.click(screen.getByRole('switch', { name: 'In stock only' }));
    expect(names()).toEqual(['Aurora ANC Headphones']);

    fireEvent.click(screen.getByRole('button', { name: /^all/i }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort' }), { target: { value: 'price-desc' } });
    expect(names()).toEqual(['Prism Camera', 'Aurora ANC Headphones']);
  });

  it('shows an empty state that clears the filters', () => {
    renderCatalog();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'toaster' } });
    expect(screen.getByRole('heading', { name: 'No products match' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(names()).toHaveLength(3);
  });

  it('browses a product gallery with arrows, dots and the keyboard', () => {
    renderCatalog();
    const gallery = screen.getByRole('group', { name: 'Aurora ANC Headphones photos' });
    const dots = within(gallery).getAllByRole('button', { name: /show photo/i });
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    fireEvent.click(within(gallery).getByRole('button', { name: 'Next photo' }));
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(within(gallery).getByRole('button', { name: 'Next photo' })); // wraps around
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(within(gallery).getByRole('button', { name: 'Previous photo' }));
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    fireEvent.click(dots[0]);
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    const track = within(gallery).getByLabelText(/arrow keys/i);
    fireEvent.keyDown(track, { key: 'ArrowRight' });
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    fireEvent.keyDown(track, { key: 'ArrowLeft' });
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    // Swiping: the active dot follows the scroll position.
    Object.defineProperty(track, 'clientWidth', { value: 300, configurable: true });
    track.scrollLeft = 300;
    fireEvent.scroll(track);
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
  });

  it('marks low stock and sold-out products', () => {
    renderCatalog();
    expect(screen.getByText('2 in stock')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });
});
