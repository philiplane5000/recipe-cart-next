import { expect, test } from 'vitest';
import { preferredLanguage } from './preferredLanguage';

test.each([
  ['en-US,en;q=0.9', 'en-US'],
  ['fr;q=0.8', 'fr'],
  ['ar', 'ar'],
  // Node's fetch sends this, and it used to crash every page.
  ['*', 'en-US'],
  ['*, he;q=0.5', 'he'],
  ['x', 'en-US'],
  ['not a language', 'en-US'],
  ['', 'en-US'],
  [null, 'en-US'],
])('%j gives %s', (header, expected) => {
  expect(preferredLanguage(header)).toBe(expected);
});
