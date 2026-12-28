'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navLink, type NavLinkVariants } from '@/ui/variants/navLink.variants';

interface NavLinkProps extends Omit<ComponentProps<typeof Link>, 'className'> {
  /** @default 'bar' */
  variant?: NavLinkVariants['variant'];
}

export function NavLink({ variant, ...props }: NavLinkProps) {
  const isActive = usePathname() === props.href;

  return (
    <Link
      {...props}
      className={navLink({ variant, isActive })}
      aria-current={isActive ? 'page' : undefined}
    />
  );
}
