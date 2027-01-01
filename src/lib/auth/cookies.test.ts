import { NextRequest, NextResponse } from 'next/server';
import { afterEach, expect, test, vi } from 'vitest';
import { clearSessionId, readLoginAttempt, writeSessionId } from './cookies';

afterEach(() => vi.unstubAllEnvs());

function sessionCookieFor(appUrl: string) {
  vi.stubEnv('APP_URL', appUrl);
  const response = new NextResponse();
  writeSessionId(response, 'abc');
  return response.headers.get('set-cookie');
}

test('over HTTPS the session cookie gets every protection', () => {
  const cookie = sessionCookieFor('https://recipes.example.com');

  expect(cookie).toMatch(/^__Host-session=abc;/);
  expect(cookie).toMatch(/; Secure/);
  expect(cookie).toMatch(/; HttpOnly/);
  expect(cookie).toMatch(/; SameSite=lax/i);
  expect(cookie).toMatch(/Path=\//);
  expect(cookie).not.toMatch(/Domain/i); // __Host- cookies can't have one
});

test('on http://localhost it goes without the prefix and Secure', () => {
  const cookie = sessionCookieFor('http://localhost:3000');

  expect(cookie).toMatch(/^session=abc;/);
  expect(cookie).not.toMatch(/Secure/);
  expect(cookie).toMatch(/; HttpOnly/);
});

test('clearing the session cookie matches it exactly, or browsers would keep it', () => {
  vi.stubEnv('APP_URL', 'https://recipes.example.com');
  const response = new NextResponse();
  clearSessionId(response);
  const cookie = response.headers.get('set-cookie');

  expect(cookie).toMatch(/^__Host-session=;/);
  expect(cookie).toMatch(/Max-Age=0/);
  expect(cookie).toMatch(/Path=\//);
  expect(cookie).toMatch(/; Secure/);
});

const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const complete = { state: 's', nonce: 'n', codeVerifier: 'v' };

test.each([
  ['not base64 JSON', 'nonsense'],
  ['not an object', encode(null)],
  ['missing a value', encode({ state: 's', nonce: 'n' })],
  ['the wrong type', encode({ ...complete, state: 1 })],
  ['an empty state', encode({ ...complete, state: '' })],
])('a login cookie that is %s is ignored', (_, value) => {
  const request = new NextRequest('http://localhost:3000/auth/callback', {
    headers: { cookie: `login=${value}` },
  });
  expect(readLoginAttempt(request)).toBeNull();
});

test('a page on another site is not accepted from the login cookie either', () => {
  const value = encode({ ...complete, returnTo: 'https://evil.com' });
  const request = new NextRequest('http://localhost:3000/auth/callback', {
    headers: { cookie: `login=${value}` },
  });
  expect(readLoginAttempt(request)).toEqual({ ...complete, returnTo: '/' });
});
