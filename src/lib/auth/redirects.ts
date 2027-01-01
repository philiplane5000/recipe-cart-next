import 'server-only';
import { NextResponse } from 'next/server';
import { appUrl } from './config';

/** The path that signs someone in, then takes them to `returnTo`. */
export const loginPath = (returnTo: string) =>
  `/auth/login?${new URLSearchParams({ returnTo })}`;

/** Redirects without letting anything on the way cache it, as it may set a cookie. */
export function redirectTo(url: URL): NextResponse {
  const response = NextResponse.redirect(url, 303);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/** Sends someone to the page that lets them try again. */
export function redirectToLoginError(returnTo = '/'): NextResponse {
  const url = appUrl('/auth/error');
  url.searchParams.set('returnTo', returnTo);
  return redirectTo(url);
}
