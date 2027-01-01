import type { Metadata } from 'next';
import { safeReturnTo } from '@/lib/auth/returnTo';
import { H1 } from '@/ui/components/atoms/H1';
import { SignInButton } from '@/ui/components/molecules/SignInButton';

export const metadata: Metadata = { title: 'Sign-in didn’t finish' };

export default async function SignInErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <H1>Sign-in didn’t finish</H1>
        <p className="text-text-secondary">
          You’re not signed in. This can happen if you took longer than 15
          minutes, or started again in another tab.
        </p>
      </header>

      <SignInButton
        returnTo={safeReturnTo(
          typeof returnTo === 'string' ? returnTo : undefined,
        )}
      >
        Try again
      </SignInButton>
    </div>
  );
}
