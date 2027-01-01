import { MongoClient } from 'mongodb';
import type { TestProject } from 'vitest/node';

/** Stops early with a clear message if MongoDB isn't running. */
export default async function requireMongo({ config }: TestProject) {
  let client: MongoClient | undefined;
  try {
    client = new MongoClient(config.env.MONGODB_URI ?? '', {
      serverSelectionTimeoutMS: 2000,
    });
    await client.connect();
  } catch (cause) {
    throw new Error(
      'The tests need MongoDB. Set MONGODB_URI in .env.local, then run "docker compose up -d".',
      { cause },
    );
  } finally {
    await client?.close();
  }
}
