import { Button } from '@/ui/components/atoms/Button';

interface SignInButtonProps {
  /** The page to come back to afterwards. */
  returnTo: string;
  className?: string;
  children: string;
}

/**
 * Starts a sign-in. It's a form and not a <Link>, because a sign-in has to be a full
 * page visit, and Next.js loads links in the background.
 */
export function SignInButton({
  returnTo,
  className,
  children,
}: SignInButtonProps) {
  return (
    <form action="/auth/login">
      <input type="hidden" name="returnTo" value={returnTo} />
      <Button type="submit" className={className}>
        {children}
      </Button>
    </form>
  );
}
