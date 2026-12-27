import { H2 } from '@/ui/components/atoms/H2';

interface RecipeMethodProps {
  steps: string[];
}

export function RecipeMethod({ steps }: RecipeMethodProps) {
  return (
    <section>
      <H2 className="mb-6">Method of Preparation</H2>
      <ol role="list" className="flex flex-col gap-8">
        {steps.map((step, i) => (
          <li key={i} className="flex items-baseline gap-6">
            {/* Hidden because the list already announces each step's position.
                neutral-400 is a deliberate visual choice: about 2.5:1 on the page
                background, under WCAG AA's 3:1 for large text. neutral-500 passes. */}
            <span
              aria-hidden
              className="text-h1 w-12 shrink-0 leading-none font-semibold text-neutral-400 tabular-nums"
            >
              {String(i + 1).padStart(2, '0')}
            </span>
            {/* pre-line keeps the line breaks typed into the form. wrap-anywhere
                belongs here, not on a shared parent: inherited by the number, it
                would split "01" over two lines. */}
            <span className="max-w-prose text-pretty wrap-anywhere whitespace-pre-line">
              {step}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
