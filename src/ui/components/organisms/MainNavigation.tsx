import { NavLink } from '@/ui/components/atoms/NavLink';
import { Brand } from '@/ui/components/molecules/Brand';
import { MobileMenu } from '@/ui/components/organisms/MobileMenu';
import { navLinks } from '@/ui/navLinks';

export function MainNavigation() {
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
      </div>
      <MobileMenu />
    </nav>
  );
}
