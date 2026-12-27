import type { Recipe } from '@/models/recipe';

interface RecipeStatsProps {
  preparationTimes?: Recipe['preparationTimes'];
  servings: number;
}

interface TimeStat {
  label: string;
  minutes: number;
}

const item =
  'px-2 sm:px-3 whitespace-nowrap first:ps-0 last:pe-0 md:px-5 lg:px-8';
const term = 'text-text-muted text-xs font-semibold tracking-wider uppercase';
const value = 'text-base lg:text-h6';

/**
 * Prep / cook / total times and servings, as a description list.
 *
 * A time of 0 is omitted rather than shown: the create form stores a blank prep or
 * cook field as 0 (fill-either semantics, see `toRecipeInput`), so "Cook 0 min"
 * would usually mean "not entered". Servings is required, so it always renders —
 * independently of whether the recipe has times at all.
 */
export function RecipeStats({ preparationTimes, servings }: RecipeStatsProps) {
  const times = [
    { label: 'Prep', minutes: preparationTimes?.prep },
    { label: 'Cook', minutes: preparationTimes?.cook },
    { label: 'Total', minutes: preparationTimes?.total },
  ].filter((t): t is TimeStat => !!t.minutes);

  return (
    <dl className="divide-line-subtle border-line-subtle flex flex-wrap gap-y-3 divide-x-2 border-y-2 py-3">
      {times.map(({ label, minutes }) => (
        <div key={label} className={item}>
          <dt className={term}>{label}</dt>
          <dd className={value}>
            <time dateTime={`PT${minutes}M`}>{minutes} min</time>
          </dd>
        </div>
      ))}
      <div className={item}>
        <dt className={term}>Servings</dt>
        <dd className={value}>{servings}</dd>
      </div>
    </dl>
  );
}
