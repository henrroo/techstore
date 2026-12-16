import { resolveAssetUrl } from './asset-url.js';

describe('resolveAssetUrl', () => {
  const cdn = 'https://d111111abcdef8.cloudfront.net';

  it.each([undefined, ''])(
    'keeps relative paths when the base URL is %p',
    (base) => {
      expect(resolveAssetUrl('/images/products/a.svg', base)).toBe(
        '/images/products/a.svg',
      );
    },
  );

  it('prefixes relative paths with the base URL', () => {
    expect(resolveAssetUrl('/images/products/a.svg', cdn)).toBe(
      `${cdn}/images/products/a.svg`,
    );
  });

  it('joins with exactly one slash', () => {
    expect(resolveAssetUrl('images/a.svg', `${cdn}/`)).toBe(
      `${cdn}/images/a.svg`,
    );
    expect(resolveAssetUrl('//images/a.svg'.slice(1), `${cdn}//`)).toBe(
      `${cdn}/images/a.svg`,
    );
  });

  it('supports a base URL with a path prefix', () => {
    expect(resolveAssetUrl('/images/a.svg', `${cdn}/static`)).toBe(
      `${cdn}/static/images/a.svg`,
    );
  });

  it.each([
    'https://other.example/a.svg',
    'http://x/a.svg',
    '//x.example/a.svg',
  ])('leaves absolute URL %s untouched', (url) => {
    expect(resolveAssetUrl(url, cdn)).toBe(url);
  });

  it('leaves an empty path empty', () => {
    expect(resolveAssetUrl('', cdn)).toBe('');
  });
});
