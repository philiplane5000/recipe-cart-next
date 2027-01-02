import { ObjectId } from 'mongodb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import getMongoClient from '@/lib/db/client';
import { createSession } from '@/lib/db/sessions';
import { CREATE_RECIPE_INITIAL_STATE } from '@/models/recipe/form';
import validator from '@/models/recipe/schema/recipe-validation-schema.json';
import { testDatabase } from '../../../test/database';
import { createRecipe } from './actions';

const jar = new Map<string, { value: string }>();
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const context = testDatabase();
beforeEach(() => jar.clear());
afterEach(() => vi.restoreAllMocks());

const userId = new ObjectId();
const signIn = async (now?: Date) =>
  jar.set('session', { value: await createSession(userId, now) });

const recipes = () => context.db.collection('recipes').find().toArray();

function save(fields: Record<string, string> = {}) {
  const form = new FormData();
  form.set('name', 'Galette');
  form.set('description', 'Tomatoes in pastry');
  form.set('servings', '4');
  form.set('ingredients.0.name', 'Tomatoes');
  form.set('ingredients.0.quantity', '6');
  form.set('steps.0', 'Bake it');
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return createRecipe(CREATE_RECIPE_INITIAL_STATE, form);
}

test('a signed-in person can save a recipe, and goes to its page', async () => {
  await signIn();

  const redirected = await save().catch((signal) => signal.digest);
  const [stored] = await recipes();
  expect(redirected).toMatch(
    new RegExp(`^NEXT_REDIRECT;\\w+;/recipes/${stored._id.toHexString()};`),
  );
  expect(await recipes()).toMatchObject([
    { name: 'Galette', servings: 4, contributorId: userId },
  ]);
});

test.each([
  ['left out', {}, 'private'],
  ['private', { visibility: 'private' }, 'private'],
  ['public', { visibility: 'public' }, 'public'],
])(
  'with visibility %s, the recipe is stored as %3$s',
  async (_, fields, stored) => {
    await signIn();

    await expect(save(fields)).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT'),
    });
    expect(await recipes()).toMatchObject([{ visibility: stored }]);
  },
);

test.each([
  ['nobody is signed in', () => {}],
  ['the session has expired', () => signIn(new Date('2020-01-01'))],
  ['the session is made up', () => jar.set('session', { value: 'made-up' })],
])('when %s, it saves nothing and asks them to sign in', async (_, arrange) => {
  await arrange();

  // An error and not a redirect, so that the recipe stays on screen.
  expect(await save()).toMatchObject({
    formError: expect.stringContaining('signed out'),
    needsSignIn: true,
  });
  expect(await recipes()).toEqual([]);
});

test.each([
  ['an empty form', {}, []],
  [
    'made-up fields',
    { __proto__: 'x', ingredients: 'not-an-array', evil: 'x', visibility: 'x' },
    ['visibility'],
  ],
])(
  '%s comes back with a message for each field',
  async (_, fields, alsoWrong) => {
    await signIn();
    await context.db.dropCollection('recipes');
    await context.db.createCollection('recipes', { validator });

    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    const { errors, needsSignIn } = await createRecipe(
      CREATE_RECIPE_INITIAL_STATE,
      form,
    );

    expect(Object.keys(errors).sort()).toEqual([
      'description',
      'ingredients',
      'name',
      'servings',
      'steps',
      ...alsoWrong,
    ]);
    expect(errors.servings).toBe('Servings must be at least 1.');
    expect(needsSignIn).toBeUndefined();
    expect(await recipes()).toEqual([]);
  },
);

test('a database failure isn’t mistaken for being signed out', async () => {
  await signIn();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(await getMongoClient(), 'db').mockImplementation(() => {
    throw new Error('no database');
  });

  const { formError, needsSignIn } = await save();
  expect(formError).toContain('Please try again');
  expect(needsSignIn).toBeUndefined();
  expect(log).toHaveBeenCalledOnce();
});
