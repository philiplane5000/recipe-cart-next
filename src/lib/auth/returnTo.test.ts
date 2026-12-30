import { expect, test } from 'vitest';
import { safeReturnTo } from './returnTo';

test.each(['/', '/create', '/recipes/1?tab=method#step-2', '/a%2Fb'])(
  'keeps %s',
  (page) => {
    expect(safeReturnTo(page)).toBe(page);
  },
);

test.each([
  ['nothing', null],
  ['another site', 'https://evil.com'],
  ['a script', 'javascript:alert(1)'],
  ['a relative path', 'create'],
  ['two slashes', '//evil.com'],
  ['another site’s page', '//evil.com/create'],
  ['a backslash', '/\\evil.com'],
  ['a tab, which browsers skip', '/\t/evil.com'],
  ['dots that resolve to two slashes', '/.//evil.com'],
  ['a parent folder that does the same', '/a/..//evil.com'],
  ['a sign-in route', '/auth/login'],
  ['a sign-in route in disguise', '/x/../auth/login'],
  ['something too long for a cookie', `/${'a'.repeat(1000)}`],
])('turns %s into the home page', (_, value) => {
  expect(safeReturnTo(value)).toBe('/');
});
