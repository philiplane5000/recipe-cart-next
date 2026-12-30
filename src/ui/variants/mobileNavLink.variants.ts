import { tv } from 'tailwind-variants';

// The active line works as it does in navLink.variants.ts.
//
// twMerge is off because it mistakes `text-h6` for a color and drops it when a text
// color follows. So keep conflicting classes out.
export const mobileNavLink = tv(
  {
    base: 'flex min-h-16 items-center gap-4 border-s-4 px-4 text-h6 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-cta',
    variants: {
      isActive: {
        true: 'border-cta bg-surface-warm text-cta',
        false:
          'border-transparent text-text hover:bg-surface-warm forced-colors:border-[Canvas]',
      },
    },
  },
  { twMerge: false },
);
