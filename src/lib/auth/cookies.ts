import 'server-only';
import type { NextRequest, NextResponse } from 'next/server';
import { ABSOLUTE_LIFETIME } from '@/models/session';
import { appUrl } from './config';
import { safeReturnTo } from './returnTo';

/** What we need to remember while someone is on Cognito's pages. */
export interface LoginAttempt {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

const LOGIN_MINUTES = 15;

/**
 * Settings shared by both cookies.
 *
 * Over HTTPS the name gets the `__Host-` prefix, so that no other subdomain can set
 * our cookies. The prefix needs `Secure`, which not every browser accepts on
 * http://localhost, so local development goes without both.
 *
 * `lax` and not `strict`: coming back from Cognito counts as arriving from another
 * site, and `strict` would hold back the login cookie.
 */
function cookie(baseName: string, maxAge: number) {
  const secure = appUrl('/').protocol === 'https:';
  return {
    name: secure ? `__Host-${baseName}` : baseName,
    options: { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge },
  } as const;
}

const sessionCookie = () => cookie('session', ABSOLUTE_LIFETIME / 1000);
const loginCookie = () => cookie('login', LOGIN_MINUTES * 60);

function remove(
  response: NextResponse,
  { name, options }: ReturnType<typeof cookie>,
) {
  response.cookies.set(name, '', { ...options, maxAge: 0 });
}

/** Takes `request.cookies` in a Route Handler, or `await cookies()` elsewhere. */
export const readSessionId = (cookies: Pick<NextRequest['cookies'], 'get'>) =>
  cookies.get(sessionCookie().name)?.value;

export function writeSessionId(response: NextResponse, id: string) {
  const { name, options } = sessionCookie();
  response.cookies.set(name, id, options);
}

export const clearSessionId = (response: NextResponse) =>
  remove(response, sessionCookie());

export function writeLoginAttempt(
  response: NextResponse,
  attempt: LoginAttempt,
) {
  const { name, options } = loginCookie();
  const value = Buffer.from(JSON.stringify(attempt)).toString('base64url');
  response.cookies.set(name, value, options);
}

/** Returns null if the cookie is missing, too old or not one of ours. */
export function readLoginAttempt(request: NextRequest): LoginAttempt | null {
  const value = request.cookies.get(loginCookie().name)?.value;
  if (!value) return null;
  try {
    const { state, nonce, codeVerifier, returnTo } = JSON.parse(
      Buffer.from(value, 'base64url').toString(),
    );
    const complete = [state, nonce, codeVerifier].every(
      (part) => typeof part === 'string' && part !== '',
    );
    if (!complete) return null;
    return { state, nonce, codeVerifier, returnTo: safeReturnTo(returnTo) };
  } catch {
    return null;
  }
}

export const clearLoginAttempt = (response: NextResponse) =>
  remove(response, loginCookie());
