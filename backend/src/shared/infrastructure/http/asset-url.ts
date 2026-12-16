/** DI token for the public base URL of static assets (CDN). Empty string = keep relative paths. */
export const ASSETS_BASE_URL = Symbol('ASSETS_BASE_URL');

const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

/**
 * Resolves a stored asset path (e.g. `/images/products/x.svg`) against the CDN base URL.
 * Paths stay relative when no base URL is configured, and absolute URLs are left untouched.
 */
export function resolveAssetUrl(assetPath: string, baseUrl?: string): string {
  if (!baseUrl || !assetPath || ABSOLUTE_URL.test(assetPath)) return assetPath;
  return `${baseUrl.replace(/\/+$/, '')}/${assetPath.replace(/^\/+/, '')}`;
}
