import { NextResponse, type NextRequest } from 'next/server';
import { writeLoginAttempt } from '@/lib/auth/cookies';
import { logAuthEvent, reasonCode } from '@/lib/auth/log';
import { startLogin } from '@/lib/auth/oidc';
import { redirectTo, redirectToLoginError } from '@/lib/auth/redirects';
import { safeReturnTo } from '@/lib/auth/returnTo';

/** Starts a sign-in and sends the browser to Cognito's sign-in page. */
export async function GET(request: NextRequest) {
  // Next.js requests links in advance. Starting a sign-in for one of those would
  // replace the cookie of a sign-in already under way in another tab, so only a real
  // page visit counts. With an empty answer, Next.js makes one when the link is clicked.
  const destination = request.headers.get('sec-fetch-dest');
  if (destination && destination !== 'document') {
    return new NextResponse(null, { status: 204 });
  }

  const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo'));
  try {
    const { url, attempt } = await startLogin(returnTo);
    const response = redirectTo(url);
    writeLoginAttempt(response, attempt);
    return response;
  } catch (error) {
    logAuthEvent({
      event: 'login',
      outcome: 'failure',
      reason: reasonCode(error),
    });
    return redirectToLoginError(returnTo);
  }
}
