import { srcSetFor } from './images';

describe('srcSetFor', () => {
  it('pairs a WebP photo with its 640px rendition', () => {
    expect(srcSetFor('https://cdn.test/images/catalog/mouse-2.webp')).toBe(
      'https://cdn.test/images/catalog/mouse-2-640.webp 640w, https://cdn.test/images/catalog/mouse-2.webp 1200w',
    );
  });

  it('leaves other images alone', () => {
    expect(srcSetFor('/images/products/mouse.svg')).toBeUndefined();
  });
});
