import { ObjectId } from 'mongodb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import getMongoClient from '@/lib/db/client';
import { createSession } from '@/lib/db/sessions';
import { testDatabase } from '../../../test/database';
import { getSession, looksSignedIn, requireUser, viewerId } from './session';

const jar = new Map<string, { value: string }>();
vi.mock('next/headers', () => ({ cookies: async () => jar }));

testDatabase();
beforeEach(() => jar.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test('someone with a session is signed in', async () => {
  const userId = new ObjectId();
  jar.set('session', { value: await createSession(userId) });

  expect(await getSession()).toMatchObject({ userId });
  expect(await looksSignedIn()).toBe(true);
  expect(await requireUser('/create')).toMatchObject({ userId });
});

test.each([
  ['no cookie', undefined],
  ['a made-up session ID', 'made-up'],
])('someone with %s is signed out', async (_, value) => {
  if (value) jar.set('session', { value });

  expect(await getSession()).toBeNull();
  expect(await looksSignedIn()).toBe(false);
  // Pages send them to sign in, and then back.
  await expect(requireUser('/create?a=1&b=2')).rejects.toMatchObject({
    digest: expect.stringContaining(
      ';/auth/login?returnTo=%2Fcreate%3Fa%3D1%26b%3D2;',
    ),
  });
});

test('without the sign-in settings, everyone is signed out', async () => {
  vi.stubEnv('APP_URL', '');

  expect(await getSession()).toBeNull();
});

test('a database failure only looks like being signed out', async () => {
  jar.set('session', { value: await createSession(new ObjectId()) });
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(await getMongoClient(), 'db').mockImplementation(() => {
    throw new Error('no database');
  });

  // Checks that protect something must be able to tell the difference.
  await expect(getSession()).rejects.toThrow('no database');
  await expect(requireUser('/create')).rejects.toThrow('no database');
  expect(await looksSignedIn()).toBe(false);
  expect(log).toHaveBeenCalledOnce();
});

test('viewerId says who is asking, or null', async () => {
  expect(await viewerId()).toBeNull();

  const userId = new ObjectId();
  jar.set('session', { value: await createSession(userId) });
  expect(await viewerId()).toEqual(userId);

  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(await getMongoClient(), 'db').mockImplementation(() => {
    throw new Error('no database');
  });
  expect(await viewerId()).toBeNull();
  expect(log).toHaveBeenCalledOnce();
});
