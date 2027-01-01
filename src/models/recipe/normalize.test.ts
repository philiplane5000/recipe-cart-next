import { expect, test } from 'vitest';
import { normalizeRecipeBody } from './normalize';

test('what the server decides can’t be supplied', () => {
  expect(
    normalizeRecipeBody({
      _id: 'x',
      contributorId: 'someone else',
      createdAt: 'x',
      schemaVersion: 99,
      name: ' Galette ',
      description: 'Tomatoes in pastry',
      visibility: 'public',
    }),
  ).toEqual({
    name: 'Galette',
    description: 'Tomatoes in pastry',
    visibility: 'public',
  });
});

test.each([undefined, null])(
  'a recipe with visibility %s is private',
  (visibility) => {
    expect(normalizeRecipeBody({ visibility })).toMatchObject({
      visibility: 'private',
    });
  },
);
