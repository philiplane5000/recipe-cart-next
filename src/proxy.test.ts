import { NextRequest } from 'next/server';
import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch as proxyRunsFor,
} from 'next/experimental/testing/server';
import { expect, test } from 'vitest';
import nextConfig from '../next.config';
import { config, proxy } from './proxy';

const visit = (method: string, cookie = '') =>
  proxy(
    new NextRequest('http://localhost:3000/create?from=email', {
      method,
      headers: { cookie },
    }),
  );

const goesThrough = (response: Response) =>
  response.headers.get('x-middleware-next') === '1';

test('someone without a session cookie goes to sign in, then back to the same page', () => {
  const response = visit('GET');

  expect(getRedirectUrl(response)).toBe(
    'http://localhost:3000/auth/login?returnTo=%2Fcreate%3Ffrom%3Demail',
  );
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('someone with a session cookie goes through', () => {
  expect(goesThrough(visit('GET', 'session=anything'))).toBe(true);
});

test('a submitted form goes through, because a redirect would lose it', () => {
  expect(goesThrough(visit('POST'))).toBe(true);
});

test.each([
  ['/create', true],
  ['/', false],
  ['/auth/login', false], // Would be an endless redirect.
  ['/auth/callback', false],
  ['/api/recipes', false],
])('for %s it runs: %s', (url, runs) => {
  expect(proxyRunsFor({ config, nextConfig, url })).toBe(runs);
});
