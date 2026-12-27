'use client';
import { Heart } from 'lucide-react';
import { useFavorite } from '@/lib/favorites/useFavorite';
import { Button } from '@/ui/components/atoms/Button';

interface FavoriteButtonProps {
  recipeId: string;
}

/**
 * Adds a recipe to, or removes it from, the visitor's favorites. The label names
 * the action, so there is deliberately no `aria-pressed`: together they would
 * announce "Remove from Favorites, pressed".
 */
export function FavoriteButton({ recipeId }: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorite(recipeId);

  return (
    <Button
      variant={isFavorite ? 'coral-strong' : 'primary'}
      onPress={toggleFavorite}
      className="self-start"
    >
      <Heart
        aria-hidden
        size={18}
        fill={isFavorite ? 'currentColor' : 'none'}
      />
      {/* The span matters: Button sizes itself as icon-only when an svg is its
          only child element, and CSS doesn't count a bare text node. */}
      <span>{isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
    </Button>
  );
}
