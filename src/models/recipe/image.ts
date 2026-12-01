import type { RecipeImage } from '@/models/recipe';

/**
 * The URL to render for a recipe's image, or null when there is nothing to show.
 *
 * Only externally hosted (`source: 'url'`) images resolve today. Uploaded images
 * carry an S3 object key with no resolver yet, so they render as "no image" — this
 * is the one place to add that resolution when uploads land.
 */
export function recipeImageUrl(image?: RecipeImage): string | null {
  return image?.source === 'url' ? image.url : null;
}
