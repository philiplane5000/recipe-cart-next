import type { MongoClient } from 'mongodb';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Whether every server a client would connect to is this machine. Reads the client's
 * settings, so it doesn't connect to anything.
 */
export function isLocalDatabase({ options }: MongoClient): boolean {
  // An Atlas `mongodb+srv://` address has no hosts until it's looked up.
  if (options.srvHost || options.hosts.length === 0) return false;
  return options.hosts.every(({ host }) => LOCAL_HOSTS.includes(host ?? ''));
}
