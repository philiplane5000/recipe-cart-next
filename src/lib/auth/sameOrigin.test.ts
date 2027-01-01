import { expect, test } from 'vitest';
import { isSameOrigin } from './sameOrigin';

const from = (headers: Record<string, string>) =>
  isSameOrigin(
    new Request('http://localhost:3000/auth/logout', {
      method: 'POST',
      headers,
    }),
  );

test.each([
  ['one of our pages', { 'sec-fetch-site': 'same-origin' }],
  [
    'one of our pages, in an older browser',
    { origin: 'http://localhost:3000' },
  ],
])('a request from %s is accepted', (_, headers) => {
  expect(from(headers)).toBe(true);
});

test.each<[string, Record<string, string>]>([
  ['another site', { 'sec-fetch-site': 'cross-site' }],
  ['another subdomain of ours', { 'sec-fetch-site': 'same-site' }],
  ['nowhere, such as a bookmark', { 'sec-fetch-site': 'none' }],
  ['another site, in an older browser', { origin: 'https://evil.com' }],
  ['another port', { origin: 'http://localhost:4000' }],
  ['a sandboxed page', { origin: 'null' }],
  ['a script that says nothing', {}],
  [
    'another site, with our address in Origin',
    { 'sec-fetch-site': 'cross-site', origin: 'http://localhost:3000' },
  ],
])('a request from %s is refused', (_, headers) => {
  expect(from(headers)).toBe(false);
});
