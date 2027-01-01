const HOME = '/';
/** Kept well under the 4 KB that a cookie can hold. */
const MAX_LENGTH = 1000;
const PLACEHOLDER = 'https://this-site.invalid';

/**
 * Returns the page to go to after sign-in: `value` if it's a page on this site, or the
 * home page.
 *
 * Anyone can write a link to `/auth/login?returnTo=…`. Without this check, a link to our
 * real sign-in page could pass people on to a fake site once they'd signed in.
 */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value?.startsWith('/') || value.length > MAX_LENGTH) return HOME;

  // Parsed the way a browser would, because `/\evil.com` and `/<tab>/evil.com` both
  // mean `//evil.com`, which is another site.
  const url = URL.parse(value, PLACEHOLDER);
  if (url?.origin !== PLACEHOLDER) return HOME;

  const { pathname, search, hash } = url;
  // Resolving dots can produce a `//` that wasn't there, as in `/.//evil.com`.
  if (pathname.startsWith('//')) return HOME;
  // Returning to a sign-in route would start another sign-in.
  if (pathname.startsWith('/auth/')) return HOME;

  return pathname + search + hash;
}
