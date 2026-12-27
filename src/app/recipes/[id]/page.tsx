import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRecipe } from '@/lib/db/recipes';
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
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="md:col-span-5 lg:col-span-4">
          <RecipeIngredients ingredients={recipe.ingredients} />
        </div>
        <div className="md:col-span-7 lg:col-span-8">
          <RecipeMethod steps={recipe.steps} />
        </div>
      </div>
      <RecipeNutrition nutrition={recipe.nutrition} />
    </article>
  );
}
