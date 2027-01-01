import type { ObjectId } from 'mongodb';

export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Character cap for a recipe's short description. Sized for a 2–3 sentence blurb
 * (the longest seed/sample description is ~122 chars). Single source of truth for
 * the create form's <TextArea maxLength>; mirrored in the DB validation schema
 * (src/models/recipe/schema/recipe-validation-schema.json → description.maxLength).
 */
export const DESCRIPTION_MAX_LENGTH = 280;

// Per-serving nutrition. Every field is individually optional, matching the DB
// validation schema (recipe-validation-schema.json → nutrition has no `required`).
export interface NutritionInfo {
  calories?: number;
  carbohydrates?: number;
  fat?: number;
  protein?: number;
  saturatedFat?: number;
  sodium?: number;
  sugar?: number;
}

export interface Ingredient {
  name: string;
  quantity: number;
  /** Optional: countable ingredients ("2 eggs", "1 banana") have no unit. */
  unit?: string;
  notes?: string;
}

export type RecipeVisibility = 'private' | 'public';

export type RecipeImage =
  | { source: 'upload'; key: string } // S3 object key for an uploaded image
  | { source: 'url'; url: string }; // externally hosted image URL (e.g. scraped from another site)

export interface Recipe {
  description: string;
  ingredients: Ingredient[];
  name: string;
  schemaVersion: number;
  servings: number;
  steps: string[];
  visibility: RecipeVisibility;
  /** Whose recipe it is: the `_id` of their record in `users`. */
  contributorId: ObjectId;
  image?: RecipeImage;
  /** Nutritional information per serving */
  nutrition?: NutritionInfo;
  preparationTimes?: {
    cook: number; // in minutes
    prep: number; // in minutes
    total: number; // in minutes
  };
  tags?: string[];
}

export type RecipeDocument = Recipe & { _id: ObjectId; createdAt: Date };

/**
 * A recipe as it's read for someone who may see it. It leaves the owner out, so that no
 * page or API answer can reveal it. A private one is always the viewer's own.
 */
export type VisibleRecipe = Omit<RecipeDocument, 'contributorId'>;

/**
 * A recipe as a caller supplies it for insertion. `submit()` owns `schemaVersion`
 * (and `createdAt`/`_id`), setting them after spreading the caller's object, so
 * requiring them here would be a fiction. It takes the owner separately, because that
 * comes from the session and never from the caller's data.
 */
export type RecipeInput = Omit<Recipe, 'schemaVersion' | 'contributorId'>;
