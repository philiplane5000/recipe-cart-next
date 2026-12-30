import { MongoClient, type Db } from 'mongodb';

if (!process.env.MONGODB_URI) {
  throw new Error('Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI;

if (!process.env.MONGODB_DB_NAME) {
  throw new Error('Missing environment variable: "MONGODB_DB_NAME"');
}

const dbName = process.env.MONGODB_DB_NAME;

if (!process.env.MONGODB_APP_NAME) {
  throw new Error('Missing environment variable: "MONGODB_APP_NAME"');
}

const options = {
  appName: process.env.MONGODB_APP_NAME,
  authSource: 'admin',
};

// Kept on globalThis so every copy of this module shares it: Next bundles pages and
// route handlers separately, and reloads modules in development.
const globalObject = globalThis as typeof globalThis & {
  _mongoClient?: MongoClient;
};

/**
 * Returns the one MongoDB client this server process uses, connected.
 *
 * Safe to call for every query: `connect()` does nothing when already connected, and
 * tries again if an earlier attempt failed.
 */
export default async function getMongoClient(): Promise<MongoClient> {
  globalObject._mongoClient ??= new MongoClient(uri, options);
  return globalObject._mongoClient.connect();
}

/**
 * Helper to get the Database instance
 * @returns the database instance directly
 */
export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(dbName);
}
