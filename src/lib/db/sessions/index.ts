import { createHash, randomBytes } from 'node:crypto';
import type { ObjectId } from 'mongodb';
import { getDb } from '@/lib/db/client';
import { withIndexes } from '@/lib/db/withIndexes';
import {
  ABSOLUTE_LIFETIME,
  IDLE_LIFETIME,
  type SessionDocument,
} from '@/models/session';

const DAY = 24 * 60 * 60 * 1000;

const hash = (id: string) => createHash('sha256').update(id).digest('hex');

const after = (date: Date, milliseconds: number) =>
  new Date(date.getTime() + milliseconds);

const sessionsCollection = async () =>
  withIndexes((await getDb()).collection<SessionDocument>('sessions'), [
    // Has MongoDB delete each session once its expiresAt has passed.
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ]);

/** Starts a session and returns its ID, which goes in the cookie and nowhere else. */
export async function createSession(
  userId: ObjectId,
  now = new Date(),
): Promise<string> {
  const id = randomBytes(32).toString('base64url');
  const sessions = await sessionsCollection();
  await sessions.insertOne({
    _id: hash(id),
    userId,
    createdAt: now,
    expiresAt: after(now, IDLE_LIFETIME),
    absoluteExpiresAt: after(now, ABSOLUTE_LIFETIME),
  });
  return id;
}

/** Returns the session with this ID and keeps it alive, or null if it has ended. */
export async function findSession(
  id: string,
  now = new Date(),
): Promise<SessionDocument | null> {
  const sessions = await sessionsCollection();
  // The date is checked here too, because MongoDB can take a while to delete an
  // expired session.
  const session = await sessions.findOne({
    _id: hash(id),
    expiresAt: { $gt: now },
  });
  if (!session) return null;

  const expiresAt = new Date(
    Math.min(
      after(now, IDLE_LIFETIME).getTime(),
      session.absoluteExpiresAt.getTime(),
    ),
  );
  // At most once a day, so that most page views don't cause a write.
  if (expiresAt.getTime() - session.expiresAt.getTime() >= DAY) {
    await sessions.updateOne({ _id: session._id }, { $set: { expiresAt } });
    return { ...session, expiresAt };
  }
  return session;
}

/** Ends a session. Returns whose it was, or null if it had already ended. */
export async function deleteSession(id: string): Promise<ObjectId | null> {
  const sessions = await sessionsCollection();
  const session = await sessions.findOneAndDelete({ _id: hash(id) });
  return session?.userId ?? null;
}
