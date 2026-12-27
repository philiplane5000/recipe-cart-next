import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRecipe } from '@/lib/db/recipes';
import { RecipeBody } from '@/ui/components/organisms/RecipeBody';
import { RecipeHeader } from '@/ui/components/organisms/RecipeHeader';
import { RecipeIngredients } from '@/ui/components/organisms/RecipeIngredients';
import { RecipeMethod } from '@/ui/components/organisms/RecipeMethod';
import { RecipeNutrition } from '@/ui/components/organisms/RecipeNutrition';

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
    <article className="my-8 flex flex-col gap-10">
      <RecipeHeader recipe={recipe} />
      <RecipeBody>
        <RecipeIngredients ingredients={recipe.ingredients} />
        <RecipeMethod steps={recipe.steps} />
      </RecipeBody>
      <RecipeNutrition nutrition={recipe.nutrition} />
    </article>
  );
}
