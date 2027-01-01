import { NextResponse, type NextRequest } from 'next/server';
import { appUrl } from '@/lib/auth/config';
import { readSessionId } from '@/lib/auth/cookies';
import { loginPath, redirectTo } from '@/lib/auth/redirects';

/**
 * Sends people who have no session cookie to sign in, before the page does any work.
 *
 * It's only a shortcut, because it can't tell whether a cookie is still good. The page and
 * its Server Action each check the session themselves.
 *
 * GET requests only: redirecting a submitted form would lose what was typed.
 */
export function proxy({ method, cookies, nextUrl }: NextRequest) {
  if (method !== 'GET' || readSessionId(cookies)) return NextResponse.next();
  return redirectTo(appUrl(loginPath(nextUrl.pathname + nextUrl.search)));
}

/** Pages for signed-in people. Each one also has to call `requireUser()`. */
export const config = { matcher: ['/create'] };
