import { tv } from 'tailwind-variants';

// The active link is marked by a line as well as by color (WCAG 1.4.1). The line
// is a border because forced-colors mode drops backgrounds but keeps borders. It
// paints transparent ones too, so inactive links use Canvas there to stay hidden.
export const navLink = tv({
  base: 'border-b-2 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cta',
  variants: {
    isActive: {
      true: 'border-cta text-cta',
      false:
        'border-transparent text-neutral-600 hover:text-text forced-colors:border-[Canvas]',
    },
  },
});
