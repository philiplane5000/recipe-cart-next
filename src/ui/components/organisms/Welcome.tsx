import { ButtonLink } from '@/ui/components/atoms/ButtonLink';
import { H1 } from '@/ui/components/atoms/H1';

/**
 * The home page when there are no recipes this viewer can see. Other people may have
 * private ones, so it doesn't say that there are none at all.
 */
export function Welcome() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <H1 weight="strong" className="m-0 text-balance">
        Welcome to Recipe Cart
      </H1>
      <p className="text-text-secondary m-0 text-pretty">
        There’s nothing to show here yet. Add a recipe, and choose whether to
        share it or keep it to yourself.
      </p>
      {/* Signed-out people are sent to sign in, and then back to the form. */}
      <ButtonLink href="/create">Create a recipe</ButtonLink>
    </section>
  );
}
