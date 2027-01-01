'use client';

import { LogOut } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Button } from '@/ui/components/atoms/Button';
import { SignInButton } from '@/ui/components/molecules/SignInButton';

interface AccountButtonProps {
  isSignedIn: boolean;
  className?: string;
}

/** "Sign in" or "Sign out", for the header and the mobile menu. */
export function AccountButton({ isSignedIn, className }: AccountButtonProps) {
  const pathname = usePathname();

  if (!isSignedIn) {
    return (
      <SignInButton returnTo={pathname} className={className}>
        Sign in
      </SignInButton>
    );
  }

  return (
    // A POST, so nobody gets signed out just because something loaded an address.
    <form action="/auth/logout" method="post">
      <Button type="submit" variant="link" className={className}>
        {/* This coral is too light for text, but the icon is only decoration. */}
        <LogOut
          aria-hidden
          className="text-coral-500 size-4 rtl:-scale-x-100"
        />
        {/* In a span, or Button takes the icon for its only content and shrinks. */}
        <span>Sign out</span>
      </Button>
    </form>
  );
}
