import 'server-only';
import { ObjectId } from 'mongodb';
import { cache } from 'react';
import { getSession } from '@/lib/auth/session';
import { fetchOwned, fetchPublic } from '@/lib/db/recipes';
import type { VisibleRecipe } from '@/models/recipe';

/**
 * Returns a recipe if whoever sent this request may see it. Otherwise it returns null,
 * and the caller can't tell a private recipe from one that doesn't exist.
 *
 * It throws if the database can't be reached, so an outage is never mistaken for a
 * missing recipe. The session is looked up only if the recipe isn't public, so public
 * recipes don't depend on it.
 *
 * `cache` lets a page and its `generateMetadata` share the work.
 */
export const getRecipe = cache(
  async (id: string): Promise<VisibleRecipe | null> => {
    // No stored recipe can have a malformed ID.
    if (!ObjectId.isValid(id)) return null;
    const recipeId = new ObjectId(id);

    const recipe = await fetchPublic(recipeId);
    if (recipe) return recipe;

    const session = await getSession();
    return session ? fetchOwned(recipeId, session.userId) : null;
  },
);
