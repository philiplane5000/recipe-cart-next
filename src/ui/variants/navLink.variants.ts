import { tv, type VariantProps } from 'tailwind-variants';

// The active link is marked by a line as well as by color (WCAG 1.4.1). The line
// is a border because forced-colors mode drops backgrounds but keeps borders. It
// paints transparent ones too, so inactive links use Canvas there to stay hidden.
//
// twMerge is off because it mistakes custom sizes such as `text-h6` for colors
// and drops them when a text color follows. So keep conflicting classes out.
export const navLink = tv(
  {
    base: 'font-semibold focus-visible:outline-2 focus-visible:outline-cta',
    variants: {
      variant: {
        /** Inline, in the desktop header. */
        bar: 'border-b-2 text-base focus-visible:outline-offset-4',
        /** A full-width row, in the mobile menu. */
        row: 'flex min-h-16 items-center gap-4 border-s-4 px-4 text-h6 focus-visible:-outline-offset-4',
      },
      isActive: {
        true: 'border-cta text-cta',
        false: 'border-transparent forced-colors:border-[Canvas]',
      },
    },
    compoundVariants: [
      {
        variant: 'bar',
        isActive: false,
        class: 'text-neutral-600 hover:text-text',
      },
      { variant: 'row', isActive: true, class: 'bg-surface-warm' },
      {
        variant: 'row',
        isActive: false,
        class: 'text-text hover:bg-surface-warm',
      },
    ],
    defaultVariants: { variant: 'bar' },
  },
  { twMerge: false },
);

export type NavLinkVariants = VariantProps<typeof navLink>;
