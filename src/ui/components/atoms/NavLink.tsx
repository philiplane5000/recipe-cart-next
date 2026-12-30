'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navLink } from '@/ui/variants/navLink.variants';

type NavLinkProps = Omit<ComponentProps<typeof Link>, 'className'>;

/** A link in the desktop header. */
export function NavLink(props: NavLinkProps) {
  const isActive = usePathname() === props.href;

  return (
    <Link
      {...props}
      className={navLink({ isActive })}
      aria-current={isActive ? 'page' : undefined}
    />
  );
}
