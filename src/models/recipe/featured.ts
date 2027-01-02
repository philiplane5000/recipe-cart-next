import type { VisibleRecipe } from '@/models/recipe';

/**
 * Picks the home page's featured recipe at random, and returns the others in order.
 *
 * Only a public recipe is featured, so nobody's own private one fills the top of the page.
 *
 * Random is a placeholder rule, and works because the page renders on every request. If
 * it's ever cached, the pick will freeze until the cache is refreshed.
 */
export function pickFeatured(recipes: VisibleRecipe[]): {
  featured: VisibleRecipe | undefined;
  rest: VisibleRecipe[];
} {
  const candidates = recipes.filter(
    ({ visibility }) => visibility === 'public',
  );
  const featured = candidates[Math.floor(Math.random() * candidates.length)];
  return { featured, rest: recipes.filter((recipe) => recipe !== featured) };
}
