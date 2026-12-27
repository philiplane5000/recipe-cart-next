'use client';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/ui/components/atoms/Button';

/**
 * Placeholder until there are user accounts: it switches between its two looks but
 * saves nothing.
 *
 * The label names the action, so there is deliberately no `aria-pressed`: together
 * they would announce "Remove from Favorites, pressed".
 */
export function FavoriteButton() {
  const [isFavorite, setIsFavorite] = useState(false);

  function toggleFavorite() {
    // TODO: once there are accounts, save this for signed-in users and send
    // everyone else to create one.
    console.warn('Favorites are coming soon. Nothing was saved.');
    setIsFavorite(!isFavorite);
  }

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
