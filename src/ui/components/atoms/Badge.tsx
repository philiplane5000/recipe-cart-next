import type { ComponentProps } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

const badge = tv({
  base: 'inline-flex items-center text-xs font-semibold uppercase tracking-wider',
  variants: {
    variant: {
      seasonal: 'rounded-md bg-badge-seasonal px-2.5 py-1 text-tertiary-900',
      meta: 'text-text-secondary',
      tag: 'rounded-full border border-badge-tag-border bg-badge-tag px-3 py-1 text-text',
    },
  },
  defaultVariants: {
    variant: 'seasonal',
  },
});

type BadgeProps = VariantProps<typeof badge> & ComponentProps<'span'>;

export function Badge({ variant, className, ...props }: BadgeProps) {
  return <span className={badge({ variant, className })} {...props} />;
}
