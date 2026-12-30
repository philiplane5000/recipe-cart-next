'use client';

import type { ComponentProps } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mobileNavLink } from '@/ui/variants/mobileNavLink.variants';

interface MobileNavLinkProps extends Omit<
  ComponentProps<typeof Link>,
  'className'
> {
  Icon: LucideIcon;
}

/** A full-width row in the mobile menu. */
export function MobileNavLink({
  Icon,
  children,
  ...props
}: MobileNavLinkProps) {
  const isActive = usePathname() === props.href;

  return (
    <Link
      {...props}
      className={mobileNavLink({ isActive })}
      aria-current={isActive ? 'page' : undefined}
    >
      <Icon aria-hidden className="size-6 shrink-0" />
      <span className="flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0 rtl:rotate-180" />
    </Link>
  );
}
