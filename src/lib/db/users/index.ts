import { MongoServerError } from 'mongodb';
import { getDb } from '@/lib/db/client';
import { withIndexes } from '@/lib/db/withIndexes';
import { USER_SCHEMA_VERSION } from '@/models/user';
import type { UserDocument, UserIdentity } from '@/models/user';

const DUPLICATE_KEY = 11000;

const usersCollection = async () =>
  withIndexes((await getDb()).collection<UserDocument>('users'), [
    { key: { 'identity.issuer': 1, 'identity.subject': 1 }, unique: true },
  ]);

/**
 * Returns the user with this identity, creating the record on their first sign-in.
 *
 * Safe if someone's first sign-in arrives twice at once. The unique index lets only
 * one insert succeed, and the other call reads the record that won.
 */
export async function findOrCreateUser({
  issuer,
  subject,
}: UserIdentity): Promise<UserDocument> {
  const users = await usersCollection();
  // An upsert copies these two fields into the new record, so `identity` isn't
  // repeated in $setOnInsert. MongoDB would reject it as a conflict.
  const identity = { 'identity.issuer': issuer, 'identity.subject': subject };

  let user: UserDocument | null;
  try {
    user = await users.findOneAndUpdate(
      identity,
      {
        $setOnInsert: {
          status: 'active',
          schemaVersion: USER_SCHEMA_VERSION,
          createdAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
  } catch (reason) {
    const lostTheRace =
      reason instanceof MongoServerError && reason.code === DUPLICATE_KEY;
    if (!lostTheRace) throw reason;
    user = await users.findOne(identity);
  }

  if (!user) throw new Error('The user record was not created');
  return user;
}
