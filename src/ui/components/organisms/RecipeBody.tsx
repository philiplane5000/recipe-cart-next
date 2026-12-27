import type { ReactNode } from 'react';

interface RecipeBodyProps {
  /** Two sections: a narrow one (ingredients), then a wide one (method). */
  children: ReactNode;
}

/**
 * Layout only: stacks its sections on small screens and sets them side by side, one
 * third to two thirds, from `md` up. The columns belong to the grid, so the
 * sections need no knowledge of where they sit.
 */
export function RecipeBody({ children }: RecipeBodyProps) {
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      {children}
    </div>
  );
}
