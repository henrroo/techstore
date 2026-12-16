/** Width of the small rendition published next to every catalog photo (`name-640.webp`). */
export const SMALL_WIDTH = 640;
export const LARGE_WIDTH = 1200;

/**
 * Responsive `srcset` for catalog photos. Each WebP photo is published at
 * 1200px and at 640px with a `-640` suffix, so phones download the small one.
 * Other images (SVG, external URLs) get no srcset.
 */
export function srcSetFor(url: string): string | undefined {
  if (!/\.webp$/i.test(url)) return undefined;
  const small = url.replace(/\.webp$/i, `-${SMALL_WIDTH}.webp`);
  return `${small} ${SMALL_WIDTH}w, ${url} ${LARGE_WIDTH}w`;
}
