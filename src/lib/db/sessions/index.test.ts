import { ObjectId } from 'mongodb';
import { expect, test } from 'vitest';
import type { SessionDocument } from '@/models/session';
import { testDatabase } from '../../../../test/database';
import { createSession, deleteSession, findSession } from '.';

const context = testDatabase();
const sessions = () => context.db.collection<SessionDocument>('sessions');

const DAY = 24 * 60 * 60 * 1000;
// Far in the future, so MongoDB's own clean-up never deletes these mid-test.
const signedIn = new Date('2100-01-01T12:00:00Z');
const day = (days: number) => new Date(signedIn.getTime() + days * DAY);

test('the database never holds the ID that is in the cookie', async () => {
  const id = await createSession(new ObjectId());

  const stored = await sessions().findOne();
  expect(id).toHaveLength(43); // 32 random bytes
  expect(JSON.stringify(stored)).not.toContain(id);
});

test('a session is found by its ID and nothing else', async () => {
  const userId = new ObjectId();
  const id = await createSession(userId);
  const stored = await sessions().findOne();

  expect(await findSession(id)).toMatchObject({ userId });
  expect(await findSession('something-else')).toBeNull();
  // Someone who can read the database can't use what they find in it.
  expect(await findSession(stored!._id)).toBeNull();
});

test('an unused session ends after 14 days, even before MongoDB deletes it', async () => {
  const id = await createSession(new ObjectId(), signedIn);

  expect(await findSession(id, day(14))).toBeNull();
  expect(await sessions().countDocuments()).toBe(1);
});

test('using a session extends it, at most once a day', async () => {
  const id = await createSession(new ObjectId(), signedIn);

  expect((await findSession(id, day(0.5)))?.expiresAt).toEqual(day(14));
  expect((await findSession(id, day(2)))?.expiresAt).toEqual(day(16));
  expect((await sessions().findOne())?.expiresAt).toEqual(day(16));
});

test('a session ends 30 days after sign-in, however much it is used', async () => {
  const id = await createSession(new ObjectId(), signedIn);
  for (let used = 1; used < 30; used += 1) {
    expect(await findSession(id, day(used))).not.toBeNull();
  }

  expect((await sessions().findOne())?.expiresAt).toEqual(day(30));
  expect(await findSession(id, day(30))).toBeNull();
});

test('a deleted session is gone at once, and says whose it was', async () => {
  const userId = new ObjectId();
  const id = await createSession(userId);

  expect(await deleteSession(id)).toEqual(userId);
  expect(await findSession(id)).toBeNull();
  expect(await deleteSession(id)).toBeNull();
});

test('MongoDB is told to delete expired sessions', async () => {
  await createSession(new ObjectId());

  expect(await sessions().indexes()).toContainEqual(
    expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
  );
});
