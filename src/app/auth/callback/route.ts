import type { NextRequest } from 'next/server';
import {
  clearLoginAttempt,
  readLoginAttempt,
  readSessionId,
  writeSessionId,
  type LoginAttempt,
} from '@/lib/auth/cookies';
import { appUrl } from '@/lib/auth/config';
import { AuthError, logAuthEvent, reasonCode } from '@/lib/auth/log';
import { finishLogin } from '@/lib/auth/oidc';
import { redirectTo, redirectToLoginError } from '@/lib/auth/redirects';
import { createSession, deleteSession } from '@/lib/db/sessions';
import { findOrCreateUser } from '@/lib/db/users';

/** Where Cognito sends the browser back to. Finishes the sign-in, or explains. */
export async function GET(request: NextRequest) {
  const attempt = readLoginAttempt(request);
  const response = await signIn(request, attempt).catch((error) => {
    logAuthEvent({
      event: 'login',
      outcome: 'failure',
      reason: reasonCode(error),
    });
    return redirectToLoginError(attempt?.returnTo);
  });
  // Each attempt works once, whether or not it succeeded.
  clearLoginAttempt(response);
  return response;
}

async function signIn(request: NextRequest, attempt: LoginAttempt | null) {
  if (!attempt) throw new AuthError('NO_LOGIN_COOKIE');

  const identity = await finishLogin(request.nextUrl.search, attempt);
  const user = await findOrCreateUser(identity);
  if (user.status !== 'active') throw new AuthError('ACCOUNT_BEING_DELETED');

  // Always a new session, never the one the browser arrived with. Otherwise someone
  // could plant a session ID they know, and share the account once it's signed in.
  const previousId = readSessionId(request.cookies);
  if (previousId) await deleteSession(previousId);
  const sessionId = await createSession(user._id);

  const response = redirectTo(appUrl(attempt.returnTo));
  writeSessionId(response, sessionId);
  logAuthEvent({
    event: 'login',
    outcome: 'success',
    userId: user._id.toHexString(),
  });
  return response;
}
