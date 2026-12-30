import { NextResponse, type NextRequest } from 'next/server';
import { appUrl } from '@/lib/auth/config';
import { clearSessionId, readSessionId } from '@/lib/auth/cookies';
import { logAuthEvent, reasonCode } from '@/lib/auth/log';
import { logoutUrl } from '@/lib/auth/oidc';
import { redirectTo } from '@/lib/auth/redirects';
import { isSameOrigin } from '@/lib/auth/sameOrigin';
import { deleteSession } from '@/lib/db/sessions';

/**
 * Signs out of our app, then sends the browser to sign out of Cognito.
 *
 * Cognito keeps a sign-in cookie of its own for an hour. With only our session gone, the
 * next person to press "Sign in" on a shared computer would land back in the account.
 *
 * Each step still happens if another one fails.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });

  const sessionId = readSessionId(request.cookies);
  if (sessionId) {
    const userId = await deleteSession(sessionId).catch(logFailure);
    if (userId) {
      logAuthEvent({
        event: 'logout',
        outcome: 'success',
        userId: userId.toHexString(),
      });
    }
  }

  const cognito = await logoutUrl().catch(logFailure);
  const response = redirectTo(cognito ?? appUrl('/'));
  clearSessionId(response);
  return response;
}

function logFailure(error: unknown): null {
  logAuthEvent({
    event: 'logout',
    outcome: 'failure',
    reason: reasonCode(error),
  });
  return null;
}
