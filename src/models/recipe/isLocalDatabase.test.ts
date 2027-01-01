import { MongoClient } from 'mongodb';
import { expect, test } from 'vitest';
import { isLocalDatabase } from './isLocalDatabase';

test.each([
  ['mongodb://localhost:27017', true],
  ['mongodb://user:password@127.0.0.1:27017/?authSource=admin', true],
  ['mongodb://[::1]:27017', true],
  ['mongodb+srv://user:password@cluster.example.com', false],
  ['mongodb://db.example.com:27017', false],
  // The name has to match exactly, and so does every host.
  ['mongodb://localhost.example.com:27017', false],
  ['mongodb://localhost:27017,db.example.com:27017', false],
  ['mongodb://localhost@db.example.com:27017', false],
])('%s is local: %s', (uri, expected) => {
  expect(isLocalDatabase(new MongoClient(uri))).toBe(expected);
});
