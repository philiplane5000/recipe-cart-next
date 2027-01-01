import { ObjectId } from 'mongodb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import getMongoClient from '@/lib/db/client';
import { submit } from '@/lib/db/recipes';
import { createSession } from '@/lib/db/sessions';
import { getRecipe } from '@/lib/recipes';
import type { RecipeVisibility } from '@/models/recipe';
import { testDatabase } from '../../../../test/database';
import { DELETE, GET as GET_ONE } from './[id]/route';
import { GET as GET_ALL, POST } from './route';

const jar = new Map<string, { value: string }>();
vi.mock('next/headers', () => ({ cookies: async () => jar }));

const context = testDatabase();
beforeEach(() => jar.clear());
afterEach(() => vi.restoreAllMocks());

const ann = new ObjectId();
const ben = new ObjectId();
const signIn = async (userId: ObjectId) =>
  jar.set('session', { value: await createSession(userId) });

const body = {
  name: 'Galette',
  description: 'Tomatoes in pastry',
  servings: 4,
  ingredients: [{ name: 'Tomatoes', quantity: 6 }],
  steps: ['Bake it'],
};
const save = async (owner: ObjectId, visibility: RecipeVisibility) =>
  (await submit({ ...body, visibility }, owner)).insertedId.toHexString();

const request = (method: string, content?: string, site = 'same-origin') =>
  new Request('http://localhost:3000/api/recipes', {
    method,
    body: content,
    headers: { 'sec-fetch-site': site },
  });
const withId = (id: string) => ({ params: Promise.resolve({ id }) });
const getOne = (id: string) => GET_ONE(request('GET'), withId(id));
const remove = (id: string, site?: string) =>
  DELETE(request('DELETE', undefined, site), withId(id));
const create = (content: string, site?: string) =>
  POST(request('POST', content, site));

const stored = () => context.db.collection('recipes').find().toArray();

/** Makes looking up sessions fail, and leaves the recipes alone. */
async function breakSessions() {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const client = await getMongoClient();
  const open = client.db.bind(client);
  vi.spyOn(client, 'db').mockImplementation((...args) => {
    const db = open(...args);
    const collection = db.collection.bind(db);
    db.collection = ((name: string) => {
      if (name === 'sessions') throw new Error('no sessions');
      return collection(name);
    }) as typeof db.collection;
    return db;
  });
}

test('only the owner can read a private recipe, and nobody else can tell it exists', async () => {
  const id = await save(ann, 'private');
  const unknown = await getOne('0'.repeat(24));
  const missing = [unknown.status, await unknown.text()];
  expect(missing[0]).toBe(404);

  const signedOut = await getOne(id);
  expect([signedOut.status, await signedOut.text()]).toEqual(missing);

  await signIn(ben);
  const someoneElse = await getOne(id);
  expect([someoneElse.status, await someoneElse.text()]).toEqual(missing);

  await signIn(ann);
  const owner = await getOne(id);
  expect(owner.status).toBe(200);
  const recipe = await owner.json();
  expect(recipe).toMatchObject({ _id: id, visibility: 'private' });
  expect(recipe).not.toHaveProperty('contributorId');
});

test('a malformed ID is a 400 when reading', async () => {
  expect((await getOne('not-an-id')).status).toBe(400);
  expect(await getRecipe('not-an-id')).toBeNull();
});

test('the list has public recipes and the caller’s own', async () => {
  const shared = await save(ann, 'public');
  const anns = await save(ann, 'private');
  const list = async () => {
    const recipes = await (await GET_ALL()).json();
    for (const recipe of recipes) {
      expect(recipe).not.toHaveProperty('contributorId');
    }
    return recipes.map(({ _id }: { _id: string }) => _id);
  };

  expect(await list()).toEqual([shared]);
  await signIn(ben);
  expect(await list()).toEqual([shared]);
  await signIn(ann);
  expect(await list()).toEqual([shared, anns]);
});

test('if sessions can’t be looked up, public recipes still work and private ones are an error', async () => {
  const shared = await save(ann, 'public');
  const anns = await save(ann, 'private');
  await signIn(ann);
  await breakSessions();

  expect((await getOne(shared)).status).toBe(200);
  expect(await (await GET_ALL()).json()).toHaveLength(1);
  // Not a 404, which would tell the owner that it's gone.
  expect((await getOne(anns)).status).toBe(500);
  await expect(getRecipe(anns)).rejects.toThrow('no sessions');
  // Not a 401 either.
  expect((await create(JSON.stringify(body))).status).toBe(500);
  expect((await remove(anns)).status).toBe(500);
  expect(await stored()).toHaveLength(2);
});

test('a created recipe belongs to the caller, whoever the body names', async () => {
  await signIn(ann);

  const response = await create(
    JSON.stringify({ ...body, contributorId: ben.toHexString() }),
  );

  expect(response.status).toBe(201);
  expect(await stored()).toMatchObject([
    { contributorId: ann, visibility: 'private' },
  ]);
});

test.each(['cross-site', 'same-site'])(
  'a %s request can’t create or delete anything',
  async (site) => {
    const id = await save(ann, 'public');
    await signIn(ann);

    expect((await create(JSON.stringify(body), site)).status).toBe(403);
    expect((await remove(id, site)).status).toBe(403);
    expect(await stored()).toHaveLength(1);
  },
);

test('signed out, creating and deleting are a 401 before anything else is checked', async () => {
  const id = await save(ann, 'public');

  expect((await create(JSON.stringify(body))).status).toBe(401);
  expect((await create('not json')).status).toBe(401);
  expect((await remove(id)).status).toBe(401);
  expect((await remove('not-an-id')).status).toBe(401);
  expect(await stored()).toHaveLength(1);
});

test('only the owner can delete a recipe', async () => {
  const shared = await save(ann, 'public');
  const anns = await save(ann, 'private');

  await signIn(ben);
  expect((await remove(shared)).status).toBe(404);
  expect((await remove(anns)).status).toBe(404);
  expect(await stored()).toHaveLength(2);

  await signIn(ann);
  expect((await remove(anns)).status).toBe(204);
  expect((await remove(anns)).status).toBe(404);
  expect((await remove('not-an-id')).status).toBe(400);
  expect((await create('not json')).status).toBe(400);
  expect(await stored()).toMatchObject([{ visibility: 'public' }]);
});
