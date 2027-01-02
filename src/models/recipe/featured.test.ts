import { ObjectId } from 'mongodb';
import { expect, test } from 'vitest';
import type { RecipeVisibility, VisibleRecipe } from '@/models/recipe';
import { pickFeatured } from './featured';

const recipes = (...visibilities: RecipeVisibility[]) =>
  visibilities.map(
    (visibility) => ({ _id: new ObjectId(), visibility }) as VisibleRecipe,
  );

test('the featured recipe is always public, and the others keep their order', () => {
  const all = recipes('private', 'public', 'private', 'public');

  // It's random, so try often enough to catch a private one.
  for (let i = 0; i < 200; i++) {
    const { featured, rest } = pickFeatured(all);
    expect(featured?.visibility).toBe('public');
    expect(rest).toEqual(all.filter((recipe) => recipe !== featured));
  }
});

test('without a public recipe, nothing is featured', () => {
  const all = recipes('private', 'private');

  expect(pickFeatured(all)).toEqual({ featured: undefined, rest: all });
  expect(pickFeatured([])).toEqual({ featured: undefined, rest: [] });
});
