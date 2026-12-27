'use client';
import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'recipe-cart:favorites';

/** Same-tab subscribers: the browser's `storage` event only reaches other tabs. */
const listeners = new Set<() => void>();

function readFavorites(): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '[]',
    );
    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    // Storage blocked, or a value we didn't write: treat as no favorites.
    return [];
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/**
 * Whether a recipe is a favorite, and a function to flip it.
 *
 * Favorites live in this browser's localStorage because there are no user accounts
 * to attach them to yet. When there are, this hook is the one place to swap in a
 * server-backed store. The server always renders "not a favorite"; React corrects
 * it right after hydration.
 */
export function useFavorite(recipeId: string) {
  const isFavorite = useSyncExternalStore(
    subscribe,
    () => readFavorites().includes(recipeId),
    () => false,
  );

  const toggleFavorite = useCallback(() => {
    const favorites = readFavorites();
    const next = favorites.includes(recipeId)
      ? favorites.filter((id) => id !== recipeId)
      : [...favorites, recipeId];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not saved, so the button keeps showing the state that is actually stored.
      return;
    }
    listeners.forEach((listener) => listener());
  }, [recipeId]);

  return { isFavorite, toggleFavorite };
}
