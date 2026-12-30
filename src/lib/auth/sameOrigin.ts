import 'server-only';
import { appUrl } from './config';

/**
 * Whether a request was sent by one of our own pages.
 *
 * A Route Handler has to check this before it changes anything for a signed-in person.
 * Browsers attach our cookie to some requests that other sites start, and only Server
 * Actions get a check like this from Next.js.
 */
export function isSameOrigin(request: Request): boolean {
  // Browsers set this header themselves, and no page can change it. `same-site` isn't
  // enough: that includes every other subdomain of our domain.
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';

  // Older browsers don't send it.
  return request.headers.get('origin') === appUrl('/').origin;
}
