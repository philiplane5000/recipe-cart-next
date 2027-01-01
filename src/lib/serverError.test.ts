import { expect, test, vi } from 'vitest';
import { serverError } from './serverError';

test('the caller learns nothing about the failure, and the log does', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});

  const response = serverError(new Error('connect ECONNREFUSED db.internal'));

  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain('db.internal');
  expect(log).toHaveBeenCalledWith('Error: connect ECONNREFUSED db.internal');
});
