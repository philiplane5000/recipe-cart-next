import Link from 'next/link';
import { heading } from '@/ui/variants/heading.variants';

export function Brand() {
  return (
    <Link href="/">
      <span className={heading({ size: 'h4' })}>Recipe Cart</span>
    </Link>
  );
}
