import 'server-only';
import type { ObjectId } from 'mongodb';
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
 * Returns the `userId` of whoever sent this request, for choosing what to show them. Not
 * for protecting anything.
 *
 * It returns null if the lookup fails as well as if they're signed out, so that a page
 * anyone can see still works. Use it only where null means showing less.
 */
export async function viewerId(): Promise<ObjectId | null> {
  try {
    return (await getSession())?.userId ?? null;
  } catch (error) {
    unstable_rethrow(error); // Next.js uses errors as signals, so let those through.
    logAuthEvent({
      event: 'session-check',
      outcome: 'failure',
      reason: reasonCode(error),
    });
    return null;
  }
}

/** Whether to show "Sign out" or "Sign in". Like `viewerId()`, not for protecting anything. */
export async function looksSignedIn(): Promise<boolean> {
  return (await viewerId()) !== null;
}
