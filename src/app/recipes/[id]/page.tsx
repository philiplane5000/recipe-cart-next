import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRecipe } from '@/lib/db/recipes';
import { RecipeHeader } from '@/ui/components/organisms/RecipeHeader';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();
  return { title: recipe.name, description: recipe.description };
}

export default async function RecipePage({ params }: Props) {
  const { id } = await params;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();

  return (
    <article className="my-8 flex flex-col">
      <RecipeHeader recipe={recipe} />
    </article>
  );
}
