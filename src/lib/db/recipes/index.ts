import type { Filter, InsertOneResult, ObjectId, WithoutId } from 'mongodb';
import { getDb } from '@/lib/db/client';
import { CURRENT_SCHEMA_VERSION } from '@/models/recipe';
import type {
  RecipeDocument,
  RecipeInput,
  VisibleRecipe,
} from '@/models/recipe';

/**
 * Inserts a recipe into the recipes collection.
 *
 * Deliberately performs **no validation**. The collection's `$jsonSchema` is the
 * single authority, so a bad document must reach it and be refused with a code-121
 * error that `describeDocumentValidationFailure` can explain. An early guard here
 * would throw a plain Error instead, which callers can only report as a 500.
 *
 * `contributorId`, `schemaVersion` and `createdAt` are set AFTER the spread, so a
 * caller's data cannot supply them.
 *
 * @returns the result of the insert operation
 * @throws a code-121 error when the document fails collection validation
 * @throws {writeError | writeConcernError} If the insert fails due to errors w/ write or write concern
 * @param recipe
 * @param contributorId who the recipe belongs to: `userId` from the session
 */
export async function submit(
  recipe: RecipeInput,
  contributorId: ObjectId,
): Promise<InsertOneResult<RecipeDocument>> {
  const db = await getDb();
  return db.collection<WithoutId<RecipeDocument>>('recipes').insertOne({
    ...recipe,
    contributorId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: new Date(),
  });
}

// Every read below says in its query who may see the result, and none returns the owner.
// Keep it that way: don't add a read that leaves the decision to its caller.

const withoutOwner = { projection: { contributorId: 0 } } as const;

const recipesCollection = async () =>
  (await getDb()).collection<RecipeDocument>('recipes');

/**
 * Lists every public recipe, plus the viewer's own private ones.
 * @param viewerId who is asking, or null if they're signed out
 */
export async function listVisible(
  viewerId: ObjectId | null,
): Promise<VisibleRecipe[]> {
  const visible: Filter<RecipeDocument> = viewerId
    ? { $or: [{ visibility: 'public' }, { contributorId: viewerId }] }
    : { visibility: 'public' };

  const recipes = await recipesCollection();
  return recipes.find<VisibleRecipe>(visible, withoutOwner).toArray();
}

/** Finds a public recipe. Returns null if there's none, or if it's private. */
export async function fetchPublic(id: ObjectId): Promise<VisibleRecipe | null> {
  const recipes = await recipesCollection();
  return recipes.findOne<VisibleRecipe>(
    { _id: id, visibility: 'public' },
    withoutOwner,
  );
}

/** Finds one of this person's recipes. Returns null if it's someone else's. */
export async function fetchOwned(
  id: ObjectId,
  ownerId: ObjectId,
): Promise<VisibleRecipe | null> {
  const recipes = await recipesCollection();
  return recipes.findOne<VisibleRecipe>(
    { _id: id, contributorId: ownerId },
    withoutOwner,
  );
}

/**
 * Deletes one of this person's recipes.
 * @returns false if there's no such recipe, or if it's someone else's
 */
export async function deleteOwned(
  id: ObjectId,
  ownerId: ObjectId,
): Promise<boolean> {
  const recipes = await recipesCollection();
  const result = await recipes.deleteOne({ _id: id, contributorId: ownerId });
  return result.deletedCount === 1;
}
