import { H2 } from '@/ui/components/atoms/H2';
import type { Ingredient } from '@/models/recipe';

interface RecipeIngredientsProps {
  ingredients: Ingredient[];
}

export function RecipeIngredients({ ingredients }: RecipeIngredientsProps) {
  return (
    <section className="bg-primary-100 p-6">
      <H2 className="mb-4">Ingredients</H2>
      {/* role="list": see RecipeHeader's tag list. The subgrid lines the names up
          whatever the width of each quantity. */}
      <ul
        role="list"
        className="divide-primary-200 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-4 divide-y"
      >
        {/* Index keys: the list is static, and a name can legitimately repeat. */}
        {ingredients.map(({ name, quantity, unit, notes }, i) => (
          <li key={i} className="col-span-2 grid grid-cols-subgrid py-4">
            <span className="font-bold">
              {unit ? `${quantity} ${unit}` : quantity}
            </span>
            <div>
              {name}
              {notes && (
                // wrap-anywhere is for links. On the name or quantity it would split
                // ordinary words ("tablespoons") in the narrow tablet column.
                <div className="text-text-secondary text-sm wrap-anywhere italic">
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
