import type { Collection, Document, IndexDescription } from 'mongodb';

const ready = new Map<string, Promise<string[]>>();

/**
 * Returns a collection once its indexes exist, creating them on first use.
 *
 * Sign-in relies on them: without the unique index, one person could end up with two
 * accounts. Doing this here means no database can be used before they're in place.
 * Creating an index that already exists does nothing.
 */
export async function withIndexes<T extends Document>(
  collection: Collection<T>,
  indexes: IndexDescription[],
): Promise<Collection<T>> {
  const name = collection.namespace;
  let creating = ready.get(name);
  if (!creating) {
    creating = collection.createIndexes(indexes);
    ready.set(name, creating);
    // If it failed, let the next call try again.
    creating.catch(() => ready.delete(name));
  }
  await creating;
  return collection;
}
