import { NextRequest, type NextResponse } from 'next/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createSession, findSession } from '@/lib/db/sessions';
import { findOrCreateUser } from '@/lib/db/users';
import { testDatabase } from '../../../test/database';
import { createFakeCognito, type Tampering } from '../../../test/fakeCognito';
import { GET as callback } from './callback/route';
import { GET as login } from './login/route';
import { POST as logout } from './logout/route';

const APP = 'http://localhost:3000';
const ISSUER = process.env.COGNITO_ISSUER!;
const ann = { issuer: ISSUER, subject: 'ann' };
const minutes = (count: number) => Math.floor(Date.now() / 1000) + count * 60;

const context = testDatabase();
const cognito = await createFakeCognito(ISSUER, 'test-client');
const logged: unknown[] = [];

beforeEach(() => {
  logged.length = 0;
  vi.stubGlobal('fetch', cognito.fetch);
  for (const method of ['info', 'warn', 'error', 'log'] as const) {
    vi.spyOn(console, method).mockImplementation((...line) => {
      logged.push(line);
    });
  }
});
afterEach(() => vi.unstubAllGlobals());

/** Just enough of a browser: it follows links and keeps cookies. */
function createBrowser(cookies: Record<string, string> = {}) {
  const visit = async (
    route: typeof login,
    url: string | URL,
    headers: Record<string, string> = {},
    method = 'GET',
  ): Promise<NextResponse> => {
    const cookie = Object.entries(cookies)
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
    const request = new NextRequest(url, {
      method,
      headers: { ...headers, cookie },
    });
    const response = await route(request);
    for (const { name, value } of response.cookies.getAll()) {
      if (value) cookies[name] = value;
      else delete cookies[name];
    }
    return response;
  };
  return { cookies, visit };
}

const location = (response: Response) => response.headers.get('location')!;

/** Goes all the way through a sign-in, with an ID token that may be tampered with. */
async function signIn(browser = createBrowser(), tampering?: Tampering) {
  const start = await browser.visit(
    login,
    `${APP}/auth/login?returnTo=/create`,
  );
  const back = cognito.signIn(location(start), tampering);
  return browser.visit(callback, back);
}

async function expectRefused(
  response: Response,
  browser: ReturnType<typeof createBrowser>,
  reason: string,
) {
  expect(new URL(location(response)).pathname).toBe('/auth/error');
  expect(browser.cookies).toEqual({});
  expect(await context.db.collection('sessions').countDocuments()).toBe(0);
  expect(JSON.stringify(logged)).toContain(reason);
}

test('signing in creates the user and a session, then returns to the page', async () => {
  const browser = createBrowser();
  const response = await signIn(browser);

  expect(location(response)).toBe(`${APP}/create`);
  expect(Object.keys(browser.cookies)).toEqual(['session']);
  const user = await findOrCreateUser(ann);
  expect(await findSession(browser.cookies.session)).toMatchObject({
    userId: user._id,
  });
});

test('Cognito is asked for an ID token only, with PKCE, state and nonce', async () => {
  const response = await createBrowser().visit(login, `${APP}/auth/login`);

  const { origin, pathname, searchParams } = new URL(location(response));
  expect(origin + pathname).toBe('https://login.test/oauth2/authorize');
  expect(Object.fromEntries(searchParams)).toEqual({
    client_id: 'test-client',
    response_type: 'code',
    scope: 'openid',
    redirect_uri: `${APP}/auth/callback`,
    code_challenge_method: 'S256',
    code_challenge: expect.stringMatching(/^[\w-]{43}$/),
    state: expect.stringMatching(/^[\w-]{43}$/),
    nonce: expect.stringMatching(/^[\w-]{43}$/),
  });
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('neither the database nor the log keeps tokens or the email', async () => {
  const browser = createBrowser();
  await signIn(browser);
  // openid-client attaches the token's claims to this failure.
  await signIn(createBrowser(), { claims: { nonce: 'wrong' } });

  const stored = await Promise.all(
    (await context.db.listCollections().toArray()).map(({ name }) =>
      context.db.collection(name).find().toArray(),
    ),
  );
  const everything = JSON.stringify([stored, logged]);
  expect(logged).toHaveLength(2);
  for (const secret of [
    'ann@example.com',
    'the-access-token',
    'the-refresh-token',
    'eyJ', // How every ID token starts.
    browser.cookies.session,
  ]) {
    expect(everything).not.toContain(secret);
  }
});

test.each<[string, Tampering, string]>([
  ['signed with another key', { forged: true }, 'OAUTH_INVALID_RESPONSE'],
  [
    'meant for another app',
    { claims: { aud: 'other-client' } },
    'OAUTH_JWT_CLAIM_COMPARISON_FAILED',
  ],
  [
    'from another issuer',
    { claims: { iss: 'https://cognito.test/other-pool' } },
    'OAUTH_JWT_CLAIM_COMPARISON_FAILED',
  ],
  [
    'issued for another sign-in',
    { claims: { nonce: 'wrong' } },
    'OAUTH_JWT_CLAIM_COMPARISON_FAILED',
  ],
  [
    'that has expired',
    { claims: { iat: minutes(-120), exp: minutes(-60) } },
    'OAUTH_JWT_TIMESTAMP_CHECK_FAILED',
  ],
  [
    'that is really an access token',
    { claims: { token_use: 'access' } },
    'WRONG_TOKEN_USE',
  ],
])('an ID token %s is refused', async (_, tampering, reason) => {
  const browser = createBrowser();
  const response = await signIn(browser, tampering);

  await expectRefused(response, browser, reason);
  expect(await context.db.collection('users').countDocuments()).toBe(0);
});

test('a callback URL from someone else’s sign-in is refused', async () => {
  // An attacker signs in, then gets the victim to open the attacker's callback URL.
  const attacker = await createBrowser().visit(login, `${APP}/auth/login`);
  const victim = createBrowser();
  await victim.visit(login, `${APP}/auth/login`);

  const response = await victim.visit(
    callback,
    cognito.signIn(location(attacker)),
  );

  await expectRefused(response, victim, 'OAUTH_INVALID_RESPONSE');
});

test('a callback without a login cookie is refused', async () => {
  const start = await createBrowser().visit(login, `${APP}/auth/login`);
  const browser = createBrowser();

  const response = await browser.visit(
    callback,
    cognito.signIn(location(start)),
  );

  await expectRefused(response, browser, 'NO_LOGIN_COOKIE');
});

test('cancelling on Cognito’s page leads to the error page', async () => {
  const browser = createBrowser();
  const start = await browser.visit(
    login,
    `${APP}/auth/login?returnTo=/create`,
  );
  const { searchParams } = new URL(location(start));
  const back = new URL(`${APP}/auth/callback?error=access_denied`);
  back.searchParams.set('state', searchParams.get('state')!);

  const response = await browser.visit(callback, back);

  await expectRefused(response, browser, 'access_denied');
  // "Try again" still leads to the page they wanted.
  expect(new URL(location(response)).searchParams.get('returnTo')).toBe(
    '/create',
  );
});

test('a session ID planted before sign-in is never signed in', async () => {
  const browser = createBrowser({ session: 'planted' });
  await signIn(browser);

  expect(browser.cookies.session).not.toBe('planted');
  expect(await findSession('planted')).toBeNull();
});

test('signing in again ends the previous session', async () => {
  const user = await findOrCreateUser(ann);
  const old = await createSession(user._id);
  await signIn(createBrowser({ session: old }));

  expect(await findSession(old)).toBeNull();
  expect(await context.db.collection('sessions').countDocuments()).toBe(1);
});

test('someone whose account is being deleted can’t sign in', async () => {
  const user = await findOrCreateUser(ann);
  await context.db
    .collection('users')
    .updateOne({ _id: user._id }, { $set: { status: 'deleting' } });

  const browser = createBrowser();
  const response = await signIn(browser);

  await expectRefused(response, browser, 'ACCOUNT_BEING_DELETED');
});

test('a prefetched link doesn’t start a sign-in', async () => {
  const browser = createBrowser({ login: 'under-way-in-another-tab' });
  const response = await browser.visit(login, `${APP}/auth/login`, {
    'sec-fetch-dest': 'empty',
  });

  expect(response.status).toBe(204);
  expect(browser.cookies.login).toBe('under-way-in-another-tab');
});

test('missing settings show the error page and name the setting in the log', async () => {
  vi.resetModules();
  vi.stubEnv('COGNITO_ISSUER', '');
  const { GET } = await import('./login/route');
  const response = await createBrowser().visit(GET, `${APP}/auth/login`);
  vi.unstubAllEnvs();

  expect(new URL(location(response)).pathname).toBe('/auth/error');
  expect(JSON.stringify(logged)).toContain('MISSING_COGNITO_ISSUER');
});

/** Presses "Sign out" on one of our own pages. */
const signOut = (browser: ReturnType<typeof createBrowser>, route = logout) =>
  browser.visit(
    route,
    `${APP}/auth/logout`,
    { 'sec-fetch-site': 'same-origin' },
    'POST',
  );

const COGNITO_LOGOUT = `https://login.test/logout?${new URLSearchParams({
  logout_uri: `${APP}/`,
  client_id: 'test-client',
})}`;

test('signing out ends the session here, then at Cognito', async () => {
  const browser = createBrowser();
  await signIn(browser);
  const sessionId = browser.cookies.session;
  const user = await findOrCreateUser(ann);

  const response = await signOut(browser);

  expect(location(response)).toBe(COGNITO_LOGOUT);
  expect(response.status).toBe(303); // Turns the POST into a GET.
  expect(browser.cookies).toEqual({});
  expect(await findSession(sessionId)).toBeNull();
  expect(JSON.stringify(logged.at(-1))).toContain(user._id.toHexString());
});

test('signing out leaves the same person’s other browsers signed in', async () => {
  const [laptop, phone] = [createBrowser(), createBrowser()];
  await signIn(laptop);
  await signIn(phone);

  await signOut(laptop);

  expect(await findSession(phone.cookies.session)).not.toBeNull();
});

test('someone already signed out still gets signed out of Cognito', async () => {
  const response = await signOut(createBrowser({ session: 'long-gone' }));

  expect(location(response)).toBe(COGNITO_LOGOUT);
});

test('another site can’t sign someone out', async () => {
  const browser = createBrowser();
  await signIn(browser);

  const response = await browser.visit(
    logout,
    `${APP}/auth/logout`,
    { 'sec-fetch-site': 'same-site' },
    'POST',
  );

  expect(response.status).toBe(403);
  expect(await findSession(browser.cookies.session)).not.toBeNull();
});

test('if the database fails, this browser is still signed out everywhere it can be', async () => {
  const browser = createBrowser();
  await signIn(browser);
  vi.resetModules();
  vi.doMock('@/lib/db/sessions', async (original) => ({
    ...(await original<object>()),
    deleteSession: () => Promise.reject(new Error('no database')),
  }));
  const { POST } = await import('./logout/route');
  vi.doUnmock('@/lib/db/sessions');

  const response = await signOut(browser, POST);

  expect(location(response)).toBe(COGNITO_LOGOUT);
  expect(browser.cookies).toEqual({});
  expect(JSON.stringify(logged.at(-1))).toContain('failure');
});

test('if Cognito can’t be reached, our own session still ends', async () => {
  const browser = createBrowser();
  await signIn(browser);
  const sessionId = browser.cookies.session;
  vi.resetModules(); // Forgets Cognito's addresses, as a restart would.
  const { POST } = await import('./logout/route');
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));

  const response = await signOut(browser, POST);

  expect(location(response)).toBe(`${APP}/`);
  expect(browser.cookies).toEqual({});
  expect(await findSession(sessionId)).toBeNull();
  expect(JSON.stringify(logged.at(-1))).toContain('failure');
});
