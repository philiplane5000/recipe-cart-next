import Image from 'next/image';
import { Badge } from '@/ui/components/atoms/Badge';
import { H1 } from '@/ui/components/atoms/H1';
import { FavoriteButton } from '@/ui/components/molecules/FavoriteButton';
import { PrivateBadge } from '@/ui/components/molecules/PrivateBadge';
import { RecipeStats } from '@/ui/components/molecules/RecipeStats';
import { recipeImageUrl } from '@/models/recipe/image';
import type { VisibleRecipe } from '@/models/recipe';

interface RecipeHeaderProps {
  recipe: VisibleRecipe;
}

export function RecipeHeader({ recipe }: RecipeHeaderProps) {
  const imageUrl = recipeImageUrl(recipe.image);
  // The schema has no uniqueItems, so dedupe: a repeated tag adds nothing and
  // would collide as a React key.
  const tags = [...new Set(recipe.tags ?? [])];

  return (
    <header className="flex flex-col gap-8 sm:flex-row">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 p-4">
        {recipe.visibility === 'private' && (
          <PrivateBadge className="self-start" />
        )}

        {tags.length > 0 && (
          // role="list": Tailwind's preflight sets list-style: none, which makes
          // Safari/VoiceOver drop the list semantics unless the role is explicit.
          <ul role="list" aria-label="Tags" className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag}>
                <Badge variant="tag">{tag}</Badge>
              </li>
            ))}
          </ul>
        )}

        <H1 weight="strong" className="m-0 text-balance wrap-anywhere">
          {recipe.name}
        </H1>

        <p className="m-0 text-pretty wrap-anywhere whitespace-pre-line">
          {recipe.description}
        </p>

        <RecipeStats
          preparationTimes={recipe.preparationTimes}
          servings={recipe.servings}
        />

        <FavoriteButton />
      </div>

      {imageUrl && (
        <div className="bg-surface-warm relative aspect-4/3 w-full sm:w-2/5 sm:shrink-0 sm:self-start">
          {/* alt="": the photo sits beside an h1 with the recipe's name, so a
              name-as-alt would only be announced twice. */}
          <Image
            src={imageUrl}
            alt=""
            fill
            loading="eager"
            sizes="(min-width: 80rem) 32rem, (min-width: 40rem) 40vw, 100vw"
            className="object-cover"
          />
        </div>
      )}
    </header>
  );
}
