import { viewerId } from '@/lib/auth/session';
import { listVisible } from '@/lib/db/recipes';
import { pickFeatured } from '@/models/recipe/featured';
import { H2 } from '@/ui/components/atoms/H2';
import { FeaturedRecipe } from '@/ui/components/organisms/FeaturedRecipe';
import { RecipeGrid } from '@/ui/components/organisms/RecipeGrid';
import { Welcome } from '@/ui/components/organisms/Welcome';

export default async function Home() {
  const { featured, rest } = pickFeatured(await listVisible(await viewerId()));

  if (!featured && rest.length === 0) return <Welcome />;

  return (
    <div className="flex flex-col gap-12 py-6">
      {featured && <FeaturedRecipe recipe={featured} />}

      {rest.length > 0 && (
        <section className="flex flex-col gap-6">
          <header className="flex items-end justify-between">
            <H2 size="h3" weight="strong" className="m-0">
              Recipes
            </H2>
            <span className="text-text-secondary text-xs font-semibold tracking-wider uppercase">
              Displaying {rest.length}{' '}
              {rest.length === 1 ? 'result' : 'results'}
            </span>
          </header>
          <RecipeGrid recipes={rest} />
        </section>
      )}
    </div>
  );
}
