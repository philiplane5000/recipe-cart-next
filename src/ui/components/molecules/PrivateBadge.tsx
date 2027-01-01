import { Lock } from 'lucide-react';
import { Badge } from '@/ui/components/atoms/Badge';

/** Marks someone's own recipe as one that only they can see. */
export function PrivateBadge({ className }: { className?: string }) {
  return (
    <Badge variant="private" className={className}>
      <Lock aria-hidden className="size-3.5 shrink-0" />
      Private
    </Badge>
  );
}
