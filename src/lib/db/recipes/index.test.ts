import { ObjectId } from 'mongodb';
import { expect, test } from 'vitest';
import { describeDocumentValidationFailure } from '@/lib/db/documentValidation';
import type { RecipeInput } from '@/models/recipe';
import validator from '@/models/recipe/schema/recipe-validation-schema.json';
import { testDatabase } from '../../../../test/database';
import {
  deleteOwned,
  fetchOwned,
  fetchPublic,
  listVisible,
  submit,
} from './index';

const context = testDatabase();

const ann = new ObjectId();
const ben = new ObjectId();

const recipe = (fields: Partial<RecipeInput> = {}): RecipeInput => ({
  name: 'Galette',
  description: 'Tomatoes in pastry',
  servings: 4,
  visibility: 'private',
  ingredients: [{ name: 'Tomatoes', quantity: 6 }],
  steps: ['Bake it'],
  ...fields,
});

test('the database refuses a recipe without an owner', async () => {
  await context.db.dropCollection('recipes');
  await context.db.createCollection('recipes', { validator });

  await submit(recipe(), ann);
  const refused = await submit(
    recipe(),
    undefined as unknown as ObjectId,
  ).catch(describeDocumentValidationFailure);

  expect(refused).toMatchObject([{ path: 'contributorId' }]);
  expect(await context.db.collection('recipes').countDocuments()).toBe(1);
});

/** Ann and Ben each have a public and a private recipe. Returns their IDs by name. */
async function saveFour() {
  const ids: Record<string, ObjectId> = {};
  for (const [person, owner] of Object.entries({ ann, ben })) {
    for (const visibility of ['public', 'private'] as const) {
      const name = `${person} ${visibility}`;
      const saved = await submit(recipe({ name, visibility }), owner);
      ids[name] = saved.insertedId;
    }
  }
  return ids;
}

test.each([
  ['Ann', ann, ['ann private', 'ann public', 'ben public']],
  ['Ben', ben, ['ann public', 'ben private', 'ben public']],
  ['someone new', new ObjectId(), ['ann public', 'ben public']],
  ['a signed-out visitor', null, ['ann public', 'ben public']],
])('%s sees public recipes and their own', async (_, viewer, expected) => {
  await saveFour();

  const visible = await listVisible(viewer);
  expect(visible.map(({ name }) => name).sort()).toEqual(expected);
  for (const found of visible)
    expect(found).not.toHaveProperty('contributorId');
});

test('a single recipe is found only as public or by its owner', async () => {
  const ids = await saveFour();

  const annsPublic = await fetchPublic(ids['ann public']);
  expect(annsPublic).toMatchObject({ name: 'ann public' });
  expect(annsPublic).not.toHaveProperty('contributorId');
  expect(await fetchPublic(ids['ann private'])).toBeNull();

  const annsPrivate = await fetchOwned(ids['ann private'], ann);
  expect(annsPrivate).toMatchObject({ name: 'ann private' });
  expect(annsPrivate).not.toHaveProperty('contributorId');
  expect(await fetchOwned(ids['ann private'], ben)).toBeNull();
});

test('only the owner can delete a recipe', async () => {
  const ids = await saveFour();

  expect(await deleteOwned(ids['ann public'], ben)).toBe(false);
  expect(await deleteOwned(ids['ann private'], ben)).toBe(false);
  expect(await listVisible(ann)).toHaveLength(3);

  expect(await deleteOwned(ids['ann private'], ann)).toBe(true);
  expect(await fetchOwned(ids['ann private'], ann)).toBeNull();
});
