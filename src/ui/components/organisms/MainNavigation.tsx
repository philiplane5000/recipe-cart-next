import { NavLink } from '@/ui/components/atoms/NavLink';
import { AccountButton } from '@/ui/components/molecules/AccountButton';
import { Brand } from '@/ui/components/molecules/Brand';
import { MobileMenu } from '@/ui/components/organisms/MobileMenu';
import { navLinks } from '@/ui/navLinks';

export function MainNavigation({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <nav
      aria-label="Main"
      className="mx-auto flex h-full max-w-7xl items-center justify-between px-2"
    >
      <Brand />
      <div className="hidden items-center gap-6 md:flex">
        {navLinks.map(({ href, label }) => (
          <NavLink key={href} href={href}>
            {label}
          </NavLink>
        ))}
        <AccountButton isSignedIn={isSignedIn} />
      </div>
      <MobileMenu isSignedIn={isSignedIn} />
    </nav>
  );
}
