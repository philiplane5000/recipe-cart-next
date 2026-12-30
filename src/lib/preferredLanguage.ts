const DEFAULT_LANGUAGE = 'en-US';

/**
 * Returns the first usable language in an `Accept-Language` header.
 *
 * The header can contain anything, and `Intl` throws on what it can't parse. The
 * common case is `*`, meaning "any language", which Node's `fetch` sends by default.
 */
export function preferredLanguage(acceptLanguage: string | null): string {
  for (const entry of acceptLanguage?.split(',') ?? []) {
    try {
      return Intl.getCanonicalLocales(entry.split(';')[0].trim())[0];
    } catch {
      // Not a language. Try the next one.
    }
  }
  return DEFAULT_LANGUAGE;
}
