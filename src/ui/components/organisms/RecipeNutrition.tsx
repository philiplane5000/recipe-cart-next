import { H2 } from '@/ui/components/atoms/H2';
import type { NutritionInfo } from '@/models/recipe';

interface RecipeNutritionProps {
  nutrition?: NutritionInfo;
}

/** Display order and units. A Record, so a new nutrition field must be added here. */
const FACTS: Record<keyof NutritionInfo, { label: string; unit: string }> = {
  calories: { label: 'Calories', unit: 'kcal' },
  protein: { label: 'Protein', unit: 'g' },
  carbohydrates: { label: 'Carbs', unit: 'g' },
  sugar: { label: 'Sugar', unit: 'g' },
  fat: { label: 'Fat', unit: 'g' },
  saturatedFat: { label: 'Saturated fat', unit: 'g' },
  sodium: { label: 'Sodium', unit: 'mg' },
};

/**
 * Per-serving nutrition. Unlike a preparation time, 0 is shown: a blank nutrition
 * field is omitted from the document, so a stored 0 really means zero.
 */
export function RecipeNutrition({ nutrition }: RecipeNutritionProps) {
  const facts = (Object.keys(FACTS) as (keyof NutritionInfo)[]).flatMap(
    (key) => {
      const amount = nutrition?.[key];
      return amount == null ? [] : [{ key, amount, ...FACTS[key] }];
    },
  );

  if (facts.length === 0) return null;

  return (
    <section className="px-4">
      <H2 size="h4" className="mb-4">
        Nutrition{' '}
        <span className="text-text-muted text-sm font-normal">per serving</span>
      </H2>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
        {facts.map(({ key, label, amount, unit }) => (
          <div key={key}>
            <dt className="text-text-muted text-xs font-semibold tracking-wider uppercase">
              {label}
            </dt>
            <dd className="lg:text-h6 text-base">
              {amount} {unit}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
