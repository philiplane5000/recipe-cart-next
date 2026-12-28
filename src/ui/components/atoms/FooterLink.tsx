import Link from 'next/link';

interface FooterLinkProps {
  href: string;
  children: React.ReactNode;
}

export function FooterLink({ href, children }: FooterLinkProps) {
  return (
    <Link
      href={href}
      className="text-text-muted hover:text-text text-xs font-semibold tracking-wider uppercase"
    >
      {children}
    </Link>
  );
}
