import { H2 } from '@/ui/components/atoms/H2';
import type { Ingredient } from '@/models/recipe';

interface RecipeIngredientsProps {
  ingredients: Ingredient[];
}

export function RecipeIngredients({ ingredients }: RecipeIngredientsProps) {
  return (
    <section className="bg-primary-100 h-full p-6">
      <H2 className="mb-4">Ingredients</H2>
      {/* role="list": see RecipeHeader's tag list. */}
      <ul role="list" className="divide-primary-200 divide-y">
        {/* Index keys: the list is static, and a name can legitimately repeat. */}
        {ingredients.map(({ name, quantity, unit, notes }, i) => (
          <li key={i} className="flex gap-4 py-4">
            {/* shrink-0 keeps the names lined up: a long name would otherwise
                squeeze the quantity beside it. */}
            <span className="w-24 shrink-0 font-bold">
              {unit ? `${quantity} ${unit}` : quantity}
            </span>
            <div className="wrap-anywhere">
              {name}
              {notes && (
                <div className="text-text-secondary text-sm italic">
                  {notes}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
