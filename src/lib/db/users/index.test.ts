import { expect, test } from 'vitest';
import { testDatabase } from '../../../../test/database';
import { findOrCreateUser } from '.';

const context = testDatabase();
const ann = { issuer: 'https://cognito.test/pool', subject: 'ann' };

test('the first sign-in creates a user, and the next one finds it', async () => {
  const first = await findOrCreateUser(ann);
  const second = await findOrCreateUser(ann);

  expect(first).toMatchObject({ identity: ann, status: 'active' });
  expect(second).toEqual(first);
});

test('20 simultaneous first sign-ins create one user', async () => {
  const users = await Promise.all(
    Array.from({ length: 20 }, () => findOrCreateUser(ann)),
  );

  expect(new Set(users.map((user) => user._id.toHexString())).size).toBe(1);
  expect(await context.db.collection('users').countDocuments()).toBe(1);
});

test('the database itself refuses a second record for the same person', async () => {
  const { _id, ...copy } = await findOrCreateUser(ann);

  await expect(
    context.db.collection('users').insertOne(copy),
  ).rejects.toMatchObject({ code: 11000 });
  expect(_id).toBeDefined();
});

test('the same subject from another issuer is another person', async () => {
  const user = await findOrCreateUser(ann);
  const other = await findOrCreateUser({
    ...ann,
    issuer: 'https://other.test',
  });

  expect(other._id).not.toEqual(user._id);
});
