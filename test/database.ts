import type { Db } from 'mongodb';
import { afterAll, beforeEach } from 'vitest';
import getMongoClient, { getDb } from '@/lib/db/client';

/**
 * Gives a test file an empty database for each test, and removes it at the end.
 * Needs the local MongoDB: `docker compose up -d`.
 */
export function testDatabase(): { db: Db } {
  const context = {} as { db: Db };

  beforeEach(async () => {
    context.db = await getDb();
    if (!context.db.databaseName.endsWith('_test')) {
      throw new Error(`Refusing to empty "${context.db.databaseName}"`);
    }
    // Documents only. Dropping the collections would drop their indexes too.
    for (const { name } of await context.db.listCollections().toArray()) {
      await context.db.collection(name).deleteMany({});
    }
  });

  afterAll(async () => {
    await context.db?.dropDatabase();
    await (await getMongoClient()).close();
  });

  return context;
}
