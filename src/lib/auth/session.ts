import 'server-only';
import { cookies } from 'next/headers';
import { redirect, unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { findSession } from '@/lib/db/sessions';
import type { SessionDocument } from '@/models/session';
import { isSignInSetUp } from './config';
import { readSessionId } from './cookies';
import { logAuthEvent, reasonCode } from './log';
import { loginPath } from './redirects';

/**
 * Returns the session of whoever sent this request, or null if they're signed out.
 *
 * Use this to protect things. It throws if the database can't be reached, so an outage
 * is never mistaken for being signed out. `cache` makes it one lookup per page render,
 * however many components ask.
 */
export const getSession = cache(async () => {
  if (!isSignInSetUp()) return null;
  const id = readSessionId(await cookies());
  return id ? findSession(id) : null;
});

/**
 * For pages that only signed-in people can see. Sends anyone else to sign in, and then
 * back to `returnTo`.
 *
 * In a Server Action, use `getSession()` and return an error. A redirect there would lose
 * what was typed.
 */
export async function requireUser(returnTo: string): Promise<SessionDocument> {
  return (await getSession()) ?? redirect(loginPath(returnTo));
}

/**
 * Whether to show "Sign out" or "Sign in". Not for protecting anything.
 *
 * It says no if the lookup fails, because the header is on every page and shouldn't take
 * them all down.
 */
export async function looksSignedIn(): Promise<boolean> {
  try {
    return (await getSession()) !== null;
  } catch (error) {
    unstable_rethrow(error); // Next.js uses errors as signals, so let those through.
    logAuthEvent({
      event: 'session-check',
      outcome: 'failure',
      reason: reasonCode(error),
    });
    return false;
  }
}
