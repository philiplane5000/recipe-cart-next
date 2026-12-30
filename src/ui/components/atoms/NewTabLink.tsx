interface NewTabLinkProps {
  href: string;
  children: string;
}

/** Opens in a new tab and says so, for when leaving the page would lose something. */
export function NewTabLink({ href, children }: NewTabLinkProps) {
  return (
    <a href={href} target="_blank" className="font-semibold underline">
      {children} (opens in a new tab)
    </a>
  );
}
