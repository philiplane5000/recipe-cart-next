import type { ComponentProps } from 'react';
import Link from 'next/link';

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, 'className'>;

/** A link that looks like the primary `Button`, for a page's main action when it's a page to go to. */
export function ButtonLink(props: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className="bg-cta hover:bg-cta-hover active:bg-cta-pressed text-text-on-dark focus-visible:outline-cta inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-base transition focus-visible:outline-2 focus-visible:outline-offset-2"
    />
  );
}
