import { expect, test, vi } from 'vitest';
import getMongoClient from '.';
import { testDatabase } from '../../../../test/database';

testDatabase();

test('production reuses one client instead of opening one per call', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect(await getMongoClient()).toBe(await getMongoClient());
  vi.unstubAllEnvs();
});
